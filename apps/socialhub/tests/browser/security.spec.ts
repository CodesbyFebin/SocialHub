import {test, expect} from '@playwright/test';
import {totp} from '../../server/mfa.ts';

/**
 * MFA in the real browser: enrol through the API from the page, sign out,
 * then sign in with password + authenticator code on the landing screen.
 */
test('two-factor: sign-in asks for a code and accepts the next TOTP window', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = `mfa-${Date.now()}@example.test`;

  await page.goto('/');
  await page.getByRole('button', {name: 'Create an account'}).click();
  await page.getByLabel('Display name').fill('MFA Browser');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('test-password-very-long');
  await page.getByRole('button', {name: 'Create private account'}).click();
  await expect(page.getByText(/PRIVATE WORKSPACE/)).toBeVisible();

  // enrol: setup → enable with a code computed from the secret
  const secret = await page.evaluate(async () => {
    const res = await fetch('/api/auth/mfa/setup', {method: 'POST', headers: {'x-socialhub-request': '1'}, credentials: 'same-origin'});
    if (!res.ok) throw new Error('setup failed: ' + res.status);
    return (await res.json()).secret as string;
  });
  const enable = await page.evaluate(async (code) => {
    const res = await fetch('/api/auth/mfa/enable', {method: 'POST', headers: {'x-socialhub-request': '1', 'content-type': 'application/json'}, credentials: 'same-origin', body: JSON.stringify({code})});
    return {status: res.status, body: await res.json()};
  }, totp(secret));
  expect(enable.status, JSON.stringify(enable.body)).toBe(200);
  expect(enable.body.recovery_codes).toHaveLength(8);

  await page.getByRole('button', {name: 'Sign out', exact: true}).click();
  // the landing screen keeps the register/sign-in toggle from before; switch back to sign in
  await page.getByRole('button', {name: 'Already registered? Sign in'}).click();
  await expect(page.getByRole('heading', {name: 'Sign in to your workspace'})).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('test-password-very-long');
  await page.getByRole('button', {name: 'Sign in', exact: true}).click();

  await expect(page.getByRole('heading', {name: 'Two-factor verification'})).toBeVisible();
  await expect(page.getByText(/Enter the 6-digit code/)).toBeVisible();

  // a wrong code keeps us on the challenge
  await page.getByLabel('Authentication code').fill('000000');
  await page.getByRole('button', {name: 'Verify and sign in'}).click();
  await expect(page.getByText(/not valid/i)).toBeVisible();

  // the code used to enable is spent; use the next window
  await page.getByLabel('Authentication code').fill(totp(secret, {time: Date.now() + 30_000}));
  await page.getByRole('button', {name: 'Verify and sign in'}).click();
  await expect(page.getByText(/PRIVATE WORKSPACE/)).toBeVisible();

  expect(errors).toEqual([]);
});
