import { expect, test } from '@playwright/test';

import { configureValidInputs, installTestEnvironment } from './helpers.js';

test('the app loads and plays static from a subfolder', async ({ page }) => {
  await installTestEnvironment(page);
  const failedPaths = [];
  page.on('response', (response) => {
    const { origin, pathname } = new URL(response.url());
    if (origin === 'http://127.0.0.1:4173' && !response.ok()) {
      failedPaths.push(pathname);
    }
  });

  await page.goto('/morsewalker/');
  await configureValidInputs(page, { qrn: 'normal' });
  const staticResponse = page.waitForResponse((response) =>
    response.url().endsWith('/static.mp3')
  );
  await page.locator('#cqButton').click();

  expect(new URL((await staticResponse).url()).pathname).toBe(
    '/morsewalker/audio/static.mp3'
  );
  await expect(page.locator('#activeStations')).toHaveText('1');

  const manifestUrl = await page
    .locator('link[rel="manifest"]')
    .evaluate((link) => link.href);
  const manifest = await (await page.request.get(manifestUrl)).json();
  expect(new URL(manifest.start_url, manifestUrl).pathname).toBe(
    '/morsewalker/'
  );
  expect(failedPaths).toEqual([]);
});
