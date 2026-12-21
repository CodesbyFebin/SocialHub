import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, bearer, normaliseIdentity, requireJsonField} from './http.ts';
import {hasEnv, missingEnv, requireTarget, type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';
import {extensionFor} from './x.ts';

const GRAPH = 'https://graph.facebook.com';
const IG_GRAPH = 'https://graph.instagram.com';
const THREADS = 'https://graph.threads.net';

/** Graph versions are pinned by configuration so a silent platform rollout cannot break delivery. */
export function graphVersion(env: NodeJS.ProcessEnv, key: string, fallback: string): string {
  const value = env[key];
  return value && /^v\d+\.\d+$/.test(value) ? value : fallback;
}

const pageToken = (token: Token, input: PublishInput) => input.target.pageToken?.trim() || token.access;

export const facebookAdapter: ProviderAdapter = {
  platform: 'Facebook',
  auth: {
    kind: 'oauth2',
    authorizeUrl: `${GRAPH}/dialog/oauth`,
    tokenUrl: `${GRAPH}/oauth/access_token`,
    scopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'],
    pkce: false,
    clientAuth: 'body',
    supportsRefresh: false,
    docsUrl: 'https://developers.facebook.com/apps',
    tokenHint: 'Paste a Page or user access token with pages_manage_posts.',
  },
  limits: {maxChars: 63206, media: ['image', 'video'], requiresTarget: ['pageId']},
  requiredEnv: ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET']),
  validateTarget: (target) => requireTarget(target, ['pageId']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const v = graphVersion(ctx.env, 'META_GRAPH_VERSION', 'v23.0');
    const res = await httpJson(ctx, `${ctx.base(GRAPH)}/${v}/me?fields=id,name`, {headers: bearer(token.access), provider: 'Facebook Graph'});
    return normaliseIdentity(res?.id, res?.name);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const pageId = requireJsonField(input.target.pageId, 'Facebook publishing needs a Page id');
    const v = graphVersion(ctx.env, 'META_GRAPH_VERSION', 'v23.0');
    const base = `${ctx.base(GRAPH)}/${v}/${encodeURIComponent(pageId)}`;

    if (!input.media) {
      const res = await httpJson(ctx, `${base}/feed`, {
        method: 'POST',
        headers: bearer(pageToken(token, input), {'content-type': 'application/json'}),
        body: JSON.stringify({message: input.caption, ...(input.link ? {link: input.link} : {})}),
        provider: 'Facebook Graph',
      });
      const id = requireJsonField(res?.id, 'Facebook returned no post id');
      return {providerPostId: String(id), url: `https://www.facebook.com/${id}`};
    }

    const form = new FormData();
    form.set('source', new Blob([new Uint8Array(input.media.bytes)], {type: input.media.mime}), 'upload' + extensionFor(input.media.mime));
    const isVideo = input.media.mime.startsWith('video/');
    form.set(isVideo ? 'description' : 'caption', input.caption);
    if (input.link && !isVideo) form.set('link', input.link);
    const res = await httpJson(ctx, `${base}/${isVideo ? 'videos' : 'photos'}`, {
      method: 'POST',
      headers: bearer(pageToken(token, input)),
      body: form,
      provider: 'Facebook Graph',
      timeoutMs: 180000,
    });
    const id = res?.id ?? res?.post_id;
    if (!id) throw new ProviderError(502, 'Facebook returned no media id', {code: 'upstream'});
    return {providerPostId: String(id), url: `https://www.facebook.com/${id}`, receipt: {kind: isVideo ? 'video' : 'photo'}};
  },
};

export const instagramAdapter: ProviderAdapter = {
  platform: 'Instagram',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://www.instagram.com/oauth/authorize',
    tokenUrl: 'https://api.instagram.com/oauth/access_token',
    scopes: ['instagram_business_basic', 'instagram_business_content_publish'],
    pkce: false,
    clientAuth: 'body',
    supportsRefresh: false,
    docsUrl: 'https://developers.facebook.com/docs/instagram-platform',
    tokenHint: 'Paste an Instagram professional-account access token with content publish permission.',
  },
  limits: {maxChars: 2200, media: ['image', 'video'], requiresPublicMediaUrl: true},
  requiredEnv: ['INSTAGRAM_CLIENT_ID', 'INSTAGRAM_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['INSTAGRAM_CLIENT_ID', 'INSTAGRAM_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['INSTAGRAM_CLIENT_ID', 'INSTAGRAM_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const v = graphVersion(ctx.env, 'INSTAGRAM_GRAPH_VERSION', 'v23.0');
    const res = await httpJson(ctx, `${ctx.base(IG_GRAPH)}/${v}/me?fields=user_id,username`, {headers: bearer(token.access), provider: 'Instagram Graph'});
    return normaliseIdentity(res?.user_id ?? res?.id, res?.username ? '@' + res.username : undefined);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const v = graphVersion(ctx.env, 'INSTAGRAM_GRAPH_VERSION', 'v23.0');
    const host = ctx.base(IG_GRAPH);
    let igId = input.target.igUserId?.trim();
    if (!igId) {
      const me = await httpJson(ctx, `${host}/${v}/me?fields=user_id,id`, {headers: bearer(token.access), provider: 'Instagram Graph'});
      igId = String(me?.user_id ?? me?.id ?? '');
    }
    if (!igId) throw new ProviderError(400, 'Instagram publishing needs the professional account id', {code: 'validation'});
    if (!input.media) throw new ProviderError(400, 'Instagram requires an image or video', {code: 'validation'});
    const publicUrl = input.media.publicUrl;
    if (!publicUrl) throw new ProviderError(400, 'Instagram pulls media by URL; attach media from a public origin', {code: 'validation'});

    const isVideo = input.media.mime.startsWith('video/');
    const container = await httpJson(ctx, `${host}/${v}/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/json'}),
      body: JSON.stringify({
        ...(isVideo ? {media_type: 'REELS', video_url: publicUrl} : {image_url: publicUrl}),
        caption: input.caption,
      }),
      provider: 'Instagram Graph',
    });
    const creationId = requireJsonField(container?.id, 'Instagram returned no container id');
    const published = await httpJson(ctx, `${host}/${v}/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/json'}),
      body: JSON.stringify({creation_id: creationId}),
      provider: 'Instagram Graph',
    });
    const id = requireJsonField(published?.id, 'Instagram returned no media id');
    return {providerPostId: String(id), url: `https://www.instagram.com/p/${id}`, receipt: {creationId}};
  },
};

export const threadsAdapter: ProviderAdapter = {
  platform: 'Threads',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://threads.net/oauth/authorize',
    tokenUrl: `${THREADS}/oauth/access_token`,
    scopes: ['threads_basic', 'threads_content_publish'],
    pkce: false,
    clientAuth: 'body',
    supportsRefresh: true,
    docsUrl: 'https://developers.facebook.com/docs/threads',
    tokenHint: 'Paste a Threads access token with content publish permission.',
  },
  limits: {maxChars: 500, media: ['image', 'video'], requiresPublicMediaUrl: true},
  requiredEnv: ['THREADS_CLIENT_ID', 'THREADS_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['THREADS_CLIENT_ID', 'THREADS_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['THREADS_CLIENT_ID', 'THREADS_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(THREADS)}/v1.0/me?fields=id,username`, {headers: bearer(token.access), provider: 'Threads API'});
    return normaliseIdentity(res?.id, res?.username ? '@' + res.username : undefined);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const host = ctx.base(THREADS);
    let userId = input.target.threadsUserId?.trim();
    if (!userId) {
      const me = await httpJson(ctx, `${host}/v1.0/me?fields=id`, {headers: bearer(token.access), provider: 'Threads API'});
      userId = String(me?.id ?? '');
    }
    if (!userId) throw new ProviderError(400, 'Threads publishing needs the user id', {code: 'validation'});

    const params: Record<string, string> = {text: input.caption};
    if (input.media?.publicUrl) {
      if (input.media.mime.startsWith('video/')) {
        params.media_type = 'VIDEO';
        params.video_url = input.media.publicUrl;
      } else {
        params.media_type = 'IMAGE';
        params.image_url = input.media.publicUrl;
      }
    } else {
      params.media_type = 'TEXT';
    }
    const container = await httpJson(ctx, `${host}/v1.0/${encodeURIComponent(userId)}/threads`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/x-www-form-urlencoded'}),
      body: new URLSearchParams(params),
      provider: 'Threads API',
    });
    const creationId = requireJsonField(container?.id, 'Threads returned no container id');
    const published = await httpJson(ctx, `${host}/v1.0/${encodeURIComponent(userId)}/threads_publish`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/x-www-form-urlencoded'}),
      body: new URLSearchParams({creation_id: creationId}),
      provider: 'Threads API',
    });
    const id = requireJsonField(published?.id, 'Threads returned no post id');
    return {providerPostId: String(id), url: `https://www.threads.net/@${input.target.username ?? 'me'}/post/${id}`, receipt: {creationId}};
  },
};

export const whatsappAdapter: ProviderAdapter = {
  platform: 'WhatsApp',
  auth: {
    kind: 'token',
    docsUrl: 'https://business.facebook.com/wa/manage/phone-numbers/',
    tokenHint: 'Paste a WhatsApp Cloud API permanent token.',
  },
  limits: {maxChars: 4096, media: ['image', 'video'], requiresTarget: ['phoneNumberId', 'recipient']},
  requiredEnv: ['WHATSAPP_PHONE_NUMBER_ID'],
  configured: (env) => hasEnv(env, ['WHATSAPP_PHONE_NUMBER_ID']),
  missing: (env) => missingEnv(env, ['WHATSAPP_PHONE_NUMBER_ID']),
  validateTarget: (target) => requireTarget(target, ['phoneNumberId', 'recipient']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const v = graphVersion(ctx.env, 'META_GRAPH_VERSION', 'v23.0');
    const phoneId = ctx.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!phoneId) throw new ProviderError(503, 'Set WHATSAPP_PHONE_NUMBER_ID first', {code: 'not_configured'});
    const res = await httpJson(ctx, `${ctx.base(GRAPH)}/${v}/${encodeURIComponent(phoneId)}?fields=verified_name,display_phone_number`, {
      headers: bearer(token.access),
      provider: 'WhatsApp Cloud API',
    });
    return normaliseIdentity(phoneId, res?.verified_name ?? res?.display_phone_number);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const phoneId = requireJsonField(input.target.phoneNumberId ?? ctx.env.WHATSAPP_PHONE_NUMBER_ID, 'WhatsApp needs a phone number id');
    const to = requireJsonField(input.target.recipient, 'WhatsApp needs a recipient number');
    const v = graphVersion(ctx.env, 'META_GRAPH_VERSION', 'v23.0');
    const url = `${ctx.base(GRAPH)}/${v}/${encodeURIComponent(phoneId)}/messages`;
    const headers = bearer(token.access, {'content-type': 'application/json'});
    const payload = input.media?.publicUrl
      ? {
          messaging_product: 'whatsapp',
          to,
          type: input.media.mime.startsWith('video/') ? 'video' : 'image',
          [input.media.mime.startsWith('video/') ? 'video' : 'image']: {link: input.media.publicUrl, caption: input.caption},
        }
      : {messaging_product: 'whatsapp', to, type: 'text', text: {body: input.caption}};
    const res = await httpJson(ctx, url, {method: 'POST', headers, body: JSON.stringify(payload), provider: 'WhatsApp Cloud API'});
    const id = res?.messages?.[0]?.id;
    if (!id) throw new ProviderError(502, 'WhatsApp returned no message id', {code: 'upstream'});
    return {providerPostId: String(id), receipt: {recipient: to}};
  },
};

export {httpRequest};
