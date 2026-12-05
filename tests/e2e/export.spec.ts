import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import content from '../../src/content/site.json' with { type: 'json' };
import { driveFileLinks } from '../../src/lib/drive-file';
import { publicAssetPath } from '../support/assets.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(root, 'out');
const production = process.env.SITE_PREVIEW !== 'true';
const origin = new URL(content.seo.origin).origin;
const identity: Record<string, string> = {
  ...content.shared.identity,
  website: content.shared.identity.website.label,
};
const format = (text: string) =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => identity[key] ?? match);
type PageKey = keyof typeof content.seo.pages;
const pages = Object.entries(content.seo.pages).map(([key, page]) => ({
  key: key as PageKey,
  ...page,
  filename: page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`,
}));

test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

test.beforeAll(async () => {
  const robots = await readFile(resolve(output, 'robots.txt'), 'utf8');
  expect(
    /^Disallow:\s*\/$/m.test(robots),
    `Build a ${production ? 'production' : 'preview'} export before running these tests.`,
  ).toBe(!production);
});

test('export contains public assets and licenses without source or hosting files', async () => {
  const entries = await readdir(output);
  for (const forbidden of [
    'package.json',
    'src',
    'scripts',
    'tests',
    'syntaxticsugr',
    'wrangler.jsonc',
    'cloudflare',
    '_headers',
    '_redirects',
  ])
    expect(entries, `Non-public file exported: ${forbidden}`).not.toContain(forbidden);

  const assets = await readdir(resolve(output, 'assets'), { recursive: true });
  expect(
    assets.filter((file) => !file.startsWith('pdfjs/') && /\.(?:woff2?|ttf|otf)$/i.test(file)),
    'Source fonts should be published through next/font, without raw public copies.',
  ).toEqual([]);
  for (const license of ['Manrope-OFL.LICENSE', 'IBM-Plex-Mono-OFL.LICENSE']) {
    const path = `assets/licenses/${license}`;
    expect(await readFile(resolve(output, path))).toEqual(
      await readFile(resolve(root, 'public', path)),
    );
  }
});

test('generated sharing images are reachable PNGs with the expected dimensions', async ({
  request,
}) => {
  for (const image of [
    content.seo.socialImage,
    { path: '/assets/linkedin-banner.png', width: 3168, height: 792 },
  ]) {
    expect((await stat(publicAssetPath(output, image.path))).size).toBeGreaterThan(1000);
    const response = await request.get(image.path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/^image\/png/);
    const png = await response.body();
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(image.width);
    expect(png.readUInt32BE(20)).toBe(image.height);
  }
});

test('robots, sitemap and HTTP 404 match the export mode', async ({ request }) => {
  const robotsResponse = await request.get('/robots.txt');
  expect(robotsResponse.status()).toBe(200);
  expect(robotsResponse.headers()['content-type']).toMatch(/^text\/plain/);
  const robots = await robotsResponse.text();
  if (production) {
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(`Sitemap: ${origin}/sitemap.xml`);
  } else expect(robots).toContain('Disallow: /');

  const sitemapResponse = await request.get('/sitemap.xml');
  expect(sitemapResponse.status()).toBe(200);
  expect(sitemapResponse.headers()['content-type']).toMatch(/^application\/xml/);
  const sitemap = await sitemapResponse.text();
  const indexable = pages.filter((page) => page.key !== 'print');
  expect(sitemap).not.toContain('resume-print');
  expect((sitemap.match(/<url>/g) ?? []).length).toBe(production ? indexable.length : 0);
  for (const page of indexable)
    expect(sitemap.includes(`<loc>${origin}${page.path}</loc>`)).toBe(production);
  expect(
    !sitemap.includes('<lastmod>') ||
      pages.some((page) => 'lastmod' in page && Boolean(page.lastmod)),
    'Modification dates must come from content, not the build time.',
  ).toBe(true);

  const missing = await request.get('/this-route-does-not-exist');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain(content.notFound.heading);
});

for (const route of pages) {
  test(`${route.path} exports metadata, structured data and usable content without JavaScript`, async ({
    page,
  }) => {
    const study =
      route.key === 'vediq' || route.key === 'heytheo' ? content.caseStudies[route.key] : undefined;
    const copy =
      route.key === 'vediq' || route.key === 'heytheo'
        ? content.caseStudies[route.key]
        : content[route.key];
    const preview = study
      ? content.home.work.projects.find((project) => project.id === study.project)?.preview
      : undefined;
    if (study) expect(preview, 'A project overview needs its product preview.').toBeDefined();
    if (preview)
      expect((await stat(publicAssetPath(output, preview.image))).size).toBeGreaterThan(0);
    const expectedImage = new URL(preview?.image ?? content.seo.socialImage.path, `${origin}/`)
      .href;
    expect(await readFile(resolve(output, route.filename), 'utf8')).toContain('<h1');

    const failures: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
    });
    const response = await page.goto(route.path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    // Poll from the test runner: Firefox can leave fonts.ready pending with scripts disabled.
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(format(copy.pageTitle));
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    expect(new URL((await canonical.getAttribute('href'))!, `${origin}/`).href).toBe(
      new URL(route.path, `${origin}/`).href,
    );
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      format(copy.description),
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      expectedImage,
    );
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      'content',
      preview?.alt ?? content.seo.socialImage.alt,
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      expectedImage,
    );
    const directives = new Set(
      (await page.locator('meta[name="robots"]').getAttribute('content'))
        ?.split(',')
        .map((value) => value.trim()),
    );
    expect(directives.has(production && route.key !== 'print' ? 'index' : 'noindex')).toBe(true);
    expect(directives.has(production ? 'follow' : 'nofollow')).toBe(true);

    const schema = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? 'null')));
    expect(schema).toHaveLength(1);
    const graph: Record<string, unknown>[] = schema[0]['@graph'];
    const person = graph.find((node) => node['@type'] === 'Person');
    const webpage = graph.find(
      (node) => node['@type'] === (route.key === 'resume' ? 'ProfilePage' : 'WebPage'),
    );
    const article = graph.find((node) => node['@type'] === 'Article');
    expect(person).toMatchObject({
      name: identity.name,
      knowsAbout: content.resume.profile.toolkit.items,
    });
    expect(webpage).toBeDefined();
    if (route.key === 'home' || route.key === 'resume')
      expect(webpage?.mainEntity).toEqual({ '@id': person?.['@id'] });
    if (preview) {
      const image = {
        '@type': 'ImageObject',
        url: expectedImage,
        width: preview.width,
        height: preview.height,
      };
      expect(webpage?.primaryImageOfPage).toEqual(image);
      expect(article).toMatchObject({
        image,
        author: { '@id': person?.['@id'] },
        mainEntityOfPage: { '@id': webpage?.['@id'] },
      });
      const visibleImage = await page.locator('.case-preview img').getAttribute('src');
      expect(new URL(visibleImage!, `${origin}/`).href).toBe(expectedImage);
    } else {
      expect(webpage?.primaryImageOfPage).toBeUndefined();
      expect(article).toBeUndefined();
    }

    const state = await page.evaluate(() => ({
      text: document.querySelector('main')!.innerText,
      jsClass: document.documentElement.classList.contains('js'),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      brokenImages: Array.from(document.images)
        .filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.src),
      fonts: Array.from(document.fonts)
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
      fontURLs: performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => /\.(?:woff2?|ttf|otf)(?:\?|$)/i.test(url)),
    }));
    expect(state.jsClass).toBe(false);
    expect(state.overflow).toBe(false);
    expect(state.brokenImages).toEqual([]);
    expect(failures).toEqual([]);
    expect(state.fonts.some((family) => /manrope/i.test(family))).toBe(true);
    if (route.key === 'home')
      expect(state.fonts.some((family) => /plexMono/i.test(family))).toBe(true);
    expect(state.fontURLs.length).toBeGreaterThan(0);
    expect(
      state.fontURLs.every((url) => new URL(url).pathname.startsWith('/_next/static/media/')),
    ).toBe(true);
    if (route.key !== 'print') {
      expect(state.text.length).toBeGreaterThan(250);
      await expect(page.locator('.main-nav')).toBeVisible();
    }

    if (route.key === 'home') {
      const projects = content.home.work.projects.filter((project) => project.caseStudy);
      const links = page.locator('.work-overview-link');
      await expect(links).toHaveCount(projects.length);
      for (const [index, project] of projects.entries()) {
        await expect(links.nth(index)).toBeVisible();
        await expect(links.nth(index)).toHaveAttribute(
          'href',
          content.seo.pages[project.caseStudy as PageKey].path,
        );
      }
      await links.first().click();
      await expect(page).toHaveURL(content.seo.pages[projects[0].caseStudy as PageKey].path);
      await expect(page.locator('.case-contribution').first()).toBeVisible();
    } else if (route.key === 'resume') {
      expect(state.text).toContain(content.resume.profile.toolkit.title);
      await expect(page.locator('.resume-tags > span')).toHaveText(
        content.resume.profile.toolkit.items,
      );
      for (const education of content.resume.education.items) {
        expect(state.text).toContain(education.course);
        expect(state.text).toContain(education.result);
      }
    } else if (route.key === 'print') {
      const document = driveFileLinks(content.print.document.url);
      expect(state.text).toContain(content.print.document.description);
      await expect(page.locator('.pdf-viewer')).toBeHidden();
      await expect(page.locator('iframe')).toHaveCount(0);
      const print = page.getByRole('link', { name: content.print.printLabel, exact: true });
      await expect(print).toBeVisible();
      await expect(print).toHaveAttribute('href', document.viewUrl);
      await expect(print).toHaveAttribute('target', '_blank');
      const fallback = page.locator('.print-fallback');
      await expect(fallback).toBeVisible();
      await expect(fallback).toContainText(content.print.document.fallbackText);
      await expect(
        fallback.getByRole('link', { name: content.print.document.linkLabel, exact: true }),
      ).toHaveAttribute('href', document.viewUrl);
    } else {
      expect(state.text).toContain(content.caseStudies.shared.authorLabel);
      expect(state.text).toContain(content.shared.identity.name);
    }
  });
}
