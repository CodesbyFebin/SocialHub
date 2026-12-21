import {test, expect} from '@playwright/test';

test('landing hero: brand, pipeline, products and the 22 scheduled languages', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');

  // Brand and headline
  await expect(page.getByRole('heading', {name: 'SocialHub 5.0'})).toBeVisible();
  await expect(page.getByText('One workspace. Every authorized platform.')).toBeVisible();
  await expect(page.getByText('One content factory.')).toBeVisible();
  await expect(page.getByText('Proof over Promises').first()).toBeVisible();
  await expect(page.getByText(/Unified social workspace/).first()).toBeVisible();

  // Pipeline rail, in order
  const rail = page.getByRole('region', {name: 'Publishing pipeline'});
  for (const step of ['Generate', 'Edit', 'Render', 'Approve', 'Schedule', 'Publish', 'Monitor']) {
    await expect(rail.getByText(step, {exact: true})).toBeVisible();
  }

  // Five product tiles
  const products = page.getByRole('region', {name: 'Products'});
  await expect(products.getByRole('link')).toHaveCount(5);
  await expect(products.getByText('CODEO Studio')).toBeVisible();

  // All 22 scheduled languages, in their own script
  const languages = page.getByRole('region', {name: 'Indian languages'});
  await expect(languages.getByRole('listitem')).toHaveCount(22);
  for (const script of ['മലയാളം', 'हिन्दी', 'தமிழ்', 'ਪੰਜਾਬੀ', 'اردو', 'অসমীয়া']) {
    await expect(languages.getByText(script)).toBeVisible();
  }

  // Sign-in card is real: switching modes reveals the registration field
  await expect(page.getByRole('heading', {name: 'Sign in to your workspace'})).toBeVisible();
  await page.getByRole('button', {name: 'Create an account'}).click();
  await expect(page.getByRole('heading', {name: 'Create your private workspace'})).toBeVisible();
  await expect(page.getByLabel('Display name')).toBeVisible();
  await page.getByRole('button', {name: 'Already registered? Sign in'}).click();
  await expect(page.getByLabel('Display name')).toHaveCount(0);

  expect(errors).toEqual([]);
});
