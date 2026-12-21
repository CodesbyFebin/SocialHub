import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, bearer, normaliseIdentity, requireJsonField} from './http.ts';
import {hasEnv, missingEnv, type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';

const API = 'https://api.linkedin.com';
const AUTH = 'https://www.linkedin.com';

/**
 * LinkedIn REST API (versioned).
 * Posts use /rest/posts with the LinkedIn-Version header; images use
 * /rest/images?action=initializeUpload followed by a binary PUT to the returned URL.
 */
export const linkedinAdapter: ProviderAdapter = {
  platform: 'LinkedIn',
  auth: {
    kind: 'oauth2',
    authorizeUrl: `${AUTH}/oauth/v2/authorization`,
    tokenUrl: `${AUTH}/oauth/v2/accessToken`,
    scopes: ['openid', 'profile', 'w_member_social'],
    pkce: false,
    clientAuth: 'body',
    supportsRefresh: true,
    docsUrl: 'https://www.linkedin.com/developers/apps',
    tokenHint: 'Paste a member access token with w_member_social.',
  },
  limits: {maxChars: 3000, media: ['image']},
  requiredEnv: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(API)}/v2/userinfo`, {headers: bearer(token.access), provider: 'LinkedIn API'});
    return normaliseIdentity(res?.sub, res?.name ?? res?.email);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    if (!input.caption.trim()) throw new ProviderError(400, 'LinkedIn requires commentary text', {code: 'validation'});
    if (input.caption.length > 3000) throw new ProviderError(400, 'LinkedIn accepts at most 3000 characters', {code: 'validation'});

    const me = await httpJson(ctx, `${ctx.base(API)}/v2/userinfo`, {headers: bearer(token.access), provider: 'LinkedIn API'});
    const author = `urn:li:person:${requireJsonField(me?.sub, 'LinkedIn returned no member id')}`;
    const version = ctx.env.LINKEDIN_API_VERSION && /^\d{6}$/.test(ctx.env.LINKEDIN_API_VERSION) ? ctx.env.LINKEDIN_API_VERSION : '202501';
    const headers = {
      ...bearer(token.access, {'content-type': 'application/json', 'LinkedIn-Version': version, 'X-Restli-Protocol-Version': '2.0.0'}),
    };

    let content: Record<string, unknown> | undefined;
    if (input.media) {
      if (input.media.mime.startsWith('video/')) throw new ProviderError(400, 'LinkedIn video upload is not enabled on this adapter; use an image', {code: 'validation'});
      const init = await httpJson(ctx, `${ctx.base(API)}/rest/images?action=initializeUpload`, {
        method: 'POST',
        headers,
        body: JSON.stringify({initializeUploadRequest: {owner: author}}),
        provider: 'LinkedIn API',
      });
      const uploadUrl = requireJsonField(init?.value?.uploadUrl, 'LinkedIn returned no upload URL');
      const imageUrn = requireJsonField(init?.value?.image, 'LinkedIn returned no image URN');
      const put = await httpRequest(ctx, String(uploadUrl), {
        method: 'PUT',
        headers: {Authorization: `Bearer ${token.access}`, 'content-type': input.media.mime},
        body: new Uint8Array(input.media.bytes),
        provider: 'LinkedIn upload',
        timeoutMs: 120000,
      });
      if (put.status < 200 || put.status >= 300) {
        throw new ProviderError(put.status, 'LinkedIn rejected the image upload', {detail: put.text.slice(0, 300)});
      }
      content = {media: {id: imageUrn, title: (input.title ?? 'SocialHub upload').slice(0, 200)}};
    }

    const body = {
      author,
      commentary: input.caption,
      visibility: 'PUBLIC',
      distribution: {feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: []},
      ...(content ? {content} : {}),
      ...(input.link ? {content: {...(content ?? {}), article: {source: input.link}}} : {}),
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    };
    const res = await httpRequest(ctx, `${ctx.base(API)}/rest/posts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      provider: 'LinkedIn API',
    });
    if (res.status < 200 || res.status >= 300) {
      throw new ProviderError(res.status, res.json?.message ?? 'LinkedIn rejected the post', {detail: res.json});
    }
    const id = res.headers.get('x-restli-id') ?? res.json?.id;
    if (!id) throw new ProviderError(502, 'LinkedIn returned no post id', {code: 'upstream'});
    return {providerPostId: String(id), url: `https://www.linkedin.com/feed/update/${encodeURIComponent(String(id))}`};
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'LinkedIn authorization expired; reconnect the account', {code: 'unauthorized'});
    const res = await httpJson(ctx, `${ctx.base(AUTH)}/oauth/v2/accessToken`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: token.refresh,
        client_id: ctx.env.LINKEDIN_CLIENT_ID ?? '',
        client_secret: ctx.env.LINKEDIN_CLIENT_SECRET ?? '',
      }),
      provider: 'LinkedIn token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'LinkedIn returned no access token', {code: 'upstream'});
    return {
      access: res.access_token,
      refresh: res.refresh_token ?? token.refresh,
      scope: res.scope ?? token.scope,
      expiresAt: ctx.now() + Number(res.expires_in ?? 3600) * 1000,
    };
  },
};
