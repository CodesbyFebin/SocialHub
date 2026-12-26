import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createApp} from '../apps/socialhub/server/app.ts';
import {channelIds} from '../apps/socialhub/shared/ultimate-records.ts';

/**
 * P0 regression: 11 episodes spread across the 7 channels must survive a real
 * SQLite round-trip, stay idempotent on re-save and never duplicate.
 */
const makeEpisode = (index) => {
  const channelId = channelIds[index % channelIds.length];
  const date = new Date(Date.UTC(2026, 11, 20 + index)).toISOString().slice(0, 10);
  return {
    episodeId: `${channelId}-${date}`,
    channelId,
    date,
    dayOfYear: 354 + index,
    title: `Episode ${index + 1} on ${channelId}`,
    hook: `Hook ${index + 1}`,
    durationSec: 45,
    scenes: [{label: 'Scene 1', time: '0:00', dialogue: 'Hello', visual: 'plate'}],
    platforms: {},
  };
};

test('11 episodes across all 7 channels: persisted once, idempotent re-save, no duplicates', async () => {
  const app = await createApp({
    dbPath: ':memory:',
    key: randomBytes(32),
    env: {NODE_ENV: 'development', PUBLIC_ORIGIN: 'http://localhost:3000', REGISTRATION_OPEN: 'true'},
    serveStatic: false,
  });
  const headers = {origin: 'http://localhost:3000', 'x-socialhub-request': '1', 'content-type': 'application/json'};
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'episodes@example.test', name: 'Episodes', password: 'Strong-Password-3.0-' + randomBytes(4).toString('hex')}});
    assert.equal(reg.statusCode, 201, reg.body);
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const call = (action, args) => app.inject({method: 'POST', url: '/api/ultimate/records', headers: {...headers, cookie}, payload: {action, args}});

    const episodes = Array.from({length: 11}, (_, i) => makeEpisode(i));
    for (const episode of episodes) {
      const res = await call('records.create', {collection: 'episodes', value: episode});
      assert.equal(res.statusCode, 200, res.body);
    }

    const listed = (await call('records.list', {collection: 'episodes'})).json().records;
    assert.equal(listed.length, 11, 'exactly 11 episode records');
    const channelsUsed = new Set(listed.map((r) => r.value.channelId));
    assert.equal(channelsUsed.size, 7, 'all 7 channels are represented');
    assert.deepEqual([...channelsUsed].sort(), [...channelIds].sort());
    assert.equal(new Set(listed.map((r) => r.value.episodeId)).size, 11, 'episodeIds are unique');

    // Re-saving the same episodeId updates in place instead of duplicating.
    const updated = await call('records.create', {collection: 'episodes', value: {...episodes[0], title: 'Episode 1 (revised)'}});
    assert.equal(updated.statusCode, 200, updated.body);
    const after = (await call('records.list', {collection: 'episodes'})).json().records;
    assert.equal(after.length, 11, 're-save must not create a 12th record');
    assert.equal(after.find((r) => r.value.episodeId === episodes[0].episodeId).value.title, 'Episode 1 (revised)');

    // A second account sees none of them (tenant isolation).
    const other = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'other-episodes@example.test', name: 'Other', password: 'Strong-Password-3.0-' + randomBytes(4).toString('hex')}});
    const otherCookie = String(other.headers['set-cookie']).split(';')[0];
    const otherList = await app.inject({method: 'POST', url: '/api/ultimate/records', headers: {...headers, cookie: otherCookie}, payload: {action: 'records.list', args: {collection: 'episodes'}}});
    assert.equal(otherList.json().records.length, 0);
  } finally {
    await app.close();
  }
});

test('episode migration: records.import upserts 11 episodes across 7 channels idempotently', async () => {
  const app = await createApp({
    dbPath: ':memory:',
    key: randomBytes(32),
    env: {NODE_ENV: 'development', PUBLIC_ORIGIN: 'http://localhost:3000', REGISTRATION_OPEN: 'true'},
    serveStatic: false,
  });
  const headers = {origin: 'http://localhost:3000', 'x-socialhub-request': '1', 'content-type': 'application/json'};
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'migrate@example.test', name: 'Migrate', password: 'Strong-Password-3.0-' + randomBytes(4).toString('hex')}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const call = (action, args) => app.inject({method: 'POST', url: '/api/ultimate/records', headers: {...headers, cookie}, payload: {action, args}});

    const episodes = Array.from({length: 11}, (_, i) => makeEpisode(i));
    const first = await call('records.import', {collection: 'episodes', records: episodes});
    assert.equal(first.statusCode, 200, first.body);
    assert.equal(first.json().created, 11);
    assert.equal(first.json().updated, 0);
    assert.equal(first.json().imported, 11);

    const again = await call('records.import', {collection: 'episodes', records: episodes});
    assert.equal(again.json().created, 0, 'a second import creates nothing');
    assert.equal(again.json().updated, 11);

    const listed = (await call('records.list', {collection: 'episodes'})).json().records;
    assert.equal(listed.length, 11);
    assert.equal(new Set(listed.map((r) => r.value.channelId)).size, 7);

    // duplicates inside one payload collapse to the last one
    const dup = await call('records.import', {collection: 'episodes', records: [{...episodes[0], title: 'A'}, {...episodes[0], title: 'B'}]});
    assert.equal(dup.json().received, 2);
    assert.equal(dup.json().imported, 1);
    const after = (await call('records.list', {collection: 'episodes'})).json().records;
    assert.equal(after.length, 11);
    assert.equal(after.find((r) => r.value.episodeId === episodes[0].episodeId).value.title, 'B');

    // an invalid record rejects the whole import
    const bad = await call('records.import', {collection: 'episodes', records: [...episodes, {...episodes[0], episodeId: 'bad', channelId: 'nope'}]});
    assert.equal(bad.statusCode, 400);
  } finally {
    await app.close();
  }
});
