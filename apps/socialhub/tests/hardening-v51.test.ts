import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openDb} from '../server/db.ts';
import {vault} from '../server/security.ts';
import {EventBus} from '../server/events.ts';
import {ConnectionService} from '../server/connections.ts';
import {PublishQueue} from '../server/queue.ts';
import {MediaService} from '../server/media.ts';
import {WebhookService, isPrivateIp, resolvePublicHost} from '../server/webhooks.ts';
import {providerContext} from '../server/providers/index.ts';
import {createApp} from '../server/app.ts';
import {mockProvider} from './helpers/mock.ts';

const TELEGRAM_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';
const SEND = '/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage';

function seed(db: any) {
  const userId = randomUUID();
  db.prepare('INSERT INTO users(id,email,name,password_hash,google_sub,created_at) VALUES(?,?,?,?,?,?)').run(userId, `u${randomUUID()}@t.dev`, 'Owner', null, null, Date.now());
  db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(userId, 0, '{}', Date.now());
  return userId;
}

test('two workers on the same database publish a due target exactly once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'socialhub-queue-'));
  const routes: Record<string, () => {body: unknown}> = {};
  routes['POST ' + SEND] = () => ({body: {ok: true, result: {message_id: 800, chat: {id: -1}}}});
  const mock = await mockProvider(routes);
  const file = join(dir, 'queue.sqlite');
  try {
    const dbA = openDb(file);
    const dbB = openDb(file);
    const key = Buffer.alloc(32, 3);
    const ctx = providerContext({env: {NODE_ENV: 'test'}, fetch: ((url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', mock.url), init)) as typeof fetch});
    const userId = seed(dbA);
    const connections = new ConnectionService(dbA, vault(key), ctx);
    connections.save(userId, 'Telegram', {id: '123456789', label: '@socialhub_bot'}, {access: TELEGRAM_TOKEN});

    const postId = randomUUID();
    dbA.prepare('INSERT INTO posts(id,user_id,caption,status,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(postId, userId, 'Race test', 'draft', Date.now(), Date.now());

    const makeQueue = (db: any) => new PublishQueue({
      db,
      connections: new ConnectionService(db, vault(key), ctx),
      events: new EventBus(db),
      ctx,
      loadMedia: () => undefined,
      publicMediaUrl: () => '',
    });
    const a = makeQueue(dbA);
    const b = makeQueue(dbB);
    a.planTargets({userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});

    const [ra, rb] = await Promise.all([a.tick(), b.tick()]);
    assert.equal(ra.claimed + rb.claimed, 1, 'exactly one worker may claim the target');
    assert.equal(mock.calls('POST', '/bot').length, 1, 'the provider must receive exactly one send');

    const row = dbA.prepare('SELECT status,attempts,provider_post_id FROM post_targets WHERE post_id=?').get(postId) as any;
    assert.equal(row.status, 'published');
    assert.equal(row.attempts, 1);
    assert.equal(row.provider_post_id, '800');

    // a later pass from either worker finds nothing left to do
    assert.equal((await a.tick()).claimed + (await b.tick()).claimed, 0);
    dbA.close();
    dbB.close();
  } finally {
    await mock.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('idempotency responses are pruned after 24h so the table cannot grow forever', () => {
  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 4);
  const ctx = providerContext({env: {}});
  const userId = seed(db);
  const queue = new PublishQueue({db, connections: new ConnectionService(db, vault(key), ctx), events: new EventBus(db), ctx, loadMedia: () => undefined, publicMediaUrl: () => ''});
  const insert = db.prepare('INSERT INTO idempotency_keys(user_id,key,route,request_hash,status,response,created_at) VALUES(?,?,?,?,?,?,?)');
  insert.run(userId, 'old', 'POST /posts', 'h', 201, '{}', Date.now() - 25 * 3600_000);
  insert.run(userId, 'fresh', 'POST /posts', 'h', 201, '{}', Date.now() - 60_000);

  const removed = queue.pruneIdempotencyKeys();
  assert.equal(removed, 1);
  const left = db.prepare('SELECT key FROM idempotency_keys').all() as Array<{key: string}>;
  assert.deepEqual(left.map((r) => r.key), ['fresh']);
});

test('external tick requires the configured token (constant-time compare) and refuses wrong or missing values', async () => {
  const origin = 'http://localhost:3000';
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', SOCIALHUB_TICK_TOKEN: 'tick-secret-value'},
    serveStatic: false,
    worker: false,
  });
  try {
    const post = (headers: Record<string, string>) => app.inject({method: 'POST', url: '/api/v1/internal/tick', headers});
    assert.equal((await post({})).statusCode, 403, 'missing token');
    assert.equal((await post({'x-socialhub-tick': 'tick-secret-valuX'})).statusCode, 403, 'wrong token of the same length');
    assert.equal((await post({'x-socialhub-tick': 'short'})).statusCode, 403, 'wrong length');
    assert.equal((await post({'x-socialhub-tick': 'tick-secret-value'})).statusCode, 200, 'correct token runs one pass');
  } finally {
    await app.close();
  }
});

test('webhook URL rules apply to updates too, not only creation', () => {
  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 5);
  const events = new EventBus(db);
  const userId = seed(db);
  const service = new WebhookService({db, vault: vault(key), events, env: {NODE_ENV: 'production'}});
  const {endpoint} = service.register({userId, url: 'https://hooks.example.com/socialhub', events: ['*']});

  assert.throws(() => service.update(userId, endpoint.id, {url: 'http://hooks.example.com/socialhub'}), /https/);
  assert.throws(() => service.update(userId, endpoint.id, {url: 'https://169.254.169.254/latest/meta-data'}), /private addresses/);
  assert.throws(() => service.update(userId, endpoint.id, {url: 'https://10.0.0.5/hook'}), /private addresses/);
  const ok = service.update(userId, endpoint.id, {url: 'https://hooks.example.com/v2'});
  assert.equal(ok.url, 'https://hooks.example.com/v2');
});

test('queue fencing: a worker that lost its lease cannot overwrite the worker that took over', async () => {
  let sent = 0;
  const routes: Record<string, () => {body: unknown}> = {};
  routes['POST ' + SEND] = () => ({body: {ok: true, result: {message_id: 900 + ++sent, chat: {id: -1}}}});
  const provider = await mockProvider(routes);

  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 6);
  const userId = seed(db);
  const ctxA = providerContext({env: {NODE_ENV: 'test'}, fetch: ((url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', provider.url), init)) as typeof fetch});

  let releaseA: () => void = () => {};
  const gate = new Promise<void>((resolve) => { releaseA = resolve; });
  const gatedFetch = (async (url: any, init: any) => {
    await gate; // worker A hangs mid-delivery until we let it finish
    return fetch(String(url).replace('https://api.telegram.org', provider.url), init);
  }) as typeof fetch;

  const connections = new ConnectionService(db, vault(key), ctxA);
  connections.save(userId, 'Telegram', {id: '123456789', label: '@socialhub_bot'}, {access: TELEGRAM_TOKEN});
  const postId = randomUUID();
  db.prepare('INSERT INTO posts(id,user_id,caption,status,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(postId, userId, 'Fencing test', 'draft', Date.now(), Date.now());

  const makeQueue = (ctx: typeof ctxA) => new PublishQueue({db, connections: new ConnectionService(db, vault(key), ctx), events: new EventBus(db), ctx, loadMedia: () => undefined, publicMediaUrl: () => ''});
  const workerA = makeQueue({...ctxA, fetch: gatedFetch});
  const workerB = makeQueue(ctxA);
  workerA.planTargets({userId, postId, platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  const targetId = (db.prepare('SELECT id FROM post_targets WHERE post_id=?').get(postId) as any).id;

  const tickA = workerA.tick(); // A claims the target, then blocks in the provider call
  for (let i = 0; i < 50; i++) {
    const row = db.prepare('SELECT status FROM post_targets WHERE id=?').get(targetId) as any;
    if (row.status === 'publishing') break;
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.equal((db.prepare('SELECT status FROM post_targets WHERE id=?').get(targetId) as any).status, 'publishing');

  // A's lease expires while it is stuck; B recovers it, the owner force-retries and B publishes.
  db.prepare('UPDATE post_targets SET lease_until=? WHERE id=?').run(Date.now() - 1, targetId);
  const recovered = await workerB.tick();
  assert.equal(recovered.claimed, 0, 'a recovered row is unknown, not re-queued automatically');
  workerB.retry(targetId, {force: true});
  const published = await workerB.tick();
  assert.equal(published.outcomes[0].status, 'published');
  const afterB = db.prepare('SELECT status,provider_post_id,lease_token FROM post_targets WHERE id=?').get(targetId) as any;
  assert.equal(afterB.status, 'published');
  assert.equal(afterB.provider_post_id, '901');
  assert.equal(afterB.lease_token, null, 'the lease token is cleared on success');

  // Now A finally gets its response: its write must be discarded, not applied.
  releaseA();
  const outcomeA = (await tickA).outcomes[0];
  assert.equal(outcomeA.stale, true, 'the stale worker is told its result was discarded');
  const finalRow = db.prepare('SELECT status,provider_post_id FROM post_targets WHERE id=?').get(targetId) as any;
  assert.equal(finalRow.status, 'published');
  assert.equal(finalRow.provider_post_id, '901', 'B\'s receipt is preserved, A\'s is not written');
  const stale = db.prepare("SELECT count(*) AS n FROM publish_attempts WHERE target_id=? AND outcome='stale'").get(targetId) as any;
  assert.equal(stale.n, 1, 'the discarded attempt is still recorded in the audit trail');
  await provider.close();
});

test('SSRF guard: every private, loopback, link-local and metadata range is refused', () => {
  for (const address of ['127.0.0.1', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.10', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'ff02::1', '::ffff:127.0.0.1']) {
    assert.equal(isPrivateIp(address), true, address + ' must be refused');
  }
  for (const address of ['8.8.8.8', '1.1.1.1', '203.0.114.1', '2606:4700:4700::1111']) {
    assert.equal(isPrivateIp(address), false, address + ' must be allowed');
  }
});

test('SSRF guard: a public hostname that resolves to a private address is refused before any request', async () => {
  const lookup = async () => [{address: '10.0.0.7', family: 4}];
  await assert.rejects(() => resolvePublicHost('hooks.example.com', lookup as any), /private address/);
  const mixed = async () => [{address: '93.184.216.34', family: 4}, {address: '127.0.0.1', family: 4}];
  await assert.rejects(() => resolvePublicHost('hooks.example.com', mixed as any), /private address/, 'one private answer is enough to refuse');
  const publicOnly = async () => [{address: '93.184.216.34', family: 4}];
  assert.deepEqual(await resolvePublicHost('hooks.example.com', publicOnly as any), {address: '93.184.216.34', family: 4});

  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 7);
  const events = new EventBus(db);
  const userId = seed(db);
  let fetched = 0;
  const service = new WebhookService({
    db, vault: vault(key), events, env: {NODE_ENV: 'production'},
    fetch: (async () => { fetched += 1; throw new Error('must not be called'); }) as unknown as typeof fetch,
    lookup: (async () => [{address: '10.0.0.7', family: 4}]) as any,
  });
  service.register({userId, url: 'https://hooks.example.com/socialhub', events: ['*']});
  events.emit('publish.succeeded', userId, {platform: 'Telegram', message: 'x'});
  const result = await service.deliverPending();
  assert.equal(result.attempted, 1);
  assert.equal(result.delivered, 0);
  assert.equal(fetched, 0, 'the request must never be made to a host resolving private');
  const delivery = db.prepare('SELECT status,last_error FROM webhook_deliveries').get() as any;
  assert.equal(delivery.status, 'dead');
  assert.match(delivery.last_error, /private address/);
});

test('the platform rate limit is persisted: two workers share one budget', async () => {
  const routes: Record<string, () => {body: unknown}> = {};
  let sent = 0;
  routes['POST ' + SEND] = () => ({body: {ok: true, result: {message_id: 700 + ++sent, chat: {id: -1}}}});
  const provider = await mockProvider(routes);
  const db = openDb(':memory:');
  const key = Buffer.alloc(32, 8);
  const ctx = providerContext({env: {NODE_ENV: 'test'}, fetch: ((url: any, init: any) => fetch(String(url).replace('https://api.telegram.org', provider.url), init)) as typeof fetch});
  const userId = seed(db);
  const connections = new ConnectionService(db, vault(key), ctx);
  connections.save(userId, 'Telegram', {id: '123456789', label: '@socialhub_bot'}, {access: TELEGRAM_TOKEN});
  for (const caption of ['one', 'two']) {
    const id = randomUUID();
    db.prepare('INSERT INTO posts(id,user_id,caption,status,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(id, userId, caption, 'draft', Date.now(), Date.now());
    db.prepare("INSERT INTO post_targets(id,user_id,post_id,platform,target_json,status,attempts,max_attempts,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,?,'queued',0,5,?,?,?)")
      .run(randomUUID(), userId, id, 'Telegram', JSON.stringify({chatId: '-1'}), Date.now() - 1, Date.now(), Date.now());
  }
  const makeQueue = () => new PublishQueue({db, connections, events: new EventBus(db), ctx, loadMedia: () => undefined, publicMediaUrl: () => '', ratePerMinute: {Telegram: 1}});
  const workerA = makeQueue();
  const workerB = makeQueue();
  const [a, b] = await Promise.all([workerA.tick(), workerB.tick()]);
  assert.equal(a.claimed + b.claimed, 1, 'one shared budget of one request per minute, across both workers');
  assert.equal(provider.calls('POST', '/bot').length, 1);
  // the counter lives in the database, so a fresh worker instance still sees the budget is spent
  const workerC = makeQueue();
  assert.equal((await workerC.tick()).claimed, 0);
  await provider.close();
});
