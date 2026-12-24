import { expect, test } from '@playwright/test';

import { configureValidInputs } from './helpers.js';

// Uses the browser's real audio engine, unlike the specs with a fake one.
test('real audio starts on the first tap and its clock moves', async ({
  browser,
}) => {
  const page = await browser.newPage({ hasTouch: true });
  await page.goto('/?audio-status');
  const status = page.locator('#audioStatus');
  await expect(status).toContainText('Audio: not started');
  await configureValidInputs(page);

  await page.locator('#cqButton').tap();

  await expect(status).toContainText('Audio: running');
  await expect(status).toContainText('(moving)');
  await expect(status).toContainText('Sending now: yes');
  await expect(status).toContainText('Restarts: 0');

  await page.locator('#stopButton').tap();
  await expect(status).toContainText('Audio: not started');
  await page.close();
});

test('the audio status stays hidden without its address option', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#audioStatus')).toHaveCount(0);
});
