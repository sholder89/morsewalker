import { expect, test } from '@playwright/test';

import { openSettings } from './helpers.js';

for (const [name, viewport] of [
  ['a phone', { width: 390, height: 844 }],
  ['a wide screen', { width: 1280, height: 900 }],
]) {
  test(`an open settings section closes and reopens on ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openSettings(page);
    const section = page.locator('#collapseYourStationSettings');
    const header = page.locator(
      '[data-bs-target="#collapseYourStationSettings"]'
    );
    await expect(section).toHaveClass(/(^| )collapse show( |$)/);

    await header.click();
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    // Wait for the animation to end before checking that it stays closed.
    await expect(section).toHaveClass(/(^| )collapse( |$)/);
    await expect(section).toBeHidden();

    await header.click();
    await expect(section).toHaveClass(/(^| )collapse show( |$)/);
  });
}
