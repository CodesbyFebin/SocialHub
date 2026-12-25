import {createHash, randomBytes, randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import {ProviderError} from './errors.ts';

export const SCOPES = [
  'posts:read',
  'posts:write',
  'publish',
  'connections:read',
  'connections:write',
  'media:write',
  'webhooks:manage',
  'keys:manage',
  'analytics:read',
  'voice:use',
] as const;

export type Scope = (typeof SCOPES)[number];

export interface ApiKeyRecord {
  id: string;
  user_id: string;
  name: string;
  prefix: string;
  hash: string;
  scopes: string;
  created_at: number;
  last_used_at: number | null;
  expires_at: number | null;
  revoked_at: number | null;
}

export interface AuthenticatedKey {
  userId: string;
  keyId: string;
  scopes: Scope[];
}

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

/**
 * Personal API keys for the public API and the SDKs.
 * The plaintext key is shown exactly once; only a SHA-256 hash is stored.
 */
export class ApiKeyService {
  private readonly db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }

  create(userId: string, args: {name: string; scopes?: Scope[]; expiresAt?: number | null}): {key: string; record: Omit<ApiKeyRecord, 'hash'>} {
    const scopes = (args.scopes?.length ? args.scopes : [...SCOPES]) as Scope[];
    for (const scope of scopes) if (!SCOPES.includes(scope)) throw new ProviderError(400, 'Unknown scope ' + scope, {code: 'validation'});
    const prefix = randomBytes(4).toString('hex');
    const secret = randomBytes(32).toString('base64url');
    const key = `shk_${prefix}_${secret}`;
    const id = randomUUID();
    const at = Date.now();
    this.db
      .prepare('INSERT INTO api_keys(id,user_id,name,prefix,hash,scopes,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(id, userId, args.name.slice(0, 80), prefix, hashKey(key), JSON.stringify(scopes), at, args.expiresAt ?? null);
    return {
      key,
      record: {id, user_id: userId, name: args.name.slice(0, 80), prefix, scopes: JSON.stringify(scopes), created_at: at, last_used_at: null, expires_at: args.expiresAt ?? null, revoked_at: null},
    };
  }

  list(userId: string): Array<Omit<ApiKeyRecord, 'hash'>> {
    const rows = this.db.prepare('SELECT id,user_id,name,prefix,scopes,created_at,last_used_at,expires_at,revoked_at FROM api_keys WHERE user_id=? ORDER BY created_at DESC').all(userId) as Array<Omit<ApiKeyRecord, 'hash'>>;
    return rows;
  }

  revoke(userId: string, id: string): boolean {
    return Boolean(this.db.prepare('UPDATE api_keys SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL').run(Date.now(), id, userId).changes);
  }

  /** Returns the key context, or null when the token is not a valid API key. */
  authenticate(token: string): AuthenticatedKey | null {
    if (!token.startsWith('shk_')) return null;
    const row = this.db.prepare('SELECT * FROM api_keys WHERE hash=?').get(hashKey(token)) as unknown as ApiKeyRecord | undefined;
    if (!row || row.revoked_at) return null;
    if (row.expires_at && row.expires_at < Date.now()) return null;
    if (!row.last_used_at || Date.now() - row.last_used_at > 60_000) {
      this.db.prepare('UPDATE api_keys SET last_used_at=? WHERE id=?').run(Date.now(), row.id);
    }
    return {userId: row.user_id, keyId: row.id, scopes: JSON.parse(row.scopes) as Scope[]};
  }

  static allows(scopes: Scope[], required: Scope): boolean {
    return scopes.includes(required);
  }
}
