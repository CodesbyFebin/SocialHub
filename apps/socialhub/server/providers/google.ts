import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, bearer, normaliseIdentity, requireJsonField} from './http.ts';
import {hasEnv, missingEnv, type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';

const UPLOAD = 'https://www.googleapis.com/upload/youtube/v3/videos';
const API = 'https://youtube.googleapis.com/youtube/v3';

/**
 * YouTube Data API v3.
 * Uploads use uploadType=multipart (metadata + bytes in one multipart/related body),
 * which is atomic and avoids resumable-session bookkeeping for short-form video.
 */
export const youtubeAdapter: ProviderAdapter = {
  platform: 'YouTube',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/youtube.upload'],
    pkce: true,
    clientAuth: 'body',
    supportsRefresh: true,
    docsUrl: 'https://console.cloud.google.com/apis/credentials',
    tokenHint: 'Use Google consent; YouTube needs the youtube.upload scope.',
  },
  limits: {maxChars: 5000, media: ['video']},
  requiredEnv: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(API)}/channels?part=snippet&mine=true`, {headers: bearer(token.access), provider: 'YouTube API'});
    const channel = res?.items?.[0];
    if (!channel) throw new ProviderError(422, 'No YouTube channel is attached to this Google account', {code: 'validation'});
    return normaliseIdentity(channel.id, channel.snippet?.title);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    if (!input.media) throw new ProviderError(400, 'YouTube publishing requires a video file', {code: 'validation'});
    if (!input.media.mime.startsWith('video/')) throw new ProviderError(400, 'YouTube accepts video only', {code: 'validation'});
    const title = (input.title?.trim() || input.caption.split('\n')[0] || 'Untitled').slice(0, 100);
    const metadata = {
      snippet: {title, description: input.caption.slice(0, 5000), categoryId: input.target.categoryId ?? '22'},
      status: {
        privacyStatus: input.target.privacyStatus ?? 'private',
        selfDeclaredMadeForKids: input.target.madeForKids === 'true',
      },
    };
    const boundary = 'socialhub-' + Math.random().toString(36).slice(2);
    const head = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${input.media.mime}\r\n\r\n`,
      'utf8',
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
    const body = Buffer.concat([head, Buffer.from(input.media.bytes), tail]);

    const res = await httpRequest(ctx, `${ctx.base(UPLOAD)}?uploadType=multipart&part=snippet,status`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': `multipart/related; boundary=${boundary}`}),
      body: new Uint8Array(body),
      provider: 'YouTube upload',
      timeoutMs: 300000,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new ProviderError(res.status, res.json?.error?.message ?? 'YouTube rejected the upload', {detail: res.json?.error});
    }
    const id = requireJsonField(res.json?.id, 'YouTube returned no video id');
    return {
      providerPostId: String(id),
      url: `https://www.youtube.com/watch?v=${id}`,
      receipt: {privacyStatus: metadata.status.privacyStatus, title},
    };
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'Google authorization expired; reconnect YouTube', {code: 'unauthorized'});
    const res = await httpJson(ctx, `${ctx.base('https://oauth2.googleapis.com')}/token`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: token.refresh,
        client_id: ctx.env.GOOGLE_CLIENT_ID ?? '',
        client_secret: ctx.env.GOOGLE_CLIENT_SECRET ?? '',
      }),
      provider: 'Google token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'Google returned no access token', {code: 'upstream'});
    return {
      access: res.access_token,
      refresh: token.refresh,
      scope: res.scope ?? token.scope,
      expiresAt: ctx.now() + Number(res.expires_in ?? 3600) * 1000,
    };
  },
};
