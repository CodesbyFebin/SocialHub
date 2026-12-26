import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.ts';
import {totp, verifyTotp, base32Encode, base32Decode, generateRecoveryCodes, hashRecoveryCode} from '../server/mfa.ts';

const origin = 'http://localhost:3000';
const headers = {origin, 'x-socialhub-request': '1'};

test('TOTP matches the RFC 6238 test vectors and tolerates one step of clock drift', () => {
  // RFC 6238 Appendix B: ASCII secret "12345678901234567890", SHA-1, 8 digits.
  const secret = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
  assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(totp(secret, {time: 59_000, digits: 8}), '94287082');
  assert.equal(totp(secret, {time: 1_111_111_100_000, digits: 8}), '07081804');
  assert.equal(totp(secret, {time: 59_000, digits: 6}), '287082');

  assert.equal(verifyTotp(secret, '287082', {time: 59_000}), true);
  assert.equal(verifyTotp(secret, '287082', {time: 89_000}), true, 'next step is inside the window');
  assert.equal(verifyTotp(secret, '287082', {time: 119_000}), false, 'two steps away is rejected');
  assert.equal(verifyTotp(secret, '000000', {time: 59_000}), false);
  assert.equal(verifyTotp(secret, '28708', {time: 59_000}), false, 'wrong length');
  assert.equal(base32Decode(secret).toString('ascii'), '12345678901234567890');
  const codes = generateRecoveryCodes(8);
  assert.equal(new Set(codes).size, 8);
  assert.ok(codes.every((c) => /^[0-9a-f]{4}-[0-9a-f]{4}$/.test(c)));
  assert.equal(hashRecoveryCode('AB12-CD34'), hashRecoveryCode(' ab12-cd34 '), 'codes are case/space-insensitive when hashed');
});

test('MFA: setup, enable with a code, challenge on login, recovery code, disable', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'mfa@example.test', name: 'MFA', password: 'very-long-test-password'}});
    assert.equal(reg.statusCode, 201, reg.body);
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const authed = {...headers, cookie};

    const me0 = await app.inject({url: '/api/auth/me', headers: authed});
    assert.equal(me0.json().mfaEnabled, false);

    const setup = await app.inject({method: 'POST', url: '/api/auth/mfa/setup', headers: authed});
    assert.equal(setup.statusCode, 200, setup.body);
    const {secret, otpauth_url} = setup.json();
    assert.match(otpauth_url, /^otpauth:\/\/totp\/SocialHub:mfa%40example\.test\?secret=/);

    // not active until a valid code confirms it
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/mfa/enable', headers: authed, payload: {code: '000000'}})).statusCode, 401);
    const enabled = await app.inject({method: 'POST', url: '/api/auth/mfa/enable', headers: authed, payload: {code: totp(secret)}});
    assert.equal(enabled.statusCode, 200, enabled.body);
    assert.equal(enabled.json().recovery_codes.length, 8);
    assert.equal((await app.inject({url: '/api/auth/me', headers: authed})).json().mfaEnabled, true);
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/mfa/setup', headers: authed})).statusCode, 409, 'cannot re-setup while enabled');

    // logout, then password alone must not create a session
    await app.inject({method: 'POST', url: '/api/auth/logout', headers: authed});
    const login = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'mfa@example.test', password: 'very-long-test-password'}});
    assert.equal(login.statusCode, 200);
    assert.equal(login.json().mfa_required, true);
    assert.equal(login.headers['set-cookie'], undefined, 'no session cookie before the second factor');
    const challenge = login.json().challenge;
    assert.equal((await app.inject({url: '/api/auth/me', headers})).statusCode, 401);

    // The code used to enable MFA is already spent, so log in with the next window's code.
    const nextCode = (code: string) => totp(code, {time: Date.now() + 30_000});
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge, code: '000000'}})).statusCode, 401);
    const verified = await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge, code: nextCode(secret)}});
    assert.equal(verified.statusCode, 200, verified.body);
    const session = String(verified.headers['set-cookie']).split(';')[0];
    assert.equal((await app.inject({url: '/api/auth/me', headers: {...headers, cookie: session}})).statusCode, 200);

    // replay protection: the same TOTP code cannot be used a second time, even with a fresh challenge
    const replay = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'mfa@example.test', password: 'very-long-test-password'}});
    const replayed = await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge: replay.json().challenge, code: nextCode(secret)}});
    assert.equal(replayed.statusCode, 401, 'a replayed TOTP code must be refused');

    // a recovery code works once and is then burned
    const recovery = enabled.json().recovery_codes[0];
    const second = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'mfa@example.test', password: 'very-long-test-password'}});
    const withRecovery = await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge: second.json().challenge, code: recovery}});
    assert.equal(withRecovery.statusCode, 200, withRecovery.body);
    const reused = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'mfa@example.test', password: 'very-long-test-password'}});
    assert.equal((await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge: reused.json().challenge, code: recovery}})).statusCode, 401);

    // disable with an unused recovery code (the TOTP step for this window is already spent), then password-only login works again
    const disable = await app.inject({method: 'POST', url: '/api/auth/mfa/disable', headers: {...headers, cookie: session}, payload: {code: enabled.json().recovery_codes[1]}});
    assert.equal(disable.statusCode, 200, disable.body);
    const plain = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'mfa@example.test', password: 'very-long-test-password'}});
    assert.equal(plain.statusCode, 200);
    assert.ok(plain.headers['set-cookie'], 'no challenge once MFA is off');
  } finally {
    await app.close();
  }
});

test('MFA: a challenge dies after 5 wrong codes', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'brute@example.test', name: 'Brute', password: 'very-long-test-password'}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const authed = {...headers, cookie};
    const {secret} = (await app.inject({method: 'POST', url: '/api/auth/mfa/setup', headers: authed})).json();
    await app.inject({method: 'POST', url: '/api/auth/mfa/enable', headers: authed, payload: {code: totp(secret)}});
    await app.inject({method: 'POST', url: '/api/auth/logout', headers: authed});
    const login = await app.inject({method: 'POST', url: '/api/auth/login', headers, payload: {email: 'brute@example.test', password: 'very-long-test-password'}});
    const challenge = login.json().challenge;
    for (let i = 0; i < 5; i++) {
      assert.equal((await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge, code: '000000'}})).statusCode, 401);
    }
    const locked = await app.inject({method: 'POST', url: '/api/auth/login/mfa', headers, payload: {challenge, code: totp(secret)}});
    assert.equal(locked.statusCode, 429, 'the challenge is burned after the attempt budget');
  } finally {
    await app.close();
  }
});
