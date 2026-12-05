import { expect, test } from '@playwright/test';

test('mobile navigation and page content keep their positions while JavaScript loads', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    await scriptsReady;
    await route.continue();
  });

  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.hero h1')).toBeVisible();
    // WebKit's fonts.ready also waits for document readiness, which deferred
    // scripts intentionally block here. Load the declared faces directly.
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.fonts, (face) => face.load()));
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
    const positions = () =>
      page.evaluate(() =>
        Object.fromEntries(
          ['.site-header', '.resume-link', '.hero', '.studio-controls'].map((selector) => {
            const { x, y, width, height } = document
              .querySelector(selector)!
              .getBoundingClientRect();
            return [selector, { x, y, width, height }];
          }),
        ),
      );
    const before = await positions();
    releaseScripts();
    await expect(page.locator('html')).toHaveClass(/\bjs\b/);
    await expect(page.locator('.menu-toggle')).toBeVisible();
    const after = await positions();
    for (const selector of Object.keys(before)) {
      for (const coordinate of ['x', 'y', 'width', 'height'] as const) {
        expect(
          Math.abs(after[selector][coordinate] - before[selector][coordinate]),
          `${selector} ${coordinate}`,
        ).toBeLessThanOrEqual(1);
      }
    }
  } finally {
    releaseScripts();
    await page.unrouteAll({ behavior: 'wait' });
  }
});
