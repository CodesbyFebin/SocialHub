import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, bearer, normaliseIdentity, requireJsonField} from './http.ts';
import {hasEnv, missingEnv, type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';

const API = 'https://api.x.com';

/**
 * X (Twitter) API v2.
 * OAuth 2.0 authorization code + PKCE with user context, scopes tweet.write/users.read.
 * Media goes through POST /2/media/upload (OAuth 2.0 user context, media.write).
 */
export const xAdapter: ProviderAdapter = {
  platform: 'Twitter',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://x.com/i/oauth2/authorize',
    tokenUrl: `${API}/2/oauth2/token`,
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'media.write', 'offline.access'],
    pkce: true,
    clientAuth: 'basic',
    supportsRefresh: true,
    docsUrl: 'https://developer.x.com/en/portal/dashboard',
    tokenHint: 'Paste an OAuth 2.0 user-context access token with tweet.write.',
  },
  limits: {maxChars: 280, media: ['image', 'video']},
  requiredEnv: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['X_CLIENT_ID', 'X_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['X_CLIENT_ID', 'X_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(API)}/2/users/me?user.fields=username`, {
      headers: bearer(token.access),
      provider: 'X API',
    });
    const user = requireJsonField(res?.data, 'X returned no user for this token');
    return normaliseIdentity(user.id, user.username ? '@' + user.username : undefined);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    if (!input.caption.trim()) throw new ProviderError(400, 'X requires text content', {code: 'validation'});
    if (input.caption.length > 280) throw new ProviderError(400, 'X accepts at most 280 characters', {code: 'validation'});

    let mediaId: string | undefined;
    if (input.media) {
      const form = new FormData();
      form.set('media', new Blob([new Uint8Array(input.media.bytes)], {type: input.media.mime}), 'upload' + extensionFor(input.media.mime));
      form.set('media_category', input.media.mime.startsWith('video/') ? 'tweet_video' : 'tweet_image');
      const uploaded = await httpJson(ctx, `${ctx.base(API)}/2/media/upload`, {
        method: 'POST',
        headers: bearer(token.access),
        body: form,
        provider: 'X media upload',
        timeoutMs: 120000,
      });
      mediaId = uploaded?.data?.id ?? uploaded?.media_id_string;
      if (!mediaId) throw new ProviderError(502, 'X media upload returned no media id', {code: 'upstream'});
    }

    const body: Record<string, unknown> = {text: input.caption};
    if (mediaId) body.media = {media_ids: [String(mediaId)]};
    const res = await httpJson(ctx, `${ctx.base(API)}/2/tweets`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/json'}),
      body: JSON.stringify(body),
      provider: 'X API',
    });
    const id = requireJsonField(res?.data?.id, 'X returned no tweet id');
    return {providerPostId: String(id), url: `https://x.com/i/web/status/${id}`, receipt: {mediaId}};
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'X authorization expired; reconnect the account', {code: 'unauthorized'});
    const env = ctx.env;
    const basic = Buffer.from(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`).toString('base64');
    const res = await httpJson(ctx, `${ctx.base(API)}/2/oauth2/token`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + basic},
      body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: token.refresh}),
      provider: 'X token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'X returned no access token', {code: 'upstream'});
    return {
      access: res.access_token,
      refresh: res.refresh_token ?? token.refresh,
      scope: res.scope ?? token.scope,
      expiresAt: ctx.now() + Number(res.expires_in ?? 7200) * 1000,
      tokenType: res.token_type,
    };
  },
};

export function extensionFor(mime: string): string {
  const map: Record<string, string> = {'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'video/mp4': '.mp4', 'video/webm': '.webm'};
  return map[mime] ?? '.bin';
}

export {httpRequest};
