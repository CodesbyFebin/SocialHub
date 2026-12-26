import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.ts';
import {mockProvider} from './helpers/mock.ts';

const origin = 'http://localhost:3000';
const headers = {origin, 'x-socialhub-request': '1'};
const PASSWORD = 'very-long-test-password';

async function register(app: any, email = 'account@example.test') {
  const res = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email, name: 'Account', password: PASSWORD}});
  assert.equal(res.statusCode, 201, res.body);
  return String(res.headers['set-cookie']).split(';')[0];
}

test('email verification: token is issued, single-use, and flips emailVerified', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const cookie = await register(app);
    const authed = {...headers, cookie};
    assert.equal((await app.inject({url: '/api/auth/me', headers: authed})).json().emailVerified, false);

    const requested = await app.inject({method: 'POST', url: '/api/auth/email/verify/request', headers: authed});
    assert.equal(requested.statusCode, 200, requested.body);
    const token = requested.json().token; // console transport in dev/test returns the token
    assert.ok(token && token.length > 20);

    const verified = await app.inject({method: 'POST', url: '/api/auth/email/verify', headers, payload: {token}});
    assert.equal(verified.statusCode, 200, verified.body);
    assert.equal(verified.json().verified, true);
    assert.equal((await app.inject({url: '/api/auth/me', headers: authed})).json().emailVerified, true);

    // the same link cannot be used twice
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/email/verify', headers, payload: {token}})).statusCode, 400);
    // requesting again once verified is a conflict, not a new mail
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/email/verify/request', headers: authed})).statusCode, 409);
    // a bogus token is refused
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/email/verify', headers, payload: {token: 'x'.repeat(40)}})).statusCode, 400);
  } finally {
    await app.close();
  }
});

test('password reset: unknown email answers identically, valid token resets and signs out everywhere', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const cookie = await register(app, 'reset@example.test');
    const authed = {...headers, cookie};

    const unknown = await app.inject({method: 'POST', url: '/api/auth/password/forgot', headers, payload: {email: 'nobody@example.test'}});
    assert.equal(unknown.statusCode, 200);
    assert.equal(unknown.json().ok, true);
    assert.equal(unknown.json().token, undefined, 'no token is leaked for an unknown account');

    const forgot = await app.inject({method: 'POST', url: '/api/auth/password/forgot', headers, payload: {email: 'reset@example.test'}});
    assert.equal(forgot.statusCode, 200, forgot.body);
    const token = forgot.json().token;
    assert.ok(token);

    // weak password is rejected by the same rule registration uses
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/password/reset', headers, payload: {token, password: 'short'}})).statusCode, 400);

    const reset = await app.inject({method: 'POST', url: '/api/auth/password/reset', headers, payload: {token, password: 'a-brand-new-long-password'}});
    assert.equal(reset.statusCode, 200, reset.body);

    // existing sessions are gone, the old password no longer works, the new one does
    assert.equal((await app.inject({url: '/api/auth/me', headers: authed})).statusCode, 401);
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'reset@example.test', password: PASSWORD}})).statusCode, 401);
    const relogin = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'reset@example.test', password: 'a-brand-new-long-password'}});
    assert.equal(relogin.statusCode, 200, relogin.body);
    assert.ok(relogin.headers['set-cookie']);

    // the reset link is single-use
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/password/reset', headers, payload: {token, password: 'another-long-password-1'}})).statusCode, 400);
  } finally {
    await app.close();
  }
});

test('mail: a webhook transport receives the message and the token never appears in the API response', async () => {
  const mail = await mockProvider({'POST /mail': () => ({status: 202, body: {ok: true}})});
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true', MAIL_WEBHOOK_URL: mail.url + '/mail'},
    serveStatic: false,
    worker: false,
  });
  try {
    const cookie = await register(app, 'mailer@example.test');
    const authed = {...headers, cookie};
    const requested = await app.inject({method: 'POST', url: '/api/auth/email/verify/request', headers: authed});
    assert.equal(requested.statusCode, 200, requested.body);
    assert.equal(requested.json().token, undefined, 'webhook transport must not echo the token');
    const sent = mail.find('POST', '/mail')!;
    assert.equal(sent.json.to, 'mailer@example.test');
    assert.match(sent.json.text, /\?verify=[A-Za-z0-9_-]{20,}/);
  } finally {
    await app.close();
    await mail.close();
  }
});

test('mail: production without a transport answers 503 instead of pretending to send', async () => {
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: 'https://socialhub.example.com', NODE_ENV: 'production', REGISTRATION_OPEN: 'true', TOKEN_VAULT_KEY: Buffer.alloc(32, 9).toString('base64')},
    serveStatic: false,
    worker: false,
    key: Buffer.alloc(32, 9),
  });
  try {
    const res = await app.inject({method: 'POST', url: '/api/auth/register', headers: {origin: 'https://socialhub.example.com', 'x-socialhub-request': '1'}, payload: {email: 'prod@example.test', name: 'Prod', password: PASSWORD}});
    assert.equal(res.statusCode, 201, res.body);
    const cookie = String(res.headers['set-cookie']).split(';')[0];
    const requested = await app.inject({method: 'POST', url: '/api/auth/email/verify/request', headers: {origin: 'https://socialhub.example.com', 'x-socialhub-request': '1', cookie}});
    assert.equal(requested.statusCode, 503, requested.body);
  } finally {
    await app.close();
  }
});
