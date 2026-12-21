import test from 'node:test';
import assert from 'node:assert/strict';
import {mockProvider} from './helpers/mock.ts';
import {providerContext, adapterFor, providerCatalog} from '../server/providers/index.ts';
import {ProviderError} from '../server/errors.ts';
import type {PublishInput} from '../server/providers/types.ts';

const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(64, 7)]);
const MP4 = Buffer.concat([Buffer.from('0000ftypisom', 'ascii'), Buffer.alloc(64, 3)]);

const ENV: NodeJS.ProcessEnv = {
  X_CLIENT_ID: 'x-id',
  X_CLIENT_SECRET: 'x-secret',
  LINKEDIN_CLIENT_ID: 'li-id',
  LINKEDIN_CLIENT_SECRET: 'li-secret',
  FACEBOOK_CLIENT_ID: 'fb-id',
  FACEBOOK_CLIENT_SECRET: 'fb-secret',
  INSTAGRAM_CLIENT_ID: 'ig-id',
  INSTAGRAM_CLIENT_SECRET: 'ig-secret',
  THREADS_CLIENT_ID: 'th-id',
  THREADS_CLIENT_SECRET: 'th-secret',
  GOOGLE_CLIENT_ID: 'g-id',
  GOOGLE_CLIENT_SECRET: 'g-secret',
  TIKTOK_CLIENT_KEY: 'tt-key',
  TIKTOK_CLIENT_SECRET: 'tt-secret',
  PINTEREST_CLIENT_ID: 'pin-id',
  PINTEREST_CLIENT_SECRET: 'pin-secret',
  REDDIT_CLIENT_ID: 'rd-id',
  REDDIT_CLIENT_SECRET: 'rd-secret',
  WHATSAPP_PHONE_NUMBER_ID: '1234567890',
  META_GRAPH_VERSION: 'v23.0',
  INSTAGRAM_GRAPH_VERSION: 'v23.0',
};

const BASES = [
  'https://api.x.com',
  'https://api.linkedin.com',
  'https://www.linkedin.com',
  'https://graph.facebook.com',
  'https://graph.instagram.com',
  'https://graph.threads.net',
  'https://youtube.googleapis.com/youtube/v3',
  'https://www.googleapis.com/upload/youtube/v3/videos',
  'https://oauth2.googleapis.com',
  'https://api.telegram.org',
  'https://open.tiktokapis.com',
  'https://api.pinterest.com',
  'https://oauth.reddit.com',
  'https://www.reddit.com',
  'https://discord.com/api/v10',
];

function ctxFor(url: string) {
  const endpoints = Object.fromEntries(BASES.map((b) => [b, url + new URL(b).pathname.replace(/\/$/, '')]));
  return providerContext({env: ENV, endpoints});
}

const input = (over: Partial<PublishInput> = {}): PublishInput => ({caption: 'Hello from SocialHub', target: {}, ...over});

test('every platform in the catalog has an adapter and honest capability metadata', () => {
  const catalog = providerCatalog(ENV);
  assert.equal(catalog.length, 12);
  for (const entry of catalog) {
    assert.ok(entry.limits.maxChars > 0, entry.platform);
    assert.ok(['oauth2', 'token', 'bot'].includes(entry.authKind), entry.platform);
    assert.equal(entry.configured, true, entry.platform + ' should be configured with full env');
  }
  const bare = providerCatalog({});
  assert.equal(bare.filter((c) => c.platform === 'Twitter')[0].configured, false);
  assert.deepEqual(bare.filter((c) => c.platform === 'Twitter')[0].missing, ['X_CLIENT_ID', 'X_CLIENT_SECRET']);
  assert.equal(bare.filter((c) => c.platform === 'Telegram')[0].configured, true, 'bot tokens need no server credentials');
});

test('X adapter: identity, media upload then tweet, with user-context bearer', async () => {
  const mock = await mockProvider({
    'GET /2/users/me': () => ({body: {data: {id: '42', username: 'febin'}}}),
    'POST /2/media/upload': () => ({body: {data: {id: 'media-77'}}}),
    'POST /2/tweets': () => ({body: {data: {id: '1900'}}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('Twitter');
    const identity = await adapter.identity({access: 'tok'}, ctx);
    assert.deepEqual(identity, {id: '42', label: '@febin'});
    const result = await adapter.publish({access: 'tok'}, input({media: {id: 'm1', mime: 'image/png', bytes: PNG}}), ctx);
    assert.equal(result.providerPostId, '1900');
    assert.equal(result.url, 'https://x.com/i/web/status/1900');
    const tweet = mock.find('POST', '/2/tweets')!;
    assert.equal(tweet.headers.authorization, 'Bearer tok');
    assert.deepEqual(tweet.json, {text: 'Hello from SocialHub', media: {media_ids: ['media-77']}});
    const upload = mock.find('POST', '/2/media/upload')!;
    assert.match(upload.contentType, /multipart\/form-data; boundary=/);
    assert.match(upload.body, /name="media_category"\r\n\r\ntweet_image/);
  } finally {
    await mock.close();
  }
});

test('X adapter: caption over 280 characters fails before any network call', async () => {
  const mock = await mockProvider({});
  try {
    await assert.rejects(
      () => adapterFor('Twitter').publish({access: 'tok'}, input({caption: 'x'.repeat(281)}), ctxFor(mock.url)),
      (err: ProviderError) => err.code === 'validation',
    );
    assert.equal(mock.requests.length, 0);
  } finally {
    await mock.close();
  }
});

test('LinkedIn adapter: userinfo, image initializeUpload, binary PUT, versioned post', async () => {
  const mock = await mockProvider({
    'GET /v2/userinfo': () => ({body: {sub: 'abc123', name: 'Febin'}}),
    'POST /rest/images': () => ({body: {value: {uploadUrl: 'PLACEHOLDER', image: 'urn:li:image:C4E22AQH'}}}),
    'PUT /upload-image': () => ({status: 201, body: {}}),
    'POST /rest/posts': () => ({status: 201, headers: {'x-restli-id': 'urn:li:share:7123'}, body: {}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    // the upload URL comes from the provider response, so point it at the mock explicitly
    mock.requests.length = 0;
    const adapter = adapterFor('LinkedIn');
    const identity = await adapter.identity({access: 'li-token'}, ctx);
    assert.deepEqual(identity, {id: 'abc123', label: 'Febin'});

    const original = globalThis.fetch;
    const result = await (async () => {
      // patch the initializeUpload response with the mock's own upload URL
      const realFetch = ctx.fetch;
      ctx.fetch = (async (url: any, init: any) => {
        const res = await realFetch(url, init);
        if (String(url).includes('/rest/images')) {
          const body = await res.json();
          body.value.uploadUrl = mock.url + '/upload-image';
          return new Response(JSON.stringify(body), {status: res.status, headers: {'content-type': 'application/json'}});
        }
        return res;
      }) as typeof fetch;
      return adapter.publish({access: 'li-token'}, input({media: {id: 'm', mime: 'image/png', bytes: PNG}}), ctx);
    })();
    ctx.fetch = original;

    assert.equal(result.providerPostId, 'urn:li:share:7123');
    const post = mock.find('POST', '/rest/posts')!;
    assert.equal(post.headers['linkedin-version'], '202501');
    assert.equal(post.headers['x-restli-protocol-version'], '2.0.0');
    assert.equal(post.json.author, 'urn:li:person:abc123');
    assert.equal(post.json.lifecycleState, 'PUBLISHED');
    assert.deepEqual(post.json.content.media, {id: 'urn:li:image:C4E22AQH', title: 'SocialHub upload'});
    const put = mock.find('PUT', '/upload-image')!;
    assert.equal(put.headers['content-type'], 'image/png');
  } finally {
    await mock.close();
  }
});

test('Facebook adapter: Page feed text and photo upload', async () => {
  const mock = await mockProvider({
    'GET /v23.0/me': () => ({body: {id: 'page-1', name: 'SocialHub Page'}}),
    'POST /v23.0/page-1/feed': () => ({body: {id: 'page-1_99'}}),
    'POST /v23.0/page-1/photos': () => ({body: {id: 'photo-5', post_id: 'page-1_100'}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('Facebook');
    assert.equal((await adapter.identity({access: 'fb'}, ctx)).label, 'SocialHub Page');
    const text = await adapter.publish({access: 'fb'}, input({target: {pageId: 'page-1'}, link: 'https://example.com'}), ctx);
    assert.equal(text.providerPostId, 'page-1_99');
    assert.deepEqual(mock.find('POST', '/v23.0/page-1/feed')!.json, {message: 'Hello from SocialHub', link: 'https://example.com'});
    const photo = await adapter.publish({access: 'fb'}, input({target: {pageId: 'page-1'}, media: {id: 'm', mime: 'image/png', bytes: PNG}}), ctx);
    assert.equal(photo.providerPostId, 'photo-5');
    assert.match(mock.find('POST', '/v23.0/page-1/photos')!.body, /name="caption"/);
  } finally {
    await mock.close();
  }
});

test('Instagram adapter: two-step container publish and public URL requirement', async () => {
  const mock = await mockProvider({
    'POST /v23.0/17841400000/media': () => ({body: {id: 'container-1'}}),
    'POST /v23.0/17841400000/media_publish': () => ({body: {id: 'media-9'}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('Instagram');
    await assert.rejects(
      () => adapter.publish({access: 'ig'}, input({target: {igUserId: '17841400000'}, media: {id: 'm', mime: 'image/png', bytes: PNG}}), ctx),
      (err: ProviderError) => err.code === 'validation' && /public origin/.test(err.message),
    );
    const result = await adapter.publish(
      {access: 'ig'},
      input({target: {igUserId: '17841400000'}, media: {id: 'm', mime: 'image/png', bytes: PNG, publicUrl: 'https://cdn.example.com/a.png'}}),
      ctx,
    );
    assert.equal(result.providerPostId, 'media-9');
    assert.deepEqual(mock.find('POST', '/v23.0/17841400000/media')!.json, {image_url: 'https://cdn.example.com/a.png', caption: 'Hello from SocialHub'});
    assert.deepEqual(mock.find('POST', '/v23.0/17841400000/media_publish')!.json, {creation_id: 'container-1'});
  } finally {
    await mock.close();
  }
});

test('Threads adapter publishes TEXT containers and reels', async () => {
  const mock = await mockProvider({
    'GET /v1.0/me': () => ({body: {id: 'th-user', username: 'febin'}}),
    'POST /v1.0/th-user/threads': () => ({body: {id: 'container-th'}}),
    'POST /v1.0/th-user/threads_publish': () => ({body: {id: 'thread-1'}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('Threads');
    assert.equal((await adapter.identity({access: 'th'}, ctx)).label, '@febin');
    const result = await adapter.publish({access: 'th'}, input(), ctx);
    assert.equal(result.providerPostId, 'thread-1');
    const body = new URLSearchParams(mock.find('POST', '/v1.0/th-user/threads')!.body);
    assert.equal(body.get('media_type'), 'TEXT');
    assert.equal(body.get('text'), 'Hello from SocialHub');
  } finally {
    await mock.close();
  }
});

test('YouTube adapter: channel identity and multipart/related upload', async () => {
  const mock = await mockProvider({
    'GET /youtube/v3/channels': () => ({body: {items: [{id: 'UC123', snippet: {title: 'Febin Channel'}}]}}),
    'POST /upload/youtube/v3/videos': () => ({body: {id: 'vid-1'}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('YouTube');
    assert.deepEqual(await adapter.identity({access: 'g'}, ctx), {id: 'UC123', label: 'Febin Channel'});
    const result = await adapter.publish({access: 'g'}, input({media: {id: 'v', mime: 'video/mp4', bytes: MP4}, title: 'Shorts #1'}), ctx);
    assert.equal(result.providerPostId, 'vid-1');
    const upload = mock.find('POST', '/upload/youtube/v3/videos')!;
    assert.match(upload.contentType, /multipart\/related; boundary=/);
    assert.match(upload.body, /"title":"Shorts #1"/);
    assert.match(upload.body, /"privacyStatus":"private"/);
    assert.ok(upload.query.includes('uploadType=multipart'));
  } finally {
    await mock.close();
  }
});

test('Telegram adapter: bot identity, text and photo delivery with chat target', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/getMe': () => ({body: {ok: true, result: {id: 123456789, username: 'socialhub_bot'}}}),
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({body: {ok: true, result: {message_id: 11, chat: {id: -1001, username: 'channel'}}}}),
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendPhoto': () => ({body: {ok: true, result: {message_id: 12, chat: {id: -1001}}}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('Telegram');
    const token = {access: '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'};
    assert.deepEqual(await adapter.identity(token, ctx), {id: '123456789', label: '@socialhub_bot'});
    const sent = await adapter.publish(token, input({target: {chatId: '-1001'}}), ctx);
    assert.equal(sent.providerPostId, '11');
    assert.equal(sent.url, 'https://t.me/channel/11');
    assert.deepEqual(mock.find('POST', '/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage')!.json, {chat_id: '-1001', text: 'Hello from SocialHub'});
    const photo = await adapter.publish(token, input({target: {chatId: '-1001'}, media: {id: 'm', mime: 'image/png', bytes: PNG}}), ctx);
    assert.equal(photo.providerPostId, '12');
    assert.equal(adapter.validateTarget?.({}), 'Telegram needs a numeric chat id or @channel');
  } finally {
    await mock.close();
  }
});

test('TikTok adapter: init then chunked upload with publish id', async () => {
  const mock = await mockProvider({
    'GET /v2/user/info/': () => ({body: {data: {user: {open_id: 'tt-1', display_name: 'Febin'}}}}),
    'POST /v2/post/publish/video/init/': () => ({body: {data: {publish_id: 'pub-1', upload_url: 'UPLOAD'}}}),
    'PUT /upload': () => ({status: 201, body: {}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const adapter = adapterFor('TikTok');
    assert.deepEqual(await adapter.identity({access: 'tt'}, ctx), {id: 'tt-1', label: 'Febin'});
    const realFetch = ctx.fetch;
    ctx.fetch = (async (url: any, init: any) => {
      const res = await realFetch(url, init);
      if (String(url).includes('/video/init/')) {
        const body = await res.json();
        body.data.upload_url = mock.url + '/upload';
        return new Response(JSON.stringify(body), {status: res.status, headers: {'content-type': 'application/json'}});
      }
      return res;
    }) as typeof fetch;
    const result = await adapter.publish({access: 'tt'}, input({media: {id: 'v', mime: 'video/mp4', bytes: MP4}, target: {privacy: 'PUBLIC_TO_EVERYONE'}}), ctx);
    assert.equal(result.providerPostId, 'pub-1');
    const init = mock.find('POST', '/v2/post/publish/video/init/')!;
    assert.equal(init.json.post_info.privacy_level, 'PUBLIC_TO_EVERYONE');
    assert.equal(init.json.source_info.total_chunk_count, 1);
    assert.equal(init.json.source_info.video_size, MP4.length);
    const put = mock.find('PUT', '/upload')!;
    assert.equal(put.headers['content-range'], `bytes 0-${MP4.length - 1}/${MP4.length}`);
  } finally {
    await mock.close();
  }
});

test('Pinterest, Reddit, Discord and WhatsApp adapters publish with their required targets', async () => {
  const mock = await mockProvider({
    'GET /v5/user_account': () => ({body: {username: 'febin', id: 'u1'}}),
    'POST /v5/pins': () => ({body: {id: 'pin-1'}}),
    'GET /api/v1/me': () => ({body: {id: 'rd-1', name: 'febin'}}),
    'POST /api/submit': () => ({body: {json: {data: {id: 't3_abc', url: 'https://reddit.com/r/test/abc'}}}}),
    'GET /api/v10/users/@me': () => ({body: {id: 'dc-1', username: 'socialhub'}}),
    'POST /api/v10/channels/555/messages': () => ({body: {id: 'msg-1'}}),
    'GET /v23.0/1234567890': () => ({body: {verified_name: 'SocialHub', display_phone_number: '+91 99999 00000'}}),
    'POST /v23.0/1234567890/messages': () => ({body: {messages: [{id: 'wamid.1'}]}}),
  });
  try {
    const ctx = ctxFor(mock.url);

    const pin = adapterFor('Pinterest');
    assert.equal((await pin.identity({access: 'p'}, ctx)).label, '@febin');
    const pinned = await pin.publish({access: 'p'}, input({target: {boardId: 'b1'}, media: {id: 'm', mime: 'image/png', bytes: PNG, publicUrl: 'https://cdn.example.com/a.png'}}), ctx);
    assert.equal(pinned.providerPostId, 'pin-1');
    assert.equal(mock.find('POST', '/v5/pins')!.json.media_source.source_type, 'image_url');

    const reddit = adapterFor('Reddit');
    assert.equal((await reddit.identity({access: 'r'}, ctx)).label, 'u/febin');
    const submitted = await reddit.publish({access: 'r'}, input({target: {subreddit: 'test'}, title: 'A post'}), ctx);
    assert.equal(submitted.providerPostId, 't3_abc');
    const submitBody = new URLSearchParams(mock.find('POST', '/api/submit')!.body);
    assert.equal(submitBody.get('sr'), 'test');
    assert.equal(submitBody.get('kind'), 'self');

    const discord = adapterFor('Discord');
    assert.equal((await discord.identity({access: 'd'}, ctx)).label, 'socialhub');
    const message = await discord.publish({access: 'd'}, input({target: {channelId: '555'}}), ctx);
    assert.equal(message.providerPostId, 'msg-1');
    assert.equal(mock.find('POST', '/api/v10/channels/555/messages')!.headers.authorization, 'Bot d');

    const whatsapp = adapterFor('WhatsApp');
    assert.equal((await whatsapp.identity({access: 'w'}, ctx)).label, 'SocialHub');
    const sent = await whatsapp.publish({access: 'w'}, input({target: {recipient: '919999900000'}}), ctx);
    assert.equal(sent.providerPostId, 'wamid.1');
    assert.deepEqual(mock.find('POST', '/v23.0/1234567890/messages')!.json, {
      messaging_product: 'whatsapp',
      to: '919999900000',
      type: 'text',
      text: {body: 'Hello from SocialHub'},
    });
  } finally {
    await mock.close();
  }
});

test('provider errors are classified: 429 rate limited with Retry-After, 401 unauthorized', async () => {
  const mock = await mockProvider({
    'GET /2/users/me': () => ({status: 429, headers: {'retry-after': '42'}, body: {detail: 'Too Many Requests'}}),
    'POST /2/tweets': () => ({status: 401, body: {detail: 'Unauthorized'}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    await assert.rejects(
      () => adapterFor('Twitter').identity({access: 't'}, ctx),
      (err: ProviderError) => err.code === 'rate_limited' && err.retryable === true && err.retryAfterMs === 42000,
    );
    await assert.rejects(
      () => adapterFor('Twitter').publish({access: 't'}, input(), ctx),
      (err: ProviderError) => err.code === 'unauthorized' && err.retryable === false,
    );
  } finally {
    await mock.close();
  }
});

test('token refresh uses the documented endpoint and preserves the refresh token', async () => {
  const mock = await mockProvider({
    'POST /2/oauth2/token': () => ({body: {access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 7200}}),
  });
  try {
    const ctx = ctxFor(mock.url);
    const fresh = await adapterFor('Twitter').refresh!({access: 'old', refresh: 'r1'}, ctx);
    assert.equal(fresh.access, 'new-access');
    assert.equal(fresh.refresh, 'new-refresh');
    const call = mock.find('POST', '/2/oauth2/token')!;
    assert.match(String(call.headers.authorization), /^Basic /);
    assert.equal(new URLSearchParams(call.body).get('grant_type'), 'refresh_token');
  } finally {
    await mock.close();
  }
});
