import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, bearer, normaliseIdentity, requireJsonField} from './http.ts';
import {hasEnv, missingEnv, requireTarget, type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';

const TIKTOK = 'https://open.tiktokapis.com';
const PINTEREST = 'https://api.pinterest.com';
const REDDIT = 'https://oauth.reddit.com';
const DISCORD = 'https://discord.com/api/v10';

/**
 * TikTok Content Posting API, FILE_UPLOAD path: initialise, upload bytes, then the
 * platform processes asynchronously and reports status by publish_id.
 * Direct Post requires an audited app; unaudited apps are limited to SELF_ONLY posts.
 */
export const tiktokAdapter: ProviderAdapter = {
  platform: 'TikTok',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: `${TIKTOK}/v2/oauth/token/`,
    scopes: ['user.info.basic', 'video.publish', 'video.upload'],
    pkce: true,
    clientAuth: 'body',
    supportsRefresh: true,
    docsUrl: 'https://developers.tiktok.com/apps',
    tokenHint: 'Paste a TikTok user access token with video.publish.',
  },
  limits: {maxChars: 2200, media: ['video']},
  requiredEnv: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(TIKTOK)}/v2/user/info/?fields=open_id,display_name,username`, {
      headers: bearer(token.access),
      provider: 'TikTok API',
    });
    const user = res?.data?.user;
    return normaliseIdentity(user?.open_id, user?.display_name ?? user?.username);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    if (!input.media || !input.media.mime.startsWith('video/')) throw new ProviderError(400, 'TikTok accepts video only', {code: 'validation'});
    const size = input.media.bytes.length;
    const privacy = input.target.privacy ?? 'SELF_ONLY';
    const init = await httpJson(ctx, `${ctx.base(TIKTOK)}/v2/post/publish/video/init/`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/json'}),
      body: JSON.stringify({
        post_info: {title: input.caption.slice(0, 2200), privacy_level: privacy, disable_comment: input.target.disableComment === 'true'},
        source_info: {source: 'FILE_UPLOAD', video_size: size, chunk_size: size, total_chunk_count: 1},
      }),
      provider: 'TikTok API',
    });
    const uploadUrl = requireJsonField(init?.data?.upload_url, 'TikTok returned no upload URL');
    const publishId = requireJsonField(init?.data?.publish_id, 'TikTok returned no publish id');
    const put = await httpRequest(ctx, String(uploadUrl), {
      method: 'PUT',
      headers: {'content-type': input.media.mime, 'content-range': `bytes 0-${size - 1}/${size}`, 'content-length': String(size)},
      body: new Uint8Array(input.media.bytes),
      provider: 'TikTok upload',
      timeoutMs: 300000,
    });
    if (put.status < 200 || put.status >= 300) throw new ProviderError(put.status, 'TikTok rejected the upload', {detail: put.text.slice(0, 300)});
    return {providerPostId: String(publishId), receipt: {publishId, privacy, note: 'TikTok processes uploads asynchronously'}};
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'TikTok authorization expired; reconnect the account', {code: 'unauthorized'});
    const res = await httpJson(ctx, `${ctx.base(TIKTOK)}/v2/oauth/token/`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        client_key: ctx.env.TIKTOK_CLIENT_KEY ?? '',
        client_secret: ctx.env.TIKTOK_CLIENT_SECRET ?? '',
        grant_type: 'refresh_token',
        refresh_token: token.refresh,
      }),
      provider: 'TikTok token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'TikTok returned no access token', {code: 'upstream'});
    return {
      access: res.access_token,
      refresh: res.refresh_token ?? token.refresh,
      scope: res.scope ?? token.scope,
      expiresAt: ctx.now() + Number(res.expires_in ?? 86400) * 1000,
    };
  },
};

export const pinterestAdapter: ProviderAdapter = {
  platform: 'Pinterest',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://www.pinterest.com/oauth/',
    tokenUrl: `${PINTEREST}/v5/oauth/token`,
    scopes: ['boards:read', 'pins:read', 'pins:write'],
    pkce: false,
    clientAuth: 'basic',
    supportsRefresh: true,
    docsUrl: 'https://developers.pinterest.com/apps/',
    tokenHint: 'Paste a Pinterest access token with pins:write.',
  },
  limits: {maxChars: 500, media: ['image', 'video'], requiresPublicMediaUrl: true, requiresTarget: ['boardId']},
  requiredEnv: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET']),
  validateTarget: (target) => requireTarget(target, ['boardId']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(PINTEREST)}/v5/user_account`, {headers: bearer(token.access), provider: 'Pinterest API'});
    return normaliseIdentity(res?.username ?? res?.id, res?.username ? '@' + res.username : undefined);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const boardId = requireJsonField(input.target.boardId, 'Pinterest needs a board id');
    if (!input.media) throw new ProviderError(400, 'Pinterest requires an image or video', {code: 'validation'});
    const mediaSource = input.media.publicUrl
      ? {source_type: input.media.mime.startsWith('video/') ? 'video_id' : 'image_url', url: input.media.publicUrl}
      : {source_type: 'image_base64', content_type: input.media.mime, data: Buffer.from(input.media.bytes).toString('base64')};
    const res = await httpJson(ctx, `${ctx.base(PINTEREST)}/v5/pins`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/json'}),
      body: JSON.stringify({
        board_id: boardId,
        title: (input.title ?? input.caption.split('\n')[0]).slice(0, 100),
        description: input.caption.slice(0, 500),
        ...(input.link ? {link: input.link} : {}),
        media_source: mediaSource,
      }),
      provider: 'Pinterest API',
    });
    const id = requireJsonField(res?.id, 'Pinterest returned no pin id');
    return {providerPostId: String(id), url: `https://www.pinterest.com/pin/${id}/`};
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'Pinterest authorization expired; reconnect the account', {code: 'unauthorized'});
    const basic = Buffer.from(`${ctx.env.PINTEREST_CLIENT_ID}:${ctx.env.PINTEREST_CLIENT_SECRET}`).toString('base64');
    const res = await httpJson(ctx, `${ctx.base(PINTEREST)}/v5/oauth/token`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + basic},
      body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: token.refresh}),
      provider: 'Pinterest token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'Pinterest returned no access token', {code: 'upstream'});
    return {access: res.access_token, refresh: res.refresh_token ?? token.refresh, scope: res.scope, expiresAt: ctx.now() + Number(res.expires_in ?? 2592000) * 1000};
  },
};

export const redditAdapter: ProviderAdapter = {
  platform: 'Reddit',
  auth: {
    kind: 'oauth2',
    authorizeUrl: 'https://www.reddit.com/api/v1/authorize',
    tokenUrl: 'https://www.reddit.com/api/v1/access_token',
    scopes: ['identity', 'submit', 'read'],
    pkce: false,
    clientAuth: 'basic',
    supportsRefresh: true,
    docsUrl: 'https://www.reddit.com/prefs/apps',
    tokenHint: 'Paste a Reddit access token with submit scope.',
  },
  limits: {maxChars: 40000, media: ['image', 'none'], requiresTarget: ['subreddit']},
  requiredEnv: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
  configured: (env) => hasEnv(env, ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET']),
  missing: (env) => missingEnv(env, ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET']),
  validateTarget: (target) => requireTarget(target, ['subreddit']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(REDDIT)}/api/v1/me`, {
      headers: bearer(token.access, {'user-agent': 'SocialHub/5.0 (publishing)'}),
      provider: 'Reddit API',
    });
    return normaliseIdentity(res?.id, res?.name ? 'u/' + res.name : undefined);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const subreddit = requireJsonField(input.target.subreddit, 'Reddit needs a subreddit');
    const title = (input.title?.trim() || input.caption.split('\n')[0] || 'Untitled').slice(0, 300);
    const params = new URLSearchParams({
      sr: subreddit,
      title,
      api_type: 'json',
      kind: input.link ? 'link' : 'self',
      ...(input.link ? {url: input.link} : {text: input.caption}),
    });
    const res = await httpJson(ctx, `${ctx.base(REDDIT)}/api/submit`, {
      method: 'POST',
      headers: bearer(token.access, {'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'SocialHub/5.0 (publishing)'}),
      body: params,
      provider: 'Reddit API',
    });
    const data = res?.json?.data;
    if (res?.json?.errors?.length) throw new ProviderError(400, String(res.json.errors[0]?.[1] ?? 'Reddit rejected the post'), {code: 'validation'});
    const id = data?.id ?? data?.name;
    if (!id) throw new ProviderError(502, 'Reddit returned no post id', {code: 'upstream'});
    return {providerPostId: String(id), url: data?.url ?? `https://www.reddit.com/comments/${String(id).replace(/^t3_/, '')}`};
  },

  async refresh(token: Token, ctx: ProviderContext): Promise<Token> {
    if (!token.refresh) throw new ProviderError(401, 'Reddit authorization expired; reconnect the account', {code: 'unauthorized'});
    const basic = Buffer.from(`${ctx.env.REDDIT_CLIENT_ID}:${ctx.env.REDDIT_CLIENT_SECRET}`).toString('base64');
    const res = await httpJson(ctx, `${ctx.base('https://www.reddit.com')}/api/v1/access_token`, {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + basic, 'user-agent': 'SocialHub/5.0 (publishing)'},
      body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: token.refresh}),
      provider: 'Reddit token endpoint',
    });
    if (typeof res?.access_token !== 'string') throw new ProviderError(502, 'Reddit returned no access token', {code: 'upstream'});
    return {access: res.access_token, refresh: token.refresh, scope: res.scope, expiresAt: ctx.now() + Number(res.expires_in ?? 3600) * 1000};
  },
};

export const discordAdapter: ProviderAdapter = {
  platform: 'Discord',
  auth: {
    kind: 'bot',
    docsUrl: 'https://discord.com/developers/applications',
    tokenHint: 'Paste a bot token that is a member of the target channel.',
  },
  limits: {maxChars: 2000, media: ['image', 'video'], requiresTarget: ['channelId']},
  requiredEnv: [],
  configured: () => true,
  missing: () => [],
  validateTarget: (target) => requireTarget(target, ['channelId']),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    const res = await httpJson(ctx, `${ctx.base(DISCORD)}/users/@me`, {
      headers: {Authorization: 'Bot ' + token.access},
      provider: 'Discord API',
    });
    return normaliseIdentity(res?.id, res?.username);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const channelId = requireJsonField(input.target.channelId, 'Discord needs a channel id');
    const url = `${ctx.base(DISCORD)}/channels/${encodeURIComponent(channelId)}/messages`;
    const headers = {Authorization: 'Bot ' + token.access};
    let res: any;
    if (input.media) {
      const form = new FormData();
      form.set('payload_json', JSON.stringify({content: input.caption.slice(0, 2000)}));
      form.set('files[0]', new Blob([new Uint8Array(input.media.bytes)], {type: input.media.mime}), 'upload' + (input.media.mime.startsWith('video/') ? '.mp4' : '.png'));
      res = await httpJson(ctx, url, {method: 'POST', headers, body: form, provider: 'Discord API', timeoutMs: 120000});
    } else {
      res = await httpJson(ctx, url, {
        method: 'POST',
        headers: {...headers, 'content-type': 'application/json'},
        body: JSON.stringify({content: input.caption.slice(0, 2000)}),
        provider: 'Discord API',
      });
    }
    const id = requireJsonField(res?.id, 'Discord returned no message id');
    return {providerPostId: String(id), url: `https://discord.com/channels/${input.target.guildId ?? '@me'}/${channelId}/${id}`};
  },
};
