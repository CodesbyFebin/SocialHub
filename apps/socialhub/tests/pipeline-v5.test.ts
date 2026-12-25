import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mockProvider, mockReceiver} from './helpers/mock.ts';
import {createApp} from '../server/app.ts';
import {openDb} from '../server/db.ts';
import {vault} from '../server/security.ts';
import {EventBus} from '../server/events.ts';
import {ConnectionService} from '../server/connections.ts';
import {PublishQueue} from '../server/queue.ts';
import {MediaService} from '../server/media.ts';
import {WebhookService, verifyWebhookSignature, signWebhook, isPrivateAddress} from '../server/webhooks.ts';
import {providerContext} from '../server/providers/index.ts';
import {ApiKeyService} from '../server/apikeys.ts';

const TELEGRAM_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';
const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(48, 5)]);

function seedUser(db: any) {
  const id = randomUUID();
  db.prepare('INSERT INTO users(id,email,name,password_hash,google_sub,created_at) VALUES(?,?,?,?,?,?)').run(id, `u${Math.random().toString(36).slice(2)}@test.dev`, 'Owner', null, null, Date.now());
  db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(id, 0, '{}', Date.now());
  return id;
}

function harness(over: {fetch?: typeof fetch; rate?: Record<string, number>; backoffBaseMs?: number} = {}) {
  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 1);
  const ctx = providerContext({env: {NODE_ENV: 'test'}, fetch: over.fetch});
  const events = new EventBus(db);
  const connections = new ConnectionService(db, vault(key), ctx);
  const media = new MediaService(db, key, 'http://localhost:3000');
  const userId = seedUser(db);
  connections.save(userId, 'Telegram', {id: '123456789', label: '@socialhub_bot'}, {access: TELEGRAM_TOKEN});
  const queue = new PublishQueue({
    db,
    connections,
    events,
    ctx,
    loadMedia: (u, id) => media.load(u, id),
    publicMediaUrl: (u, id) => media.publicUrl(u, id),
    backoffBaseMs: over.backoffBaseMs ?? 1,
    ratePerMinute: (over.rate ?? {}) as any,
  });
  const createPost = (over2: {caption?: string; platforms?: string[]; mediaId?: string | null} = {}) => {
    const id = randomUUID();
    const at = Date.now();
    db.prepare('INSERT INTO posts(id,user_id,caption,status,media_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(
      id,
      userId,
      over2.caption ?? 'Queue test post',
      'draft',
      over2.mediaId ?? null,
      at,
      at,
    );
    return id;
  };
  return {db, queue, connections, media, userId, createPost, events};
}

test('queue publishes once, stores the receipt and marks the post published', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({body: {ok: true, result: {message_id: 501, chat: {id: -1001}}}}),
  });
  try {
    const h = harness({fetch: (url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', mock.url), init)});
    const postId = h.createPost();
    h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}});
    const result = await h.queue.tick();
    assert.equal(result.claimed, 1);
    assert.equal(result.outcomes[0].status, 'published');
    assert.equal(result.outcomes[0].providerPostId, '501');

    const target = h.db.prepare('SELECT * FROM post_targets WHERE post_id=?').get(postId) as any;
    assert.equal(target.status, 'published');
    assert.equal(target.provider_post_id, '501');
    assert.equal(target.attempts, 1);
    assert.equal(JSON.parse(target.receipt_json).chatId, '-1001');
    assert.equal((h.db.prepare('SELECT status FROM posts WHERE id=?').get(postId) as any).status, 'published');
    const attempts = h.db.prepare('SELECT * FROM publish_attempts WHERE target_id=?').all(target.id) as any[];
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].outcome, 'published');

    // a second pass must not publish again
    const again = await h.queue.tick();
    assert.equal(again.claimed, 0);
    assert.equal(mock.calls('POST', '/bot').length, 1);
  } finally {
    await mock.close();
  }
});

test('rate-limited delivery retries with backoff and succeeds on the next pass', async () => {
  let calls = 0;
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => {
      calls += 1;
      return calls === 1 ? {status: 429, headers: {'retry-after': '1'}, body: {ok: false, description: 'Too Many Requests'}} : {body: {ok: true, result: {message_id: 600, chat: {id: -1}}}};
    },
  });
  try {
    const h = harness({fetch: (url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', mock.url), init)});
    const postId = h.createPost();
    h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}});
    const first = await h.queue.tick();
    assert.equal(first.outcomes[0].status, 'queued');
    const row = h.db.prepare('SELECT * FROM post_targets WHERE post_id=?').get(postId) as any;
    assert.equal(row.status, 'queued');
    assert.equal(row.attempts, 1);
    assert.equal(row.last_error_code, 'rate_limited');
    assert.ok(row.next_attempt_at > Date.now(), 'must wait for Retry-After before retrying');

    // move the clock forward by making it due now
    h.db.prepare('UPDATE post_targets SET next_attempt_at=? WHERE post_id=?').run(Date.now() - 1, postId);
    const second = await h.queue.tick();
    assert.equal(second.outcomes[0].status, 'published');
    assert.equal((h.db.prepare('SELECT attempts FROM post_targets WHERE post_id=?').get(postId) as any).attempts, 2);
  } finally {
    await mock.close();
  }
});

test('a timed-out publish becomes unknown and is never retried automatically', async () => {
  const timeoutFetch = (async () => {
    const error = new Error('The operation was aborted due to timeout');
    error.name = 'TimeoutError';
    throw error;
  }) as unknown as typeof fetch;
  const h = harness({fetch: timeoutFetch});
  const postId = h.createPost();
  h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}});
  const result = await h.queue.tick();
  assert.equal(result.outcomes[0].status, 'unknown');
  const row = h.db.prepare('SELECT * FROM post_targets WHERE post_id=?').get(postId) as any;
  assert.equal(row.status, 'unknown');
  assert.equal(row.last_error_code, 'ambiguous');
  const next = await h.queue.tick();
  assert.equal(next.claimed, 0, 'unknown deliveries must not be picked up again');
  assert.throws(() => h.queue.retry(row.id), /unconfirmed/);
  const forced = h.queue.retry(row.id, {force: true});
  assert.equal(forced.status, 'queued');
});

test('non-retryable provider rejection fails the delivery and leaves an audit trail', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({status: 400, body: {ok: false, description: 'chat not found'}}),
  });
  try {
    const h = harness({fetch: (url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', mock.url), init)});
    const postId = h.createPost();
    h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-404'}}});
    const result = await h.queue.tick();
    assert.equal(result.outcomes[0].status, 'failed');
    const row = h.db.prepare('SELECT * FROM post_targets WHERE post_id=?').get(postId) as any;
    assert.equal(row.status, 'failed');
    assert.match(row.last_error, /chat not found/);
    assert.equal((h.db.prepare('SELECT status FROM posts WHERE id=?').get(postId) as any).status, 'failed');
  } finally {
    await mock.close();
  }
});

test('stale worker leases become unknown instead of being re-published', () => {
  const h = harness();
  const postId = h.createPost();
  h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  h.db.prepare("UPDATE post_targets SET status='publishing',lease_until=?,attempts=1 WHERE post_id=?").run(Date.now() - 1000, postId);
  const recovered = h.queue.recoverStaleLeases();
  assert.equal(recovered, 1);
  const row = h.db.prepare('SELECT * FROM post_targets WHERE post_id=?').get(postId) as any;
  assert.equal(row.status, 'unknown');
  assert.equal(row.last_error_code, 'lease_expired');
});

test('the platform rate limiter defers work instead of hammering a provider', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({body: {ok: true, result: {message_id: 700, chat: {id: -1}}}}),
  });
  try {
    const h = harness({fetch: (url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', mock.url), init), rate: {Telegram: 1}});
    for (const chatId of ['-1', '-2']) {
      const postId = h.createPost({caption: 'chat ' + chatId});
      h.queue.planTargets({userId: h.userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId}}});
    }
    const first = await h.queue.tick();
    assert.equal(first.claimed, 1, 'one request per minute per platform');
    assert.equal(mock.calls('POST', '/bot').length, 1);
  } finally {
    await mock.close();
  }
});

test('webhook signatures are verifiable, tamper-evident and time bounded', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({id: 'evt_1', type: 'publish.succeeded'});
  const header = signWebhook(secret, Math.floor(Date.now() / 1000), body);
  assert.equal(verifyWebhookSignature({secret, header, body}), true);
  assert.equal(verifyWebhookSignature({secret, header, body: body + ' '}), false);
  assert.equal(verifyWebhookSignature({secret: 'other', header, body}), false);
  const old = signWebhook(secret, Math.floor(Date.now() / 1000) - 3600, body);
  assert.equal(verifyWebhookSignature({secret, header: old, body}), false);
  assert.equal(verifyWebhookSignature({secret, header: null, body}), false);
});

test('webhook endpoints refuse private addresses in production and retry transient failures', async () => {
  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 2);
  const events = new EventBus(db);
  const userId = seedUser(db);
  // a separate bus so the production guard cannot enqueue deliveries on the dev service
  const strict = new WebhookService({db, vault: vault(key), events: new EventBus(openDb(':memory:')), env: {NODE_ENV: 'production'}});
  assert.throws(() => strict.register({userId, url: 'https://169.254.169.254/latest/meta-data', events: ['*']}), /private addresses/);
  assert.throws(() => strict.register({userId, url: 'http://example.com/hook', events: ['*']}), /https/);
  assert.equal(isPrivateAddress('10.0.0.5'), true);
  assert.equal(isPrivateAddress('192.168.1.10'), true);
  assert.equal(isPrivateAddress('8.8.8.8'), false);

  let attempts = 0;
  const receiver = await mockReceiver(() => {
    attempts += 1;
    return attempts === 1 ? {status: 500} : {status: 200};
  });
  try {
  const dev = new WebhookService({db, vault: vault(key), events, env: {NODE_ENV: 'test'}, backoffBaseMs: 1});
  const created = dev.register({userId, url: receiver.url, events: ['publish.succeeded']});
  events.emit('publish.succeeded', userId, {platform: 'Telegram', message: 'ok'});
  events.emit('post.created', userId, {message: 'not subscribed'});
  const first = await dev.deliverPending();
  assert.equal(first.attempted, 1, 'only subscribed events are delivered');
  assert.equal(first.failed, 1);
  assert.equal(receiver.received.length, 1);
  assert.equal(verifyWebhookSignature({secret: created.secret, header: String(receiver.received[0].headers['x-socialhub-signature']), body: receiver.received[0].body}), true);
  assert.equal(receiver.received[0].headers['x-socialhub-event'], 'publish.succeeded');

  db.prepare('UPDATE webhook_deliveries SET next_attempt_at=?').run(Date.now() - 1);
  const second = await dev.deliverPending();
  assert.equal(second.delivered, 1);
  const delivery = db.prepare('SELECT * FROM webhook_deliveries').get() as any;
  assert.equal(delivery.status, 'delivered');
  assert.equal(delivery.attempts, 2);
  } finally {
    await receiver.close();
  }
});

test('API keys are scoped, hashed at rest and revocable', () => {
  const db = openDb(':memory:');
  const userId = seedUser(db);
  const keys = new ApiKeyService(db);
  const created = keys.create(userId, {name: 'CI', scopes: ['posts:read']});
  assert.match(created.key, /^shk_[0-9a-f]{8}_[A-Za-z0-9_-]{40,}$/);
  const stored = db.prepare('SELECT * FROM api_keys').get() as any;
  assert.notEqual(stored.hash, created.key);
  assert.equal(stored.hash.length, 64);
  const auth = keys.authenticate(created.key)!;
  assert.deepEqual(auth.scopes, ['posts:read']);
  assert.equal(keys.authenticate('shk_bogus_bogus'), null);
  keys.revoke(userId, created.record.id);
  assert.equal(keys.authenticate(created.key), null);
});

test('end to end: connect Telegram, create a post, publish it, and see it in analytics', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/getMe': () => ({body: {ok: true, result: {id: 123456789, username: 'socialhub_bot'}}}),
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({body: {ok: true, result: {message_id: 900, chat: {id: -1001, username: 'channel'}}}}),
  });
  const origin = 'http://localhost:3000';
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, REGISTRATION_OPEN: 'true', NODE_ENV: 'test'},
    serveStatic: false,
    worker: false,
    providerEndpoints: {'https://api.telegram.org': mock.url},
  });
  const headers = {origin, 'x-socialhub-request': '1'};
  try {
    const registered = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'e2e@example.test', name: 'Owner', password: 'very-long-test-password'}});
    assert.equal(registered.statusCode, 201, registered.body);
    const cookie = String(registered.headers['set-cookie']).split(';')[0];
    const auth = {cookie, ...headers};

    // unconnected platform is rejected with a precise, per-platform reason
    const early = await app.inject({method: 'POST', url: '/api/v1/posts', headers: auth, payload: {caption: 'Hi', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}, publishNow: true}});
    assert.equal(early.statusCode, 422);
    assert.equal(early.json().error.details[0].field, 'connection');

    const connected = await app.inject({method: 'POST', url: '/api/v1/connections/Telegram/token', headers: auth, payload: {token: TELEGRAM_TOKEN}});
    assert.equal(connected.statusCode, 200, connected.body);
    assert.equal(connected.json().label, '@socialhub_bot');

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/posts',
      headers: {...auth, 'idempotency-key': 'post-1'},
      payload: {caption: 'Hello from the API', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}},
    });
    assert.equal(created.statusCode, 201, created.body);
    const post = created.json();
    assert.equal(post.status, 'draft');
    assert.equal(post.targets.length, 1);
    assert.equal(post.targets[0].status, 'pending');

    const replay = await app.inject({method: 'POST', url: '/api/v1/posts', headers: {...auth, 'idempotency-key': 'post-1'}, payload: {caption: 'Hello from the API', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}}});
    assert.equal(replay.statusCode, 201);
    assert.equal(replay.json().id, post.id, 'same key returns the same post');

    const published = await app.inject({method: 'POST', url: `/api/v1/posts/${post.id}/publish`, headers: auth, payload: {}});
    assert.equal(published.statusCode, 200, published.body);
    const after = published.json();
    assert.equal(after.status, 'published');
    assert.equal(after.targets[0].status, 'published');
    assert.equal(after.targets[0].provider_post_id, '900');
    assert.equal(after.targets[0].url, 'https://t.me/channel/900');

    const analytics = await app.inject({method: 'GET', url: '/api/v1/analytics/overview', headers: auth});
    assert.equal(analytics.statusCode, 200);
    assert.equal(analytics.json().posts.published, 1);
    assert.equal(analytics.json().deliveries.succeeded, 1);

    const jobs = await app.inject({method: 'GET', url: '/api/v1/jobs?status=published', headers: auth});
    assert.equal(jobs.json().jobs.length, 1);

    // API key with only posts:read cannot publish
    const keyRes = await app.inject({method: 'POST', url: '/api/v1/keys', headers: auth, payload: {name: 'reader', scopes: ['posts:read']}});
    assert.equal(keyRes.statusCode, 201, keyRes.body);
    const apiKey = keyRes.json().key;
    assert.match(apiKey, /^shk_/);
    const withKey = await app.inject({method: 'GET', url: '/api/v1/posts', headers: {authorization: 'Bearer ' + apiKey}});
    assert.equal(withKey.statusCode, 200, withKey.body);
    assert.equal(withKey.json().posts.length, 1);
    const denied = await app.inject({method: 'POST', url: `/api/v1/posts/${post.id}/publish`, headers: {authorization: 'Bearer ' + apiKey}});
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.json().error.code, 'insufficient_scope');

    const spec = await app.inject({method: 'GET', url: '/api/v1/openapi.json'});
    assert.equal(spec.statusCode, 200);
    assert.equal(spec.json().openapi, '3.1.0');
    assert.ok(spec.json().paths['/posts/{id}/publish']);
  } finally {
    await app.close();
    await mock.close();
  }
});

test('end to end: a publish fires a signed webhook that the receiver can verify', async () => {
  const mock = await mockProvider({
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/getMe': () => ({body: {ok: true, result: {id: 123456789, username: 'socialhub_bot'}}}),
    'POST /bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage': () => ({body: {ok: true, result: {message_id: 901, chat: {id: -1001}}}}),
  });
  const receiver = await mockReceiver();
  const origin = 'http://localhost:3000';
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, REGISTRATION_OPEN: 'true', NODE_ENV: 'test'},
    serveStatic: false,
    worker: false,
    providerEndpoints: {'https://api.telegram.org': mock.url},
  });
  const headers = {origin, 'x-socialhub-request': '1'};
  try {
    const registered = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'hooks@example.test', name: 'Owner', password: 'very-long-test-password'}});
    const cookie = String(registered.headers['set-cookie']).split(';')[0];
    const auth = {cookie, ...headers};

    const hook = await app.inject({method: 'POST', url: '/api/v1/webhooks', headers: auth, payload: {url: receiver.url, events: ['publish.*', 'post.*']}});
    assert.equal(hook.statusCode, 201, hook.body);
    const secret = hook.json().secret;
    assert.match(secret, /^whsec_/);

    await app.inject({method: 'POST', url: '/api/v1/connections/Telegram/token', headers: auth, payload: {token: TELEGRAM_TOKEN}});
    const created = await app.inject({method: 'POST', url: '/api/v1/posts', headers: auth, payload: {caption: 'Webhook post', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1001'}}}});
    await app.inject({method: 'POST', url: `/api/v1/posts/${created.json().id}/publish`, headers: auth, payload: {}});

    const events = receiver.received.map((r) => r.headers['x-socialhub-event']);
    assert.ok(events.includes('publish.succeeded'), 'publish.succeeded should be delivered: ' + events.join(','));
    for (const request of receiver.received) {
      assert.equal(
        verifyWebhookSignature({secret, header: String(request.headers['x-socialhub-signature']), body: request.body}),
        true,
        'signature must verify for ' + request.headers['x-socialhub-event'],
      );
    }

    const test = await app.inject({method: 'POST', url: `/api/v1/webhooks/${hook.json().id}/test`, headers: auth, payload: {}});
    assert.equal(test.statusCode, 200, test.body);
    assert.ok(receiver.received.some((r) => r.headers['x-socialhub-event'] === 'webhook.test'));
  } finally {
    await app.close();
    await receiver.close();
    await mock.close();
  }
});
