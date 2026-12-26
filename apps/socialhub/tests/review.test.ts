import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.ts';
import {reviewPost} from '../server/review.ts';

const origin = 'http://localhost:3000';
const headers = {origin, 'x-socialhub-request': '1'};

test('preflight reviewer: blocks what cannot publish, warns what a human should see, approves the clean case', () => {
  assert.equal(reviewPost({caption: '', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}}).verdict, 'block');
  assert.equal(reviewPost({caption: 'x'.repeat(281), platforms: ['Twitter']}).findings[0].code, 'too_long');
  const noMedia = reviewPost({caption: 'A reel', platforms: ['Instagram']});
  assert.equal(noMedia.verdict, 'block');
  assert.equal(noMedia.findings.some((f) => f.code === 'media_required'), true);

  const shouty = reviewPost({caption: 'THIS IS A VERY LOUD ANNOUNCEMENT TODAY', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  assert.equal(shouty.verdict, 'review');
  assert.equal(shouty.findings.some((f) => f.code === 'all_caps'), true);

  const hype = reviewPost({caption: 'Guaranteed results for everyone', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  assert.equal(hype.findings.some((f) => f.code === 'hype_claim'), true);

  const tags = reviewPost({caption: '#a #b #c #d #e #f', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  assert.equal(tags.findings.some((f) => f.code === 'too_many_hashtags'), true);

  const clean = reviewPost({caption: 'Shipping the pipeline today.', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}});
  assert.deepEqual(clean, {verdict: 'approve', findings: []});
});

test('preflight API and the autoApprove gate on publish', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'review@example.test', name: 'Review', password: 'very-long-test-password'}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const authed = {...headers, cookie};
    const made = await app.inject({method: 'POST', url: '/api/v1/posts', headers: authed, payload: {caption: 'Shipping the pipeline today.', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}}});
    const id = made.json().id;

    const pre = await app.inject({method: 'POST', url: `/api/v1/posts/${id}/preflight`, headers: authed});
    assert.equal(pre.statusCode, 200, pre.body);
    assert.equal(pre.json().verdict, 'approve');

    // a loud post needs a human: autoApprove refuses with the findings
    const loud = await app.inject({method: 'POST', url: '/api/v1/posts', headers: authed, payload: {caption: 'THIS IS A VERY LOUD ANNOUNCEMENT TODAY', platforms: ['Telegram'], targets: {Telegram: {chatId: '-1'}}}});
    const refused = await app.inject({method: 'POST', url: `/api/v1/posts/${loud.json().id}/publish`, headers: authed, payload: {autoApprove: true}});
    assert.equal(refused.statusCode, 409, refused.body);
    assert.equal(refused.json().error.code, 'review_required');
    assert.equal(refused.json().error.details[0].code, 'all_caps');
  } finally {
    await app.close();
  }
});
