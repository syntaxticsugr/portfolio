import { expect, test } from '@playwright/test';
import content from '../../src/content/site.json' with { type: 'json' };
import { stubDrivePreview } from './drive-preview';

test.use({ reducedMotion: 'reduce', viewport: { width: 320, height: 900 } });

test('narrow pages retain all content when text is enlarged to 200%', async ({ context, page }) => {
  await stubDrivePreview(context);
  for (const { path } of Object.values(content.seo.pages)) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/\bjs\b/);
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });

    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
        message: `${path} should reflow enlarged text without horizontal scrolling`,
      })
      .toBeLessThanOrEqual(1);

    if (path === '/') {
      const symbolsOverlapText = await page
        .locator('.approach-steps article')
        .evaluateAll((articles) =>
          articles.some((article) => {
            const symbol = article.querySelector('.process-symbol');
            const heading = article.querySelector('h3');
            if (!symbol || !heading) return true;
            const range = document.createRange();
            range.selectNodeContents(symbol);
            const symbolRight = Math.max(
              symbol.getBoundingClientRect().right,
              ...Array.from(range.getClientRects(), (rect) => rect.right),
            );
            return symbolRight >= heading.getBoundingClientRect().left;
          }),
        );
      expect(symbolsOverlapText, 'Approach symbols should not overlap enlarged headings').toBe(
        false,
      );
    }
  }
});
