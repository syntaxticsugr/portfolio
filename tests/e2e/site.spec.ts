import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import content from '../../src/content/site.json' with { type: 'json' };

test.use({ reducedMotion: 'reduce' });

type PageKey = keyof typeof content.seo.pages;
const format = (text: string) => text.replace(/\{name\}/g, content.shared.identity.name);
const headingText = (heading: { text: string; accent: string; suffix?: string }) =>
  `${heading.text}${heading.accent}${heading.suffix ?? ''}`.replace(/\s+/g, ' ');

async function ready(page: Page) {
  await expect(page.locator('html')).toHaveClass(/\bjs\b/);
  await page.evaluate(() => document.fonts.ready);
}

async function expectMetadata(page: Page, key: PageKey) {
  const copy = key === 'vediq' || key === 'heytheo' ? content.caseStudies[key] : content[key];
  await expect(page).toHaveTitle(format(copy.pageTitle));
  // The URL API normalizes the equivalent bare-origin and trailing-slash forms.
  await expect
    .poll(() =>
      page.locator('link[rel="canonical"]').evaluate((link) => (link as HTMLLinkElement).href),
    )
    .toBe(new URL(`${content.seo.origin}${content.seo.pages[key].path}`).href);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    format(copy.description),
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    key === 'print' ? 'noindex, follow' : 'index, follow, max-image-preview:large',
  );
}

async function expectDividerAtHeader(page: Page, section: string) {
  await expect
    .poll(async () =>
      page.evaluate((id) => {
        const header = document.querySelector('.site-header')!.getBoundingClientRect();
        return Math.abs(document.getElementById(id)!.getBoundingClientRect().top - header.bottom);
      }, section),
    )
    .toBeLessThanOrEqual(1);
}

test('navigation lands each divider immediately below the header', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expectMetadata(page, 'home');
  for (const section of ['work', 'approach', 'contact']) {
    const link = page.locator(`#primary-nav a[href="#${section}"]`);
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'location');
    await expectDividerAtHeader(page, section);
  }
});

test('responsive navigation preserves keyboard order and focus', async ({ page, browserName }) => {
  // macOS WebKit uses Option+Tab to include links in keyboard navigation.
  const tabKey = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  const menu = page.getByRole('button', { name: content.shared.navigation.menuLabel });
  const resume = page.locator('.site-header .resume-link');
  await page.locator('.site-header .wordmark').focus();
  await page.keyboard.press(tabKey);
  await expect(resume).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(menu).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press(tabKey);
  const work = page.locator('#primary-nav a').first();
  await expect(work).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(work).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(work).toBeFocused();
});

test('mobile menu stays closed when returning through browser history', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  await page.locator('.site-header .resume-link').click();
  await expect(page).toHaveURL(/\/resume$/);
  const menu = page.getByRole('button', { name: content.shared.navigation.menuLabel });
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.goForward();
  await expect(page).toHaveURL(/\/resume$/);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('product layers and process stages have independent keyboard controls', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const experience = page.locator('.studio-mode[data-mode="experience"]');
  await experience.focus();
  await page.keyboard.press('End');
  await expect(page.locator('.studio-mode[data-mode="infrastructure"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.studio-caption-current')).toContainText(
    content.home.hero.illustration.stages.infrastructure.title,
  );
  const idea = page.locator('.pb-controls [data-stage="idea"]');
  await idea.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.process-board')).toHaveAttribute('data-stage', 'idea');
  await page.keyboard.press('End');
  await expect(page.locator('.process-board')).toHaveAttribute('data-stage', 'launch');
  await expect(page.locator('.studio-mode[data-mode="infrastructure"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.studio-motion')).toBeDisabled();
});

test('project details lead to authored build notes', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const project = page.locator('.work-project').first();
  await project.locator('summary').click();
  await expect(project.locator('.work-details')).toHaveAttribute('open', '');
  await project.getByRole('link', { name: content.home.work.projects[0].caseStudyLabel }).click();
  await expect(page).toHaveURL(/\/work\/vediq$/);
  await expectMetadata(page, 'vediq');
  await expect(page.locator('.case-byline')).toContainText(content.shared.identity.name);
  await expect(
    page.getByRole('heading', { name: content.caseStudies.shared.contributionsHeading }),
  ).toBeVisible();
  await page.getByRole('link', { name: content.caseStudies.shared.backLabel }).click();
  await expect(page).toHaveURL(/\/#work$/);
  await expectDividerAtHeader(page, 'work');
});

test('résumé uses shared content and links to its separate print page', async ({ page }) => {
  await page.goto('/resume');
  await ready(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    headingText(content.resume.heading),
  );
  await expect(page.locator('.resume-tags > span')).toHaveText(
    content.resume.profile.toolkit.items,
  );
  await expect(page.locator('.toolkit-title')).toHaveText(content.resume.profile.toolkit.title);
  const theo = page.locator('[data-experience-id="heytheo"]');
  await theo.locator('summary').click();
  await expect(theo.locator('.experience-body')).toBeVisible();
  await expect(page.locator('.education-result')).toHaveText(
    content.resume.education.items.map((item) => item.result),
  );
  await page.getByRole('link', { name: content.resume.printButtonLabel }).click();
  await expect(page).toHaveURL(/\/resume-print$/);
  await expect(page.locator('.print-page')).toBeVisible();
  await expect(page.locator('.paper')).toContainText(content.print.skills.title);
  await page.getByRole('link', { name: content.print.backLabel }).click();
  await expect(page).toHaveURL(/\/resume$/);
});

test('email copy reports success', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
      configurable: true,
    }),
  );
  await page.goto('/#contact');
  await ready(page);
  await page.getByRole('button', { name: content.shared.copyEmail.ariaLabel, exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(content.shared.copyEmail.successMessage);
});

test('all pages reflow with increased text spacing on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of ['/', '/resume', '/resume-print', '/work/vediq', '/work/heytheo']) {
    await page.goto(route);
    await ready(page);
    await page.addStyleTag({
      content:
        '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}',
    });
    await expect(page.locator('main h1')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
  }
  expect(errors).toEqual([]);
});

test('exported routes navigate without reloads and restore hashes, metadata and screen styles', async ({
  page,
}) => {
  const failures: string[] = [];
  const rscRequests: string[] = [];
  const documentRequests: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  page.on('request', (request) => {
    if (request.url().includes('_rsc=') || new URL(request.url()).pathname.endsWith('.txt'))
      rscRequests.push(request.url());
  });
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    (window as Window & { portfolioNavigationMarker?: string }).portfolioNavigationMarker =
      'preserved';
  });
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.resourceType() === 'document')
      documentRequests.push(request.url());
  });

  await page.locator('.site-header .resume-link').click();
  await expect(page).toHaveURL(/\/resume$/);
  await expectMetadata(page, 'resume');
  await expect(page.locator('.site-header .resume-link')).toHaveAttribute('aria-current', 'page');
  const profileColor = await page
    .locator('.profile-card')
    .evaluate((element) => getComputedStyle(element).backgroundColor);

  await page.getByRole('link', { name: content.resume.printButtonLabel }).click();
  await expect(page).toHaveURL(/\/resume-print$/);
  await expectMetadata(page, 'print');
  await expect(page.locator('.site-header')).toHaveCount(0);
  await expect(page.locator('.paper')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe('light');

  await page.getByRole('link', { name: content.print.backLabel }).click();
  await expect(page).toHaveURL(/\/resume$/);
  await expectMetadata(page, 'resume');
  await expect(page.locator('.print-page')).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .locator('.profile-card')
        .evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(profileColor);
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe('dark');

  await page.locator('#primary-nav a[href="/#approach"]').click();
  await expect(page).toHaveURL(/\/#approach$/);
  await expectMetadata(page, 'home');
  await expectDividerAtHeader(page, 'approach');
  await expect(page.locator('#primary-nav a[href="#approach"]')).toHaveAttribute(
    'aria-current',
    'location',
  );
  await page.goBack();
  await expect(page).toHaveURL(/\/resume$/);
  await expectMetadata(page, 'resume');
  await page.goForward();
  await expect(page).toHaveURL(/\/#approach$/);
  await expectMetadata(page, 'home');
  await expectDividerAtHeader(page, 'approach');

  await expect
    .poll(() =>
      page.evaluate(
        () => (window as Window & { portfolioNavigationMarker?: string }).portfolioNavigationMarker,
      ),
    )
    .toBe('preserved');
  expect(documentRequests).toEqual([]);
  expect(rscRequests.length).toBeGreaterThan(0);
  expect(failures).toEqual([]);
});
