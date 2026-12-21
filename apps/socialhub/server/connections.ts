import type {DatabaseSync} from 'node:sqlite';
import type {Platform} from '../shared/schema.ts';
import {ProviderError} from './errors.ts';
import {adapterFor, type ProviderContext} from './providers/index.ts';
import type {Identity, Token} from './providers/types.ts';

export interface StoredConnection {
  user_id: string;
  provider: Platform;
  external_id: string;
  label: string;
  encrypted: string;
  paused: number;
  checked_at: number;
}

export interface Vault {
  encrypt(value: unknown, aad: string): string;
  decrypt<T>(value: string, aad: string): T;
}

const REFRESH_MARGIN_MS = 60_000;

/**
 * Owns provider credentials: storage, AAD binding, refresh and single-flight.
 * A token is bound to (user, platform) through AES-GCM AAD, so a row copied to
 * another account cannot be decrypted.
 */
export class ConnectionService {
  private inFlight = new Map<string, Promise<Token>>();
  private readonly db: DatabaseSync;
  private readonly vault: Vault;
  private readonly ctx: ProviderContext;

  constructor(db: DatabaseSync, vault: Vault, ctx: ProviderContext) {
    this.db = db;
    this.vault = vault;
    this.ctx = ctx;
  }

  private aad(userId: string, platform: Platform) {
    return `${userId}:${platform}`;
  }

  get(userId: string, platform: Platform): StoredConnection | undefined {
    return this.db.prepare('SELECT * FROM connections WHERE user_id=? AND provider=?').get(userId, platform) as unknown as StoredConnection | undefined;
  }

  list(userId: string): StoredConnection[] {
    return this.db.prepare('SELECT * FROM connections WHERE user_id=? ORDER BY provider').all(userId) as unknown as StoredConnection[];
  }

  save(userId: string, platform: Platform, identity: Identity, token: Token, paused = 0): StoredConnection {
    const encrypted = this.vault.encrypt(token, this.aad(userId, platform));
    this.db
      .prepare(
        `INSERT INTO connections VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(user_id,provider) DO UPDATE SET external_id=excluded.external_id,label=excluded.label,encrypted=excluded.encrypted,paused=excluded.paused,checked_at=excluded.checked_at`,
      )
      .run(userId, platform, identity.id, identity.label, encrypted, paused, Date.now());
    return this.get(userId, platform)!;
  }

  setPaused(userId: string, platform: Platform, paused: boolean): boolean {
    return Boolean(this.db.prepare('UPDATE connections SET paused=? WHERE user_id=? AND provider=?').run(paused ? 1 : 0, userId, platform).changes);
  }

  remove(userId: string, platform: Platform): boolean {
    return Boolean(this.db.prepare('DELETE FROM connections WHERE user_id=? AND provider=?').run(userId, platform).changes);
  }

  /** Decrypted token without refresh logic. */
  raw(userId: string, platform: Platform): Token {
    const row = this.get(userId, platform);
    if (!row) throw new ProviderError(409, `${platform} is not connected`, {code: 'unauthorized'});
    try {
      return this.vault.decrypt<Token>(row.encrypted, this.aad(userId, platform));
    } catch {
      throw new ProviderError(409, `${platform} credentials are unreadable; reconnect the account`, {code: 'unauthorized'});
    }
  }

  /** Returns a token that is valid for at least the refresh margin, refreshing once. */
  async token(userId: string, platform: Platform, opts: {force?: boolean} = {}): Promise<Token> {
    const row = this.get(userId, platform);
    if (!row) throw new ProviderError(409, `${platform} is not connected`, {code: 'unauthorized'});
    if (row.paused) throw new ProviderError(409, `${platform} is paused`, {code: 'unauthorized'});
    const token = this.raw(userId, platform);
    const expiring = token.expiresAt !== undefined && token.expiresAt < Date.now() + REFRESH_MARGIN_MS;
    if (!opts.force && !expiring) return token;
    const adapter = adapterFor(platform);
    if (!adapter.refresh) {
      if (expiring) throw new ProviderError(401, `${platform} authorization expired; reconnect the account`, {code: 'unauthorized'});
      return token;
    }
    const key = `${userId}:${platform}`;
    const existing = this.inFlight.get(key);
    if (existing) return existing;
    const task = (async () => {
      const fresh = await adapter.refresh!(token, this.ctx);
      const identity: Identity = {id: row.external_id, label: row.label};
      this.save(userId, platform, identity, fresh, row.paused);
      return fresh;
    })();
    this.inFlight.set(key, task);
    try {
      return await task;
    } finally {
      this.inFlight.delete(key);
    }
  }

  /** Re-reads provider identity and repairs the stored label if the account renamed. */
  async verify(userId: string, platform: Platform): Promise<Identity> {
    const adapter = adapterFor(platform);
    const token = await this.token(userId, platform);
    const identity = await adapter.identity(token, this.ctx);
    const row = this.get(userId, platform);
    if (row && (row.external_id !== identity.id || row.label !== identity.label)) {
      this.save(userId, platform, identity, token, row.paused);
    }
    return identity;
  }
}
