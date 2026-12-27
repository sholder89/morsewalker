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
const VISIBLE_ABOVE_KEYBOARD = 416;

/** Lets a test open a keyboard that covers the page, as an iPhone's does. */
async function installKeyboard(page) {
  await page.addInitScript(() => {
    const viewport = new window.EventTarget();
    viewport.offsetTop = 0;
    viewport.scale = 1;
    let visibleHeight;
    Object.defineProperty(viewport, 'height', {
      get: () => visibleHeight ?? window.innerHeight,
    });
    Object.defineProperty(window, 'visualViewport', { value: viewport });
    window.setVisibleArea = (height, offsetTop = 0) => {
      viewport.offsetTop = offsetTop;
      visibleHeight = height;
      viewport.dispatchEvent(new Event('resize'));
    };
  });
}

async function setVisibleArea(page, ...area) {
  await page.evaluate((args) => window.setVisibleArea(...args), area);
}

/** Expects the controls to be inside the visible area, without overlaps. */
async function expectAllVisible(page, height, selectors, offsetTop = 0) {
  const { width } = page.viewportSize();
  const boxes = [];
  for (const selector of selectors) {
    await expect(page.locator(selector), selector).toBeVisible();
    const box = await page.locator(selector).boundingBox();
    expect(box.x, selector).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, selector).toBeLessThanOrEqual(width);
    expect(box.y, selector).toBeGreaterThanOrEqual(offsetTop);
    expect(box.y + box.height, selector).toBeLessThanOrEqual(
      offsetTop + height
    );
    for (const other of boxes) {
      const isApart =
        box.x >= other.x + other.width ||
        other.x >= box.x + box.width ||
        box.y >= other.y + other.height ||
        other.y >= box.y + box.height;
      expect(isApart, `${selector} overlaps ${other.selector}`).toBe(true);
    }
    boxes.push({ selector, ...box });
  }
}

// Only a real phone context reports a touch screen and its orientation.
test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 375, height: 812 },
});

test.beforeEach(async ({ page }) => {
  await installTestEnvironment(page);
});

for (const [name, viewport, visibleHeight] of [
  ['a current iPhone', { width: 402, height: 812 }, VISIBLE_ABOVE_KEYBOARD],
  ['a small iPhone', { width: 375, height: 667 }, 330],
]) {
  test(`each step of a contact fits above the keyboard on ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await installKeyboard(page);
    await openApp(page);
    await configureValidInputs(page);
    await selectMode(page, 'fd');
    const steps = ['#cqButton', '#sendButton', '#tuButton'];
    const expectStep = async (step) => {
      await expectAllVisible(page, visibleHeight, [
        '.active-stations',
        '#logButton',
        '#stopButton',
        '#settingsButton',
        '#responseField',
        '#infoField',
        '#infoField2',
        '[data-send="QRS"]',
        '[data-send="NIL"]',
        step,
        '#numberBar',
      ]);
      for (const other of steps.filter((id) => id !== step)) {
        await expect(page.locator(other)).toBeHidden();
      }
    };

    await page.locator('#cqButton').tap();
    await expect(page.locator('#responseField')).toBeFocused();
    await setVisibleArea(page, visibleHeight);
    await releaseAudio(page);
    await expectStep('#cqButton');

    await page.locator('#responseField').fill('K0A');
    await expectStep('#sendButton');
    await page.locator('#sendButton').tap();
    await expect(page.locator('#infoField')).toBeFocused();
    await releaseAudio(page);
    await expectStep('#tuButton');

    await page.locator('#tuButton').tap();
    await expect(page.locator('#responseField')).toBeFocused();
    await expect(page.locator('#resultsTable tbody tr').first()).toContainText(
      'K0A'
    );
    await expectStep('#cqButton');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(viewport.width);
  });
}

test('an open keyboard does not switch an upright phone to the sideways layout', async ({
  page,
}) => {
  await openApp(page);
  // Safari can report the space left above the keyboard as the page's height.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Emulation.setDeviceMetricsOverride', {
    width: 402,
    height: 300,
    screenWidth: 402,
    screenHeight: 874,
    screenOrientation: { type: 'portraitPrimary', angle: 0 },
    deviceScaleFactor: 1,
    mobile: true,
  });
  await expect
    .poll(() =>
      page.evaluate(() => window.matchMedia('(orientation: landscape)').matches)
    )
    .toBe(true);
  await expect(page.locator('html')).toHaveClass(/is-phone/);
  await expect(page.locator('html')).not.toHaveClass(/is-sideways/);
});

test('controls move back when the screen becomes wide', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#practiceBar #stopButton')).toHaveCount(1);
  await page.locator('#settingsButton').tap();

  await page.setViewportSize({ width: 1280, height: 900 });

  await expect(page.locator('#practiceBar #stopButton')).toHaveCount(0);
  for (const id of ['cqButton', 'stopButton', 'resetButton', 'yourCallsign']) {
    await expect(page.locator(`#${id}`)).toBeVisible();
  }
  for (const id of ['numberBar', 'modeSelect', 'settingsBar', 'quickKeys']) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
});

test('the screen follows the visible area and shows number keys only while typing', async ({
  page,
}) => {
  await installKeyboard(page);
  await openApp(page);
  const bar = page.locator('#numberBar');
  const response = page.locator('#responseField');
  await expect(bar).toBeHidden();
  await expect(page.locator('#resultsSection')).toBeVisible();

  await response.tap();
  await setVisibleArea(page, VISIBLE_ABOVE_KEYBOARD);
  await expect(page.locator('#resultsSection')).toBeHidden();
  const controls = ['#responseField', '#cqButton', '#numberBar'];
  await expectAllVisible(page, VISIBLE_ABOVE_KEYBOARD, controls);

  // Safari can also move the visible area down the page.
  await setVisibleArea(page, VISIBLE_ABOVE_KEYBOARD, 60);
  await expectAllVisible(page, VISIBLE_ABOVE_KEYBOARD, controls, 60);

  // Buttons keep the keyboard open.
  await page.locator('[data-insert="7"]').tap();
  await expect(response).toHaveValue('7');
  await expect(response).toBeFocused();

  await response.blur();
  await expect(bar).toBeHidden();
});

test('a sideways phone keeps the contact in one row above the number keys', async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    screen: { width: 874, height: 402 },
    viewport: { width: 874, height: 340 },
  });
  await installTestEnvironment(page);
  await installKeyboard(page);
  await openApp(page);
  await configureValidInputs(page);
  await selectMode(page, 'pota');

  await page.locator('#cqButton').tap();
  await setVisibleArea(page, 140);

  await expectAllVisible(page, 140, [
    '#responseField',
    '#infoField',
    '#cqButton',
    '#numberBar',
  ]);
  await page.close();
});

test('Log shows the contacts while typing and the call field returns to practice', async ({
  page,
}) => {
  await openApp(page);
  await configureValidInputs(page, { minStations: '1' });
  await selectMode(page, 'pota');
  const log = page.locator('#logButton');
  const results = page.locator('#resultsTable tbody tr');
  await page.locator('#cqButton').tap();
  await expect(log).toHaveText('Log 0');
  await releaseAudio(page);
  await page.locator('#responseField').fill('K0A');
  await page.locator('#sendButton').tap();
  await releaseAudio(page);
  await page.locator('#infoField').fill('CO');
  await page.locator('#tuButton').tap();
  await expect(log).toHaveText('Log 1');
  await expect(page.locator('#resultsBar')).toBeHidden();

  await log.tap();
  await expect(page.locator('#numberBar')).toBeHidden();
  await expect(page.locator('#resultsBar')).toBeVisible();
  await expect(results.first()).toBeInViewport();
  await expect(results.first()).toContainText('K0A');
  await expect(page.locator('#modeSelect')).toBeVisible();

  await page.locator('#responseField').tap();
  await expect(page.locator('#numberBar')).toBeVisible();
  // The line about the last contact opens the log too.
  await results.first().tap();
  await expect(page.locator('#resultsBar')).toBeVisible();
});

test('a typed QRZ keeps Send on the big button when nobody is calling', async ({
  page,
}) => {
  await openApp(page);
  await configureValidInputs(page, { minStations: '1' });
  await selectMode(page, 'pota');
  const response = page.locator('#responseField');
  await response.fill('W1');
  await expect(page.locator('#cqButton')).toBeVisible();
  await response.fill('QRZ');
  await expect(page.locator('#cqButton')).toBeHidden();
  await page.locator('#sendButton').tap();
  await expect(page.locator('#activeStations')).toHaveText('1');
  await expect(response).toHaveValue('');
});

test('settings open on their own screen and Done returns to practice', async ({
  page,
}) => {
  await openApp(page);
  await expect(page.locator('#yourCallsign')).toBeHidden();
  await page.locator('#settingsButton').tap();
  await expect(page.locator('#yourCallsign')).toBeInViewport();
  await page.locator('#yourCallsign').fill('N0ME');
  await expect(page.locator('#numberBar')).toBeHidden();
  await page.locator('#settingsDoneButton').tap();
  await expect(page.locator('#yourCallsign')).toBeHidden();
  await expect(page.locator('#cqButton')).toBeVisible();
});

test('a missing callsign opens the settings at that field', async ({
  page,
}) => {
  await openApp(page);
  await page.locator('#cqButton').tap();
  await expect(page.locator('#yourCallsign')).toHaveClass(/is-invalid/);
  await expect(page.locator('#yourCallsign')).toBeInViewport();
});

for (const colorScheme of ['light', 'dark']) {
  test(`the phone screen follows the ${colorScheme} appearance`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute(
      'data-bs-theme',
      colorScheme
    );
    // Wide screens keep their light design.
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator('html')).toHaveAttribute(
      'data-bs-theme',
      'light'
    );
  });
}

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
