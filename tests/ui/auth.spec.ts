import {expect, test} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('private workspace routes redirect without revealing content; API requires authentication', async ({page, request}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_STORAGE_STATE), 'Signed-out test uses no owner session.');
  for (const route of ['/projects', '/settings', '/usage']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole('heading', {name: 'Welcome to Animarth'})).toBeVisible();
    await expect(page.getByRole('navigation', {name: 'Main navigation'})).toHaveCount(0);
  }
  const response = await request.get('/api/me');
  expect(response.status()).toBe(401);
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(await response.json()).toEqual({error: {code: 'UNAUTHENTICATED'}});
  expect((await request.post('/api/auth/sign-up/email', {data: {}})).status()).toBe(404);
  expect((await request.post('/api/auth/update-user', {data: {}})).status()).toBe(404);
});

test('standalone auth states are responsive and do not render raw errors or owner identity', async ({page}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_STORAGE_STATE), 'Signed-out test uses no owner session.');
  await mkdir('artifacts/f02', {recursive: true});
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height: 900});
    for (const route of ['/sign-in', '/sign-in?error=untrusted-provider-payload', '/access-denied']) {
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.getByText('untrusted-provider-payload')).toHaveCount(0);
      await expect(page.getByText('private-owner@example.invalid')).toHaveCount(0);
      if (route === '/sign-in') await expect(page.getByRole('button', {name: 'Continue with Google'})).toBeEnabled();
      if (width !== 320) await page.screenshot({path: `artifacts/f02/${route.startsWith('/access') ? 'denied' : route.includes('?') ? 'error' : 'sign-in'}-${width}.png`, fullPage: true});
    }
  }
});

test('sign-in shows pending state, prevents repeat clicks and recovers from a failed request', async ({page}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_STORAGE_STATE), 'Signed-out test uses no owner session.');
  let release!: () => void;
  const pending = new Promise<void>(resolve => {release = resolve;});
  await page.route('**/api/auth/sign-in/social', async route => {
    await pending;
    await route.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({code: 'AUTH_UNAVAILABLE'})});
  });
  await page.goto('/sign-in');
  await page.getByRole('button', {name: 'Continue with Google'}).click();
  await expect(page.getByRole('button', {name: 'Opening Google…'})).toBeDisabled();
  release();
  await expect(page.getByRole('alert').filter({hasText: 'Sign-in could not be started'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Continue with Google'})).toBeEnabled();
});
