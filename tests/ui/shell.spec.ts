import {expect, test} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('navigation, workflow dialog keyboard handling and unavailable actions', async ({page}) => {
  test.skip(!process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires an authorized owner session; never bypass application authentication.');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole('button', {name: 'New project', exact: true})).toBeDisabled();
  const trigger = page.getByRole('button', {name: 'Explore the workflow'});
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('listitem')).toHaveCount(5);
  await expect(dialog.getByRole('button', {name: 'Close workflow guide'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', {name: 'Got it'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', {name: 'Close workflow guide'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.getByRole('link', {name: 'Usage', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Usage', exact: true})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Usage', exact: true})).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(page.getByText('No usage measurements are available in this preview.')).toBeVisible();
  await page.getByRole('link', {name: 'Settings', exact: true}).click();
  await expect(page.getByText('हर विचार की एक कहानी है।')).toBeVisible();
  expect(errors).toEqual([]);
});

test('responsive shell and bundled typography at desktop and narrow widths', async ({page}) => {
  test.skip(!process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires an authorized owner session; F01 evidence is retained.');
  await mkdir('artifacts/f01', {recursive: true});
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height: 960});
    for (const route of ['/projects', '/usage', '/settings']) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.getByRole('navigation', {name: 'Main navigation'})).toBeVisible();
      expect(await page.evaluate(() => document.fonts.check('14px Inter'))).toBe(true);
      if (route === '/settings') {
        expect(await page.evaluate(() => document.fonts.check('23px "Noto Sans Devanagari"', 'हर विचार'))).toBe(true);
      }
      if (width !== 320) await page.screenshot({path: `artifacts/f01/${route.slice(1)}-${width}.png`, fullPage: true});
    }
  }
});

test('local generated media and unknown routes are not exposed', async ({request, page}) => {
  expect((await request.get('/generated/narration.mp3')).status()).toBe(404);
  expect((await request.get('/.env.local')).status()).toBe(404);
  const response = await page.goto('/not-a-real-page');
  expect(response?.status()).toBe(404);
  await page.getByRole('link', {name: 'Back to projects'}).click();
  await expect(page).toHaveURL(process.env.PLAYWRIGHT_STORAGE_STATE ? /\/projects$/ : /\/sign-in$/);
});
