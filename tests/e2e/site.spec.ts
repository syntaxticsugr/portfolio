import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import content from '../../src/content/site.json' with { type: 'json' };
import { resumeDocument, stubDrivePreview } from './drive-preview';
import { resumePdfFixture } from '../fixtures/resume-pdf.mjs';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context }) => stubDrivePreview(context));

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

async function expectTimelineContent(
  timeline: Locator,
  stages: readonly { label: string; dates: string; current: boolean }[],
) {
  await expect(timeline).toBeVisible();
  await expect(timeline).toHaveAttribute('aria-label', content.resume.experience.timelineLabel);
  await expect(timeline.locator('.experience-stage-label')).toHaveText(
    stages.map((stage) => stage.label),
  );
  await expect(timeline.locator('.experience-stage-dates')).toHaveText(
    stages.map((stage) => stage.dates),
  );
  await expect(timeline.locator('[data-current] .experience-stage-label')).toHaveText(
    stages.filter((stage) => stage.current).map((stage) => stage.label),
  );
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

test('homepage project links open authored overviews directly', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await ready(page);
  for (const key of ['vediq', 'heytheo'] as const) {
    await expect(page.locator('#work details, #work summary')).toHaveCount(0);
    const project = content.home.work.projects.find((item) => item.caseStudy === key)!;
    const overview = page.getByRole('link', {
      name: `${project.caseStudyLabel} — ${content.companies[key].name}`,
      exact: true,
    });
    await expect(overview).toHaveAttribute('href', content.seo.pages[key].path);
    if (key === 'vediq') {
      await overview.focus();
      await expect(overview).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await overview.click();
    }
    await expect(page).toHaveURL(new RegExp(`/work/${key}$`));
    await expectMetadata(page, key);
    const previewFooter = page.locator('.case-preview-footer');
    const previewLabel = previewFooter.locator('.case-preview-label');
    await expect(previewLabel).toHaveText(project.preview.caption);
    const publicLink = previewFooter.getByRole('link', {
      name: content.caseStudies.shared.publicLinkLabel,
    });
    await expect(publicLink).toHaveAttribute('href', content.companies[key].url);
    await expect(publicLink).toHaveAttribute('target', '_blank');
    await expect(publicLink).toBeVisible();
    const footerBounds = await previewFooter.boundingBox();
    const labelBounds = await previewLabel.boundingBox();
    const publicLinkBounds = await publicLink.boundingBox();
    expect(Math.abs(labelBounds!.x - footerBounds!.x)).toBeLessThanOrEqual(1);
    expect(publicLinkBounds!.x).toBeGreaterThan(labelBounds!.x + labelBounds!.width);
    expect(
      Math.abs(
        publicLinkBounds!.x + publicLinkBounds!.width - footerBounds!.x - footerBounds!.width,
      ),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(
        labelBounds!.y +
          labelBounds!.height / 2 -
          publicLinkBounds!.y -
          publicLinkBounds!.height / 2,
      ),
    ).toBeLessThanOrEqual(1);
    const previewPadding = await page.locator('.case-preview').evaluate((card) => {
      const style = getComputedStyle(card);
      return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft];
    });
    expect(new Set(previewPadding).size).toBe(1);
    expect(parseFloat(previewPadding[0])).toBeGreaterThan(0);
    const sidebar = page.locator('.case-role');
    const roleHeading = sidebar.getByRole('heading', {
      name: content.caseStudies.shared.roleLabel,
    });
    await expect(roleHeading).toBeVisible();
    const experience = content.resume.experience.items.find((item) => item.company === key)!;
    const timeline = sidebar.locator('.case-timeline');
    await expectTimelineContent(timeline, experience.timeline);
    const stageBounds = await timeline.locator('.experience-stage').evaluateAll((stages) =>
      stages.map((stage) => {
        const { left, top, bottom } = stage.getBoundingClientRect();
        return { left, top, bottom };
      }),
    );
    for (let index = 1; index < stageBounds.length; index += 1) {
      expect(Math.abs(stageBounds[index].left - stageBounds[index - 1].left)).toBeLessThanOrEqual(
        1,
      );
      expect(stageBounds[index].top).toBeGreaterThan(stageBounds[index - 1].top);
      // Browsers can round adjacent fractional bounds differently by a subpixel.
      expect(stageBounds[index].top).toBeGreaterThanOrEqual(stageBounds[index - 1].bottom - 1);
    }
    await expect(page.locator('.case-byline')).toContainText(content.shared.identity.name);
    await expect(
      page.getByRole('heading', { name: content.caseStudies.shared.contributionsHeading }),
    ).toBeVisible();
    await expect(page.locator('.case-contribution h3')).toHaveText(
      project.details.map((part) => part.heading),
    );
    await expect(page.locator('.case-contribution li')).toHaveText(
      project.details.flatMap((part) => part.items),
    );
    await page.getByRole('link', { name: content.caseStudies.shared.backLabel }).click();
    await expect(page).toHaveURL(/\/#work$/);
    await expectDividerAtHeader(page, 'work');

    const preview = page.getByRole('link', { name: project.preview.linkLabel, exact: true });
    await expect(preview).toHaveAttribute('href', content.seo.pages[key].path);
    await expect.poll(() => preview.getAttribute('target')).toBeNull();
    const openPages = page.context().pages().length;
    if (key === 'vediq') {
      await preview.focus();
      await expect(preview).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      // The outer card's padding must navigate too, not only the preview image.
      await preview.click({ position: { x: 16, y: 16 } });
    }
    await expect(page).toHaveURL(new RegExp(`/work/${key}$`));
    expect(page.context().pages()).toHaveLength(openPages);
    await page.getByRole('link', { name: content.caseStudies.shared.backLabel }).click();
    await expect(page).toHaveURL(/\/#work$/);
    await expectDividerAtHeader(page, 'work');
  }
  expect(failures).toEqual([]);
});

test('résumé uses shared content and opens its live PDF with an external print link', async ({
  page,
}) => {
  await page.goto('/resume');
  await ready(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    headingText(content.resume.heading),
  );
  await expect(page.locator('.resume-tags > span')).toHaveText(
    content.resume.profile.toolkit.items,
  );
  await expect(page.locator('.toolkit-title')).toHaveText(content.resume.profile.toolkit.title);
  for (const experience of content.resume.experience.items) {
    const item = page.locator(`[data-experience-id="${experience.id}"]`);
    if ((await item.getAttribute('open')) === null) await item.locator('summary').click();
    await expect(item.locator('.experience-body')).toBeVisible();
    await expectTimelineContent(item.locator('.experience-timeline'), experience.timeline);
  }
  await expect(page.locator('.education-result')).toHaveText(
    content.resume.education.items.map((item) => item.result),
  );
  await page.getByRole('link', { name: content.resume.printButtonLabel }).click();
  await expect(page).toHaveURL(/\/resume-print$/);
  await expect(page.locator('.print-page')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    headingText(content.print.heading),
  );
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('.pdf-viewer')).toHaveAttribute(
    'aria-label',
    content.print.document.title,
  );
  await expect(page.locator('.pdf-page')).toHaveCount(2);
  await expect(
    page.locator('.pdf-text-layer').getByText('Local PDF preview fixture'),
  ).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  const openPdf = page.getByRole('link', { name: content.print.printLabel, exact: true });
  await expect(openPdf).toHaveAttribute('href', resumeDocument.viewUrl);
  await expect(openPdf).toHaveAttribute('target', '_blank');
  const popup = page.waitForEvent('popup');
  await openPdf.click();
  const drive = await popup;
  await expect(drive).toHaveURL(resumeDocument.viewUrl);
  await drive.close();
  await page.getByRole('link', { name: content.print.backLabel }).click();
  await expect(page).toHaveURL(/\/resume$/);
});

test('PDF loading stays visible until the document is ready', async ({ context, page }) => {
  await page.addInitScript(() => {
    const originalFetch = window.fetch;
    const requests: (RequestCache | undefined)[] = [];
    Object.defineProperty(window, '__pdfRequestCaches', { value: requests });
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url, location.href).pathname === '/api/resume.pdf')
        requests.push(init?.cache ?? (input instanceof Request ? input.cache : undefined));
      return originalFetch(input, init);
    };
  });
  let release!: () => void;
  let requested = false;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route(
    (url) => url.pathname === '/api/resume.pdf',
    async (route) => {
      requested = true;
      await gate;
      await route.fulfill({
        contentType: 'application/pdf',
        body: Buffer.from(resumePdfFixture()),
      });
    },
  );
  try {
    await page.goto('/resume-print');
    await ready(page);
    await expect.poll(() => requested).toBe(true);
    await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'loading');
    await expect(page.locator('.pdf-loading')).toHaveAttribute('role', 'status');
    await expect(page.locator('.pdf-loading')).toContainText(content.print.viewer.loadingLabel);
    await expect(page.locator('.pdf-loading')).toContainText(
      content.print.viewer.loadingDescription,
    );
    const titleBarOffset = await page.locator('.pdf-skeleton').evaluate((skeleton) => {
      const container = skeleton.getBoundingClientRect();
      const title = skeleton.firstElementChild!.getBoundingClientRect();
      return Math.abs(title.left + title.width / 2 - (container.left + container.width / 2));
    });
    expect(titleBarOffset, 'The skeleton title should be centered').toBeLessThanOrEqual(1);
    const cacheModes = await page.evaluate(
      () => (window as unknown as { __pdfRequestCaches: string[] }).__pdfRequestCaches,
    );
    expect(cacheModes.length).toBeGreaterThan(0);
    expect(cacheModes.every((mode) => mode === 'no-store')).toBe(true);
    await expect(
      page.getByRole('button', { name: content.print.viewer.zoomInLabel }),
    ).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('.pdf-loading')).toHaveCount(0);
  await expect(
    page.locator('.pdf-text-layer').getByText('Local PDF preview fixture'),
  ).toBeVisible();
});

test('PDF failures keep the Drive link usable and retry loads the document', async ({
  context,
  page,
}) => {
  let unavailable = true;
  await context.route(
    (url) => url.pathname === '/api/resume.pdf',
    (route) =>
      unavailable
        ? route.fulfill({
            status: 502,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'The résumé is temporarily unavailable.' }),
          })
        : route.fulfill({ contentType: 'application/pdf', body: Buffer.from(resumePdfFixture()) }),
  );
  await page.goto('/resume-print');
  await ready(page);
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('.pdf-error')).toHaveAttribute('role', 'alert');
  await expect(page.locator('.pdf-error')).toContainText(content.print.viewer.errorTitle);
  await expect(page.locator('.pdf-loading')).toHaveCount(0);
  const fallback = page.locator('.print-fallback');
  await expect(fallback).toBeVisible();
  await expect(fallback).toContainText(content.print.document.fallbackText);
  await expect(
    fallback.getByRole('link', { name: content.print.document.linkLabel, exact: true }),
  ).toHaveAttribute('href', resumeDocument.viewUrl);
  await expect(page.getByRole('link', { name: content.print.backLabel })).toBeVisible();
  unavailable = false;
  await page.getByRole('button', { name: content.print.viewer.retryLabel }).click();
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('.pdf-error')).toHaveCount(0);
  await expect(page.locator('.pdf-page')).toHaveCount(2);
  await expect(page.locator('.pdf-text-layer').getByText('Second résumé page')).toBeVisible();
});

test('PDF zoom grows the website, while text and links remain accessible across all pages', async ({
  context,
  page,
}) => {
  await context.route('https://example.com/', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PDF link destination</title></head><body>PDF link destination</body></html>',
    }),
  );
  await page.goto('/resume-print');
  await ready(page);
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('.pdf-page')).toHaveCount(2);
  await expect(page.locator('.pdf-text-layer').getByText('Second résumé page')).toBeVisible();
  const sheet = page.locator('.pdf-sheet').first();
  const dimensions = () =>
    sheet.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      documentHeight: document.documentElement.scrollHeight,
    }));
  const zoomIn = page.getByRole('button', { name: content.print.viewer.zoomInLabel });
  const fit = page.getByRole('button', { name: content.print.viewer.resetZoomLabel });
  await expect(fit).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(async () => {
      const available = await page.locator('.pdf-viewer').evaluate((viewer) => viewer.clientWidth);
      return Math.abs((await dimensions()).width - available);
    })
    .toBeLessThanOrEqual(1);
  const initial = await dimensions();
  for (let zoom = 175; zoom <= 250; zoom += 25) {
    await zoomIn.click();
    await expect(page.locator('.pdf-toolbar output')).toHaveText(`${zoom}%`);
  }
  await expect.poll(async () => (await dimensions()).width).toBeGreaterThan(initial.width * 1.45);
  await expect.poll(async () => (await dimensions()).height).toBeGreaterThan(initial.height * 1.45);
  await expect
    .poll(async () => (await dimensions()).documentHeight)
    .toBeGreaterThan(initial.documentHeight + initial.height * 0.8);
  await expect(page.locator('.pdf-sheet[data-rendering]')).toHaveCount(0);

  const text = page.locator('.pdf-text-layer').getByText('Local PDF preview fixture');
  const selection = await text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return { text: selection?.toString(), userSelect: getComputedStyle(element).userSelect };
  });
  expect(selection.text).toBe('Local PDF preview fixture');
  expect(selection.userSelect).not.toBe('none');
  await page.evaluate(() => window.getSelection()?.removeAllRanges());

  await sheet.hover({ position: { x: 200, y: 200 } });
  const scrollBefore = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrollBefore + 100);
  const nestedScrollers = await page.locator('.pdf-viewer').evaluate(
    (viewer) =>
      [viewer, ...viewer.querySelectorAll('*')].filter((element) => {
        const style = getComputedStyle(element);
        return (
          /auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1
        );
      }).length,
  );
  expect(nestedScrollers).toBe(0);

  const link = page.locator('.pdf-annotations a[href="https://example.com/"]');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await link.focus();
  await expect(link).toBeFocused();
  const popup = page.waitForEvent('popup');
  await page.keyboard.press('Enter');
  const destination = await popup;
  await expect(destination).toHaveURL('https://example.com/');
  await destination.close();
  await fit.click();
  await expect(fit).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(async () => {
      const available = await page.locator('.pdf-viewer').evaluate((viewer) => viewer.clientWidth);
      return Math.abs((await dimensions()).width - available);
    })
    .toBeLessThanOrEqual(1);
  expect(Math.abs((await dimensions()).width - initial.width)).toBeLessThanOrEqual(1);
});

test('PDF stays centered through 500% zoom and fit follows the available width', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 2558, height: 1100 });
  await page.goto('/resume-print');
  await ready(page);
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  const sheet = page.locator('.pdf-sheet').first();
  const zoomIn = page.getByRole('button', { name: content.print.viewer.zoomInLabel });
  const fit = page.getByRole('button', { name: content.print.viewer.resetZoomLabel });
  const bounds = () =>
    sheet.evaluate((element) => {
      const rectangle = element.getBoundingClientRect();
      return {
        left: rectangle.left,
        right: rectangle.right,
        width: rectangle.width,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
  const expectCentered = async () => {
    await expect
      .poll(async () => {
        const box = await bounds();
        return Math.abs((box.left + box.right - box.viewportWidth) / 2);
      })
      .toBeLessThanOrEqual(2);
  };
  const expectFit = async () => {
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => {
        const available = await page
          .locator('.pdf-viewer')
          .evaluate((viewer) => viewer.clientWidth);
        return Math.abs((await bounds()).width - available);
      })
      .toBeLessThanOrEqual(1);
    await expect.poll(() => page.evaluate(() => scrollX)).toBe(0);
    await expectCentered();
  };
  await expectFit();
  let widthAt200Percent = 0;
  for (let zoom = 175; zoom <= 500; zoom += 25) {
    await zoomIn.click();
    await expect(page.locator('.pdf-toolbar output')).toHaveText(`${zoom}%`);
    await expectCentered();
    if (zoom === 200) {
      widthAt200Percent = (await bounds()).width;
      // This catches overflow of the 1328px site shell even before viewport overflow starts.
      expect((await bounds()).width).toBeGreaterThan(
        await page.locator('.pdf-viewer').evaluate((viewer) => viewer.clientWidth),
      );
      expect((await bounds()).width).toBeLessThan((await bounds()).viewportWidth);
    }
  }
  await expect(zoomIn).toBeDisabled();
  await expect(page.locator('.pdf-sheet[data-rendering]')).toHaveCount(0);
  expect((await bounds()).width).toBe(widthAt200Percent * 2.5);

  await page.evaluate(() => window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' }));
  await expect.poll(async () => (await bounds()).left).toBeGreaterThanOrEqual(0);
  await page.evaluate(() =>
    window.scrollTo({
      left: document.documentElement.scrollWidth,
      top: scrollY,
      behavior: 'instant',
    }),
  );
  await expect
    .poll(async () => {
      const box = await bounds();
      return box.right - box.viewportWidth;
    })
    .toBeLessThanOrEqual(1);

  await fit.click();
  await expectFit();
  await expect(page.locator('.pdf-toolbar output')).not.toHaveText('100%');
  await page.setViewportSize({ width: 390, height: 844 });
  await expectFit();
  for (let zoom = 125; zoom <= 225; zoom += 25) {
    await zoomIn.click();
    await expect(page.locator('.pdf-toolbar output')).toHaveText(`${zoom}%`);
    await expectCentered();
  }
  const innerScrollers = await page.locator('.pdf-viewer').evaluate(
    (viewer) =>
      [viewer, ...viewer.querySelectorAll('*')].filter((element) => {
        const style = getComputedStyle(element);
        return (
          (/auto|scroll/.test(style.overflowY) &&
            element.scrollHeight > element.clientHeight + 1) ||
          (/auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1)
        );
      }).length,
  );
  expect(innerScrollers).toBe(0);
  await fit.click();
  await expectFit();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expectFit();
  for (let zoom = 175; zoom <= 500; zoom += 25) {
    await zoomIn.click();
    await expect(page.locator('.pdf-toolbar output')).toHaveText(`${zoom}%`);
  }
  await expectCentered();
  await page.getByRole('link', { name: content.print.backLabel }).click();
  await expect(page).toHaveURL(/\/resume$/);
  await expect(page.locator('.print-page')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollX)).toBe(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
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
    if (
      request.isNavigationRequest() &&
      request.resourceType() === 'document' &&
      request.frame() === page.mainFrame()
    )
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
  await expect(page.locator('.print-document')).toBeVisible();
  await expect(page.locator('.pdf-viewer')).toHaveAttribute('data-state', 'ready');
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe('dark');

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
