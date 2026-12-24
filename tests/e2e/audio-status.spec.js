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

test('the silent loop plays on browsers with audio sessions until Stop', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.navigator, 'audioSession', {
      value: { type: 'auto' },
    });
    const { play } = window.HTMLMediaElement.prototype;
    window.HTMLMediaElement.prototype.play = function () {
      window.silentLoop = this;
      return play.call(this);
    };
  });
  await page.goto('/?audio-status');
  const status = page.locator('#audioStatus');
  await expect(status).toContainText('Silent loop: not used');
  await configureValidInputs(page);

  await page.locator('#cqButton').click();

  await expect(status).toContainText('Silent loop: playing');
  // Longer than the clip, so it has to have looped.
  await page.waitForTimeout(1000);
  await expect(status).toContainText('Silent loop: playing');
  await expect(status).toContainText('Session: auto');
  // Safari lists anything longer than 0.95 s as Now Playing.
  const duration = await page.evaluate(() => window.silentLoop.duration);
  expect(duration).toBeCloseTo(0.5);

  await page.locator('#stopButton').click();
  await expect(status).toContainText('Silent loop: paused');
});
