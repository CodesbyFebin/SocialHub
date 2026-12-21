import {createHash, randomBytes} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {Platform} from '../shared/schema.ts';
import {digest} from './security.ts';
import {ProviderError} from './errors.ts';
import {adapterFor, type ProviderContext} from './providers/index.ts';
import type {Token} from './providers/types.ts';
import type {ConnectionService} from './connections.ts';
import type {EventBus} from './events.ts';

const CLIENT_ENV: Partial<Record<Platform, [string, string]>> = {
  Twitter: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
  LinkedIn: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
  Facebook: ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET'],
  Instagram: ['INSTAGRAM_CLIENT_ID', 'INSTAGRAM_CLIENT_SECRET'],
  Threads: ['THREADS_CLIENT_ID', 'THREADS_CLIENT_SECRET'],
  YouTube: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  TikTok: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
  Pinterest: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'],
  Reddit: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
};

const COMMA_SCOPES: Platform[] = ['TikTok', 'Pinterest', 'Facebook', 'Instagram', 'Threads'];

const EXTRA_AUTH: Partial<Record<Platform, Record<string, string>>> = {
  YouTube: {access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true'},
  Reddit: {duration: 'permanent'},
  TikTok: {},
};

export const randomState = () => randomBytes(32).toString('base64url');
export const pkcePair = () => {
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return {verifier, challenge};
};

export interface OAuthEngineOptions {
  db: DatabaseSync;
  env: NodeJS.ProcessEnv;
  origin: string;
  ctx: ProviderContext;
  connections: ConnectionService;
  events: EventBus;
  production: boolean;
}

export interface StartResult {
  url: string;
  state: string;
  nonce: string;
  cookieName: string;
  callbackPath: string;
}

/**
 * Generic OAuth 2.0 authorization-code engine for every platform adapter.
 *
 * Security properties:
 *  - state is stored hashed and single use;
 *  - a per-flow nonce cookie is bound to the session hash, so a state stolen
 *    from one browser cannot complete in another;
 *  - PKCE is enforced whenever the provider supports it.
 */
export class OAuthEngine {
  private readonly opts: OAuthEngineOptions;
  constructor(opts: OAuthEngineOptions) {
    this.opts = opts;
  }

  clientCreds(platform: Platform): {id: string; secret: string} {
    const names = CLIENT_ENV[platform];
    if (!names) throw new ProviderError(400, `${platform} does not use OAuth`, {code: 'validation'});
    const [id, secret] = names;
    const clientId = this.opts.env[id];
    const clientSecret = this.opts.env[secret];
    if (!clientId || !clientSecret) throw new ProviderError(503, `${platform} OAuth is not configured on this server`, {code: 'not_configured'});
    return {id: clientId, secret: clientSecret};
  }

  callbackUrl(platform: Platform) {
    return `${this.opts.origin}/api/v1/oauth/${platform}/callback`;
  }

  callbackPath(platform: Platform) {
    return `/api/v1/oauth/${platform}/callback`;
  }

  cookieName(platform: Platform) {
    return 'socialhub_oauth_' + platform.toLowerCase();
  }

  start(platform: Platform, userId: string, sessionToken: string): StartResult {
    const adapter = adapterFor(platform);
    const auth = adapter.auth;
    if (!auth.authorizeUrl || !auth.tokenUrl) throw new ProviderError(400, `${platform} does not support OAuth`, {code: 'validation'});
    const {id} = this.clientCreds(platform);
    const {verifier, challenge} = pkcePair();
    const state = randomState();
    const nonce = randomBytes(18).toString('base64url');
    const scopes = auth.scopes ?? [];
    const url = new URL(auth.authorizeUrl);
    const params: Record<string, string> = {
      response_type: 'code',
      client_id: id,
      redirect_uri: this.callbackUrl(platform),
      state,
      ...(EXTRA_AUTH[platform] ?? {}),
    };
    if (scopes.length) params.scope = COMMA_SCOPES.includes(platform) ? scopes.join(',') : scopes.join(' ');
    if (auth.pkce) {
      params.code_challenge = challenge;
      params.code_challenge_method = 'S256';
    }
    url.search = new URLSearchParams(params).toString();

    this.opts.db.prepare('DELETE FROM oauth_states WHERE expires_at<=?').run(Date.now());
    this.opts.db
      .prepare('INSERT INTO oauth_states VALUES(?,?,?,?,?,?)')
      .run(digest(state), platform, userId, digest(nonce + sessionToken), verifier, Date.now() + 10 * 60_000);
    return {url: url.toString(), state, nonce, cookieName: this.cookieName(platform), callbackPath: `/api/v1/oauth/${platform}/callback`};
  }

  private async exchange(platform: Platform, code: string, verifier: string): Promise<Token> {
    const adapter = adapterFor(platform);
    const auth = adapter.auth;
    if (!auth.tokenUrl) throw new ProviderError(400, `${platform} has no token endpoint`, {code: 'validation'});
    const {id, secret} = this.clientCreds(platform);
    const body = new URLSearchParams({grant_type: 'authorization_code', code, redirect_uri: this.callbackUrl(platform)});
    if (auth.pkce) body.set('code_verifier', verifier);
    const headers: Record<string, string> = {'content-type': 'application/x-www-form-urlencoded', accept: 'application/json'};
    if (auth.clientAuth === 'basic') headers.Authorization = 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64');
    else {
      body.set('client_id', id);
      body.set('client_secret', secret);
    }
    const res = await this.opts.ctx.fetch(auth.tokenUrl, {method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(15000)});
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* some providers answer form-encoded; handled below */
    }
    if (!json) {
      const parsed = new URLSearchParams(text);
      json = Object.fromEntries(parsed.entries());
    }
    if (!res.ok || !json?.access_token) {
      throw new ProviderError(res.status || 502, json?.error_description ?? json?.error ?? 'Token exchange failed', {
        code: res.status === 429 ? 'rate_limited' : 'unauthorized',
        detail: json,
      });
    }
    return {
      access: String(json.access_token),
      refresh: typeof json.refresh_token === 'string' ? json.refresh_token : undefined,
      scope: typeof json.scope === 'string' ? json.scope : undefined,
      expiresAt: json.expires_in ? Date.now() + Number(json.expires_in) * 1000 : undefined,
      tokenType: typeof json.token_type === 'string' ? json.token_type : undefined,
    };
  }

  /**
   * Completes a flow. Returns the platform so the caller can redirect the browser.
   * Throws ProviderError with a user-safe message on any mismatch.
   */
  async complete(args: {platform: Platform; state: string; code?: string; error?: string; nonce?: string; sessionToken?: string}): Promise<{platform: Platform; label: string}> {
    const {platform} = args;
    if (args.error) throw new ProviderError(400, 'Authorization was cancelled at the provider', {code: 'validation'});
    if (!args.code) throw new ProviderError(400, 'Missing authorization code', {code: 'validation'});
    if (!args.nonce || !args.sessionToken) throw new ProviderError(400, 'OAuth cookie missing; start the connection again', {code: 'validation'});
    const row = this.opts.db
      .prepare('SELECT * FROM oauth_states WHERE hash=? AND provider=? AND expires_at>?')
      .get(digest(args.state), platform, Date.now()) as {provider: string; user_id: string; session_hash: string; verifier: string} | undefined;
    if (!row) throw new ProviderError(400, 'OAuth state is invalid or expired; start again', {code: 'validation'});
    this.opts.db.prepare('DELETE FROM oauth_states WHERE hash=?').run(digest(args.state));
    if (row.session_hash !== digest(args.nonce + args.sessionToken)) throw new ProviderError(403, 'OAuth session mismatch; start again', {code: 'unauthorized'});

    const token = await this.exchange(platform, args.code, row.verifier);
    const adapter = adapterFor(platform);
    const identity = await adapter.identity(token, this.opts.ctx);
    this.opts.connections.save(row.user_id, platform, identity, token);
    this.opts.events.emit('connection.connected', row.user_id, {platform, label: identity.label, message: `${platform} connected as ${identity.label}`});
    return {platform, label: identity.label};
  }
}
