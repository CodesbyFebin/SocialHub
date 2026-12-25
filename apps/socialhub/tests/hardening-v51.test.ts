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
import {WebhookService} from '../server/webhooks.ts';
import {providerContext} from '../server/providers/index.ts';
import {createApp} from '../server/app.ts';
import {mockProvider} from './helpers/mock.ts';

const TELEGRAM_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';
const SEND = '/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage';

function seed(db: any) {
  const userId = randomUUID();
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(userId, `u${randomUUID()}@t.dev`, 'Owner', null, null, Date.now());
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
