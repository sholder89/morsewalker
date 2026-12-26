import { expect, test } from '@playwright/test';

import {
  configureValidInputs,
  installTestEnvironment,
  openApp,
  releaseAudio,
  selectMode,
  setRandom,
} from './helpers.js';

// Space left above an iPhone's on-screen keyboard and browser bars.
const VISIBLE_ABOVE_KEYBOARD = 390;

/** Lets a test open a keyboard that covers the page, as an iPhone's does. */
async function installKeyboard(page) {
  await page.addInitScript(() => {
    const viewport = new window.EventTarget();
    viewport.offsetTop = 0;
    viewport.height = window.innerHeight;
    Object.defineProperty(window, 'visualViewport', { value: viewport });
    window.setVisibleArea = (height, offsetTop = 0) => {
      viewport.offsetTop = offsetTop;
      viewport.height = height;
      viewport.dispatchEvent(new Event('resize'));
    };
  });
}

async function setVisibleArea(page, ...area) {
  await page.evaluate((args) => window.setVisibleArea(...args), area);
}

async function numberBarBottom(page) {
  const { y, height } = await page.locator('#numberBar').boundingBox();
  return y + height;
}

test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

test.beforeEach(async ({ page }) => {
  await installTestEnvironment(page);
});

async function precedes(page, firstId, secondId) {
  return page.evaluate(
    ([first, second]) =>
      Boolean(
        document
          .getElementById(first)
          .compareDocumentPosition(document.getElementById(second)) &
          window.Node.DOCUMENT_POSITION_FOLLOWING
      ),
    [firstId, secondId]
  );
}

test('phone controls come first, fit with the number bar above the keyboard, and return on wide screens', async ({
  page,
}) => {
  await installKeyboard(page);
  await openApp(page);
  expect(await precedes(page, 'practicePanel', 'resultsTable')).toBe(true);
  expect(await precedes(page, 'resultsTable', 'settingsAccordion')).toBe(true);
  await configureValidInputs(page);
  await selectMode(page, 'pota');

  await page.locator('#cqButton').tap();

  await expect(page.locator('#responseField')).toBeFocused();
  await setVisibleArea(page, VISIBLE_ABOVE_KEYBOARD);
  expect(await numberBarBottom(page)).toBe(VISIBLE_ABOVE_KEYBOARD);
  const numberBarTop = (await page.locator('#numberBar').boundingBox()).y;
  for (const id of ['cqButton', 'responseField', 'tuButton', 'quickKeys']) {
    const { y, height } = await page.locator(`#${id}`).boundingBox();
    expect(y, id).toBeGreaterThanOrEqual(0);
    expect(y + height, id).toBeLessThanOrEqual(numberBarTop);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(375);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('#quickKeys')).toBeHidden();
  await expect(page.locator('#numberBar')).toBeHidden();
  // The layout follows the new width on the next frame.
  await expect
    .poll(() => precedes(page, 'settingsAccordion', 'practicePanel'))
    .toBe(true);
});

test('the number bar follows the visible area and shows only while typing', async ({
  page,
}) => {
  await installKeyboard(page);
  await openApp(page);
  const bar = page.locator('#numberBar');
  await expect(bar).toBeHidden();

  await page.locator('#responseField').tap();
  await expect(bar).toBeVisible();
  await setVisibleArea(page, 390);
  expect(await numberBarBottom(page)).toBe(390);

  // Safari can also move the visible area down the page.
  await setVisibleArea(page, 390, 60);
  expect(await numberBarBottom(page)).toBe(450);

  // Buttons keep the keyboard open, except Stop.
  await page.locator('[data-insert="7"]').tap();
  await expect(page.locator('#responseField')).toHaveValue('7');
  await page.locator('#settingsButton').tap();
  await expect(page.locator('#responseField')).toBeFocused();

  await page.locator('#responseField').blur();
  await expect(bar).toBeHidden();
  await page.locator('#yourCallsign').tap();
  await expect(bar).toBeHidden();
});

test('a sideways phone keeps the fields in one row above the number bar', async ({
  browser,
}) => {
  // Only a real phone context reports a touch screen to the styles.
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 750, height: 342 },
  });
  await installTestEnvironment(page);
  await installKeyboard(page);
  await openApp(page);
  await configureValidInputs(page);
  await selectMode(page, 'pota');

  await page.locator('#cqButton').tap();
  await setVisibleArea(page, 140);

  const barTop = (await page.locator('#numberBar').boundingBox()).y;
  for (const id of ['cqButton', 'responseField', 'infoField', 'tuButton']) {
    const { y, height } = await page.locator(`#${id}`).boundingBox();
    expect(y, id).toBeGreaterThanOrEqual(0);
    expect(y + height, id).toBeLessThanOrEqual(barTop);
  }
  await page.close();
});

test('the settings button jumps to the settings', async ({ page }) => {
  await openApp(page);
  await page.locator('#settingsButton').tap();
  await expect(page.locator('#headingYourStation')).toBeInViewport();
  await expect(page.locator('#yourCallsign')).toBeInViewport();
});

test('quick keys type at the cursor and send requests without losing typed text', async ({
  page,
}) => {
  await openApp(page);
  await configureValidInputs(page, { minStations: '2', maxStations: '2' });
  await selectMode(page, 'contest');
  await page.locator('#cqButton').tap();
  await releaseAudio(page);
  const response = page.locator('#responseField');
  const results = page.locator('#resultsTable tbody tr');

  await response.fill('KA');
  await response.press('ArrowLeft');
  await page.locator('[data-insert="0"]').tap();
  await expect(response).toHaveValue('K0A');
  await expect(response).toBeFocused();

  await page.locator('[data-send="AGN?"]').tap();
  await expect(response).toHaveValue('K0A');
  await expect(page.locator('#activeStations')).toHaveText('2');
  await releaseAudio(page);

  await page.locator('#sendButton').tap();
  await expect(page.locator('#infoField')).toBeFocused();
  await releaseAudio(page);
  await page.locator('[data-insert="0"]').tap();
  await page.locator('[data-insert="1"]').tap();
  await expect(page.locator('#infoField')).toHaveValue('01');
  await expect(response).toHaveValue('K0A');

  await setRandom(page, 0.9);
  await page.locator('[data-send="NIL"]').tap();
  await expect(results).toHaveCount(1);
  await expect(results.first().locator('td').first()).toHaveText('NIL');
});

test('a phone opens Your Station only until a callsign is saved', async ({
  page,
}) => {
  await openApp(page);
  const section = page.locator('#collapseYourStationSettings');
  await expect(section).toHaveClass(/show/);

  // A missing callsign must be brought into view from below the controls.
  await page.locator('#cqButton').tap();
  await expect(page.locator('#yourCallsign')).toHaveClass(/is-invalid/);
  await expect(page.locator('#yourCallsign')).toBeInViewport();

  await page.locator('#yourCallsign').fill('N0ME');
  await page.reload();
  await expect(section).not.toHaveClass(/show/);
  const toggle = page.locator(
    '[data-bs-target="#collapseYourStationSettings"]'
  );
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.tap();
  await expect(section).toHaveClass(/show/);
});
