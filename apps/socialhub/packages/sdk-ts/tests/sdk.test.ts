import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {createHmac} from 'node:crypto';
import {SocialHub, RateLimitError, ValidationError, verifyWebhook, parseWebhookEvent, createReplayGuard} from '../src/index.ts';

interface Call {
  method: string;
  path: string;
  body: any;
  headers: Record<string, string | string[] | undefined>;
}

/** A tiny stand-in for the SocialHub API, so the SDK is tested over real HTTP. */
async function stubApi() {
  const calls: Call[] = [];
  let rateLimitOnce = 0;
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url ?? '/', 'http://localhost');
    const call: Call = {
      method: req.method ?? 'GET',
      path: url.pathname,
      body: body ? JSON.parse(body) : null,
      headers: req.headers,
    };
    calls.push(call);
    const json = (status: number, payload: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(status, {'content-type': 'application/json', ...headers});
      res.end(JSON.stringify(payload));
    };
    const post = {id: 'p1', status: 'draft', caption: 'Hi', targets: [], created_at: 1, updated_at: 1};

    if (call.path === '/api/v1/me') return json(200, {id: 'u1', email: 'a@b.c', name: 'Owner', auth: {via: 'key', scopes: ['posts:read']}});
    if (call.path === '/api/v1/posts' && call.method === 'POST') return json(201, post);
    if (call.path === '/api/v1/posts' && call.method === 'GET') return json(200, {posts: [post], next_cursor: null});
    if (call.path === '/api/v1/posts/p1/publish') {
      if (rateLimitOnce < 1) {
        rateLimitOnce += 1;
        return json(429, {error: {code: 'rate_limited', message: 'slow down'}}, {'retry-after': '0'});
      }
      return json(200, {...post, status: 'published'});
    }
    if (call.path === '/api/v1/posts/bad') return json(422, {error: {code: 'unpublishable', message: 'X needs text', details: [{platform: 'Twitter'}]}});
    if (call.path === '/api/v1/webhooks' && call.method === 'POST') return json(201, {id: 'w1', url: call.body.url, events: call.body.events, secret: 'whsec_x', note: 'once'});
    if (call.path === '/api/v1/analytics/overview') return json(200, {posts: {published: 1}, deliveries: {byPlatform: {}, attempts: 1, succeeded: 1, successRate: 1, latencyMs: {p50: 10, p95: 10, samples: 1}}, scheduled: 0, next_delivery_at: null});
    return json(404, {error: {code: 'not_found', message: 'no route ' + call.path}});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    calls,
    close: () => new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
  };
}

test('client sends bearer auth, JSON bodies and an idempotency key', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'shk_test_key'});
    const post = await hub.posts.create({caption: 'Hi', platforms: ['Twitter']}, {idempotencyKey: 'fixed-key'});
    assert.equal(post.id, 'p1');
    const call = api.calls.find((c) => c.path === '/api/v1/posts')!;
    assert.equal(call.headers.authorization, 'Bearer shk_test_key');
    assert.equal(call.headers['idempotency-key'], 'fixed-key');
    assert.deepEqual(call.body, {caption: 'Hi', platforms: ['Twitter']});
    assert.match(String(call.headers['user-agent']), /socialhub-sdk-ts/);

    const me = await hub.me();
    assert.equal(me.name, 'Owner');
  } finally {
    await api.close();
  }
});

test('retryable status codes are retried with backoff, then succeed', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'k', backoffMs: 5});
    const published = await hub.posts.publish('p1');
    assert.equal(published.status, 'published');
    assert.equal(api.calls.filter((c) => c.path.endsWith('/publish')).length, 2);
  } finally {
    await api.close();
  }
});

test('API errors become typed exceptions carrying code, status and details', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'k', maxAttempts: 1});
    await assert.rejects(
      () => hub.posts.get('bad'),
      (err: any) => {
        assert.ok(err instanceof ValidationError);
        assert.equal(err.status, 422);
        assert.equal(err.code, 'unpublishable');
        assert.deepEqual(err.details, [{platform: 'Twitter'}]);
        assert.equal(err.retryable, false);
        return true;
      },
    );
  } finally {
    await api.close();
  }
});

test('rate limit errors expose retryability', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'k', maxAttempts: 1});
    await assert.rejects(
      () => hub.posts.publish('p1'),
      (err: any) => err instanceof RateLimitError && err.retryable === true,
    );
  } finally {
    await api.close();
  }
});

test('list() normalises cursor pagination', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'k'});
    const page = await hub.posts.list({status: ['draft', 'queued'], limit: 10});
    assert.equal(page.items.length, 1);
    assert.equal(page.nextCursor, null);
    const call = api.calls.find((c) => c.method === 'GET' && c.path === '/api/v1/posts')!;
    assert.match(String(call.headers.host), /127\.0\.0\.1/);
  } finally {
    await api.close();
  }
});

test('media upload converts bytes to base64', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl + '/api/v1', apiKey: 'k'});
    await hub.media.upload(new Uint8Array([1, 2, 3, 4]), 'image/png').catch(() => undefined);
    const call = api.calls.find((c) => c.path === '/api/v1/media')!;
    assert.equal(call.body.data, Buffer.from([1, 2, 3, 4]).toString('base64'));
    assert.equal(call.body.mime, 'image/png');
  } finally {
    await api.close();
  }
});

test('webhook secrets are created and signatures verify with WebCrypto', async () => {
  const api = await stubApi();
  try {
    const hub = new SocialHub({baseUrl: api.baseUrl, apiKey: 'k'});
    const hook = await hub.webhooks.create({url: 'https://example.com/hook', events: ['publish.*']});
    assert.equal(hook.secret, 'whsec_x');

    const secret = 'whsec_local';
    const body = JSON.stringify({id: 'evt_1', type: 'publish.succeeded', created_at: Math.floor(Date.now() / 1000), data: {platform: 'Telegram'}});
    const t = Math.floor(Date.now() / 1000);
    const signature = `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
    assert.equal(await verifyWebhook({payload: body, signature, secret}), true);
    assert.equal(await verifyWebhook({payload: body, signature, secret: 'wrong'}), false);
    assert.equal(await verifyWebhook({payload: body + 'x', signature, secret}), false);
    assert.equal(await verifyWebhook({payload: body, signature, secret, now: Date.now() + 3_600_000}), false);
    assert.equal(await verifyWebhook({payload: body, signature: null, secret}), false);
    assert.equal(parseWebhookEvent(body).type, 'publish.succeeded');
  } finally {
    await api.close();
  }
});

test('replay guard accepts a delivery once and forgets it after the window', () => {
  let now = 1_000_000;
  const guard = createReplayGuard({toleranceSeconds: 300, maxEntries: 3, now: () => now});
  assert.equal(guard.check({deliveryId: 'd1', timestamp: 1000}), true);
  assert.equal(guard.check({deliveryId: 'd1', timestamp: 1000}), false, 'a replayed id is rejected');
  assert.equal(guard.check({deliveryId: '', timestamp: 1000}), false, 'a missing id is rejected');
  assert.equal(guard.check({deliveryId: 'd2', timestamp: 1000}), true);
  // the map is bounded: the oldest id is evicted rather than growing forever
  guard.check({deliveryId: 'd3', timestamp: 1000});
  guard.check({deliveryId: 'd4', timestamp: 1000});
  assert.ok(guard.size <= 3);
  // after the window the same id is accepted again (pruned)
  now += 400_000;
  assert.equal(guard.check({deliveryId: 'd4', timestamp: 1400}), true);
});
