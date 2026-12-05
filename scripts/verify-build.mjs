import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, PAGES, readContent, publicAssetPath, serve, launchBrowser } from './build-utils.mjs';
import { driveFileLinks } from '../src/lib/drive-file.ts';
import { resumePdfFixture } from '../tests/fixtures/resume-pdf.mjs';

const content = await readContent();
const output = resolve(ROOT, 'out');
const args = process.argv.slice(2);
if (
  args.length &&
  (args.length !== 2 || args[0] !== '--mode' || !['production', 'preview'].includes(args[1]))
)
  throw new Error('Usage: node scripts/verify-build.mjs [--mode production|preview]');
const mode = args[1] || 'production';
const production = mode === 'production';
const exportedRobots = await readFile(resolve(output, 'robots.txt'), 'utf8');
assert.equal(
  /^Disallow:\s*\/$/m.test(exportedRobots),
  !production,
  `Expected a ${mode} export; build it before verifying.`,
);
const origin = new URL(content.seo.origin).origin;
const identity = { ...content.shared.identity, website: content.shared.identity.website.label };
const format = (text) => text.replace(/\{(\w+)\}/g, (match, key) => identity[key] ?? match);
const socialImage = new URL(content.seo.socialImage.path, `${origin}/`).href;
const resumeDocument = driveFileLinks(content.print.document.url);

async function verifyPdfViewer(page, enhanced = false) {
  assert.equal(await page.locator('iframe').count(), 0, 'The PDF must render in the page');
  if (enhanced) {
    await page.locator('.pdf-page canvas').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.pdf-page').count(), 2, 'Every PDF page must render');
    await page
      .locator('.pdf-text-layer')
      .getByText('Local PDF preview fixture', { exact: true })
      .waitFor({ state: 'visible' });
  } else
    assert(!(await page.locator('.pdf-viewer').isVisible()), 'No-JS must not show endless loading');
  const open = page.getByRole('link', { name: content.print.printLabel, exact: true });
  assert(await open.isVisible(), 'The external print link must be visible');
  assert.equal(await open.getAttribute('href'), resumeDocument.viewUrl);
  assert.equal(await open.getAttribute('target'), '_blank');
  const fallback = page.locator('.print-fallback');
  assert(await fallback.isVisible(), 'The Drive fallback must remain available');
  assert((await fallback.innerText()).includes(content.print.document.fallbackText));
  assert.equal(
    await fallback
      .getByRole('link', { name: content.print.document.linkLabel, exact: true })
      .getAttribute('href'),
    resumeDocument.viewUrl,
  );
}

const server = await serve(output, { built: true });
let browser;
try {
  const entries = await readdir(output);
  for (const forbidden of [
    'preview',
    'EDIT-CONTENT.txt',
    'build.mjs',
    'package.json',
    'check-content.mjs',
    'social-card.html',
    'social-card.js',
    'src',
    'scripts',
    'content.js',
    'content-renderer.js',
    'site.js',
  ])
    assert(!entries.includes(forbidden), `Non-public file published: ${forbidden}`);
  for (const forbidden of ['wrangler.jsonc', 'cloudflare', '_headers', '_redirects'])
    assert(
      !entries.includes(forbidden),
      `Hosting configuration should not be generated: ${forbidden}`,
    );
  const publicAssets = await readdir(resolve(output, 'assets'), { recursive: true });
  assert(
    !publicAssets.some((file) => !file.startsWith('pdfjs/') && /\.(?:woff2?|ttf|otf)$/i.test(file)),
    'Source fonts must only be published through next/font, without raw public copies',
  );
  for (const license of ['Manrope-OFL.LICENSE', 'IBM-Plex-Mono-OFL.LICENSE']) {
    const path = `assets/licenses/${license}`;
    assert.deepEqual(
      await readFile(resolve(output, path)),
      await readFile(resolve(ROOT, 'public', path)),
      `Font license must accompany the exported site: ${license}`,
    );
  }
  assert(
    (await stat(publicAssetPath(output, content.seo.socialImage.path))).size > 1000,
    'Sharing image was not generated',
  );
  const socialResponse = await fetch(new URL(content.seo.socialImage.path, `${server.origin}/`));
  assert.equal(socialResponse.status, 200, 'Generated social image must be publicly reachable');
  assert(socialResponse.headers.get('content-type').startsWith('image/png'));
  const socialPng = Buffer.from(await socialResponse.arrayBuffer());
  assert.equal(
    socialPng.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    'Social image must be a PNG, not an HTML fallback',
  );
  assert.equal(socialPng.readUInt32BE(16), content.seo.socialImage.width);
  assert.equal(socialPng.readUInt32BE(20), content.seo.socialImage.height);
  const robotsResponse = await fetch(`${server.origin}/robots.txt`);
  assert(robotsResponse.headers.get('content-type').startsWith('text/plain'));
  const robots = await robotsResponse.text();
  assert(
    production
      ? robots.includes('Allow: /') && robots.includes('Sitemap: ')
      : robots.includes('Disallow: /'),
  );
  const sitemapResponse = await fetch(`${server.origin}/sitemap.xml`);
  assert(sitemapResponse.headers.get('content-type').startsWith('application/xml'));
  const sitemap = await sitemapResponse.text();
  assert(!sitemap.includes('resume-print'), 'Print utility should not be in sitemap');
  const indexablePages = PAGES.filter((page) => page.key !== 'print');
  assert.equal((sitemap.match(/<url>/g) || []).length, production ? indexablePages.length : 0);
  for (const page of indexablePages)
    assert.equal(
      sitemap.includes(`<loc>${origin}${page.path}</loc>`),
      production,
      `Sitemap entry for ${page.path}`,
    );
  assert(
    !sitemap.includes('<lastmod>') || PAGES.some((page) => content.seo.pages[page.key]?.lastmod),
    'Do not invent modification dates',
  );
  const missing = await fetch(`${server.origin}/this-route-does-not-exist`);
  assert.equal(missing.status, 404);
  assert((await missing.text()).includes(content.notFound.heading));
  browser = await launchBrowser();
  const noJS = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const enhanced = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  // Exercise real PDF rendering while keeping network failures deterministic.
  for (const context of [noJS, enhanced])
    await context.route(
      (url) => url.pathname === '/api/resume.pdf',
      (route) =>
        route.fulfill({
          contentType: 'application/pdf',
          body: Buffer.from(resumePdfFixture()),
        }),
    );
  for (const page of PAGES) {
    const copy = content[page.key] || content.caseStudies[page.key];
    const study = content.caseStudies[page.key];
    const preview = study
      ? content.home.work.projects.find((project) => project.id === study.project)?.preview
      : undefined;
    if (study) assert(preview, `${page.key}: missing product preview`);
    if (preview)
      assert(
        (await stat(publicAssetPath(output, preview.image))).size > 0,
        `${page.key}: missing exported product preview`,
      );
    const expectedImage = preview ? new URL(preview.image, `${origin}/`).href : socialImage;
    const source = await readFile(resolve(output, page.output), 'utf8');
    assert(source.includes('<h1'), `${page.key} lacks an initial H1`);
    const tab = await noJS.newPage();
    const errors = [];
    tab.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    const response = await tab.goto(server.origin + page.path, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200);
    const state = await tab.evaluate(() => ({
      title: document.title,
      h1: document.querySelectorAll('h1').length,
      text: document.querySelector('main').innerText,
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      robots: document.querySelector('meta[name="robots"]')?.content,
      schema: [...document.querySelectorAll('script[type="application/ld+json"]')].map((script) =>
        JSON.parse(script.textContent),
      ),
      descriptions: document.querySelectorAll('meta[name="description"]').length,
      description: document.querySelector('meta[name="description"]')?.content,
      og: document.querySelector('meta[property="og:image"]')?.content,
      ogAlt: document.querySelector('meta[property="og:image:alt"]')?.content,
      twitter: document.querySelector('meta[name="twitter:image"]')?.content,
      articlePreview: document.querySelector('.case-preview img')?.getAttribute('src'),
      toolkit: [...document.querySelectorAll('.resume-tags > span')].map(
        (item) => item.textContent,
      ),
      brokenImages: [...document.images]
        .filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.src),
      jsClass: document.documentElement.classList.contains('js'),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      navVisible:
        !document.querySelector('.main-nav') ||
        !!document.querySelector('.main-nav').getBoundingClientRect().height,
    }));
    assert.equal(state.h1, 1, `${page.key}: expected one H1`);
    if (page.key === 'print') {
      assert.equal(
        (await tab.locator('h1').innerText()).replace(/\s+/g, ' '),
        `${content.print.heading.text}${content.print.heading.accent}${content.print.heading.suffix ?? ''}`.replace(
          /\s+/g,
          ' ',
        ),
      );
      assert(state.text.includes(content.print.document.description));
      await verifyPdfViewer(tab);
    } else assert(state.text.length > 250, `${page.key}: useful text missing without JavaScript`);
    assert.equal(state.canonical, origin + page.path);
    assert.equal(state.title, format(copy.pageTitle));
    assert.equal(state.descriptions, 1);
    assert.equal(state.description, format(copy.description));
    assert.equal(state.og, expectedImage);
    assert.equal(state.ogAlt, preview?.alt ?? content.seo.socialImage.alt);
    assert.equal(state.twitter, expectedImage);
    assert.equal(state.schema.length, 1);
    const graph = state.schema[0]['@graph'];
    const person = graph.find((node) => node['@type'] === 'Person');
    const webpage = graph.find(
      (node) => node['@type'] === (page.key === 'resume' ? 'ProfilePage' : 'WebPage'),
    );
    const article = graph.find((node) => node['@type'] === 'Article');
    assert(person);
    assert(webpage, `${page.key}: missing page entity`);
    assert.equal(person.name, identity.name);
    assert.deepEqual(person.knowsAbout, content.resume.profile.toolkit.items);
    if (['home', 'resume'].includes(page.key))
      assert.equal(webpage.mainEntity['@id'], person['@id']);
    if (preview) {
      const image = {
        '@type': 'ImageObject',
        url: expectedImage,
        width: preview.width,
        height: preview.height,
      };
      assert.deepEqual(
        webpage.primaryImageOfPage,
        image,
        `${page.key}: page schema must describe its visible product preview`,
      );
      assert(article, `${page.key}: missing authored article entity`);
      assert.deepEqual(
        article.image,
        image,
        `${page.key}: article image must represent this product`,
      );
      assert.equal(article.author['@id'], person['@id']);
      assert.equal(article.mainEntityOfPage['@id'], webpage['@id']);
      assert.equal(
        new URL(state.articlePreview, `${origin}/`).href,
        expectedImage,
        `${page.key}: structured image must appear in the article`,
      );
    } else {
      assert.equal(
        webpage.primaryImageOfPage,
        undefined,
        `${page.key}: a sharing card is not an in-page primary image`,
      );
      assert.equal(article, undefined);
    }
    assert.equal(state.jsClass, false, `${page.key}: .js must not be serialized`);
    assert.equal(state.overflow, false, `${page.key}: no-JS mobile overflow`);
    assert(state.navVisible, `${page.key}: navigation hidden without JS`);
    assert.deepEqual(state.brokenImages, [], `${page.key}: broken images without JS`);
    assert.deepEqual(errors, [], `${page.key}: failed no-JS requests`);
    const directives = new Set(state.robots.split(',').map((value) => value.trim()));
    assert(
      directives.has(production && page.key !== 'print' ? 'index' : 'noindex'),
      `${page.key}: correct indexing directive`,
    );
    assert(
      directives.has(production ? 'follow' : 'nofollow'),
      `${page.key}: correct follow directive`,
    );
    if (page.key === 'home') {
      const projects = content.home.work.projects.filter((project) => project.caseStudy);
      const links = tab.locator('.work-overview-link');
      assert.equal(await links.count(), projects.length);
      assert.equal(
        await tab.locator('#work details, #work summary').count(),
        0,
        'Homepage work cards must link to overviews without inline disclosures',
      );
      for (const [index, project] of projects.entries()) {
        assert(await links.nth(index).isVisible(), 'Project overview link must work without JS');
        assert.equal(
          await links.nth(index).getAttribute('href'),
          content.seo.pages[project.caseStudy].path,
        );
      }
      if (projects.length) {
        await links.first().click();
        await tab.waitForURL(`${server.origin}${content.seo.pages[projects[0].caseStudy].path}`);
        assert(await tab.locator('.case-contribution').first().isVisible());
      }
    }
    if (page.key === 'resume') {
      assert(state.text.includes(content.resume.profile.toolkit.title));
      assert.deepEqual(state.toolkit, content.resume.profile.toolkit.items);
      for (const education of content.resume.education.items)
        assert(state.text.includes(education.course) && state.text.includes(education.result));
    }
    if (['vediq', 'heytheo'].includes(page.key))
      assert(
        state.text.includes(content.caseStudies.shared.authorLabel) &&
          state.text.includes(content.shared.identity.name),
      );
    await tab.close();

    const hydrated = await enhanced.newPage();
    const runtimeErrors = [];
    hydrated.on('pageerror', (error) => runtimeErrors.push(error.message));
    hydrated.on('console', (message) => {
      if (message.type() === 'error') runtimeErrors.push(message.text());
    });
    hydrated.on('response', (response) => {
      if (response.status() >= 400) runtimeErrors.push(`${response.status()} ${response.url()}`);
    });
    await hydrated.goto(server.origin + page.path, { waitUntil: 'networkidle' });
    await hydrated.waitForFunction(
      () => document.documentElement.classList.contains('js') && document.querySelector('main h1'),
    );
    await hydrated.evaluate(() => document.fonts.ready);
    const fonts = await hydrated.evaluate(() => ({
      loaded: [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
      urls: performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => /\.(?:woff2?|ttf|otf)(?:\?|$)/i.test(url)),
    }));
    assert(
      fonts.loaded.some((family) => /manrope/i.test(family)),
      `${page.key}: Manrope must load from its generated asset`,
    );
    // The homepage uses both families; other pages may only need Manrope.
    if (page.key === 'home')
      assert(
        fonts.loaded.some((family) => /plexMono/i.test(family)),
        'Plex Mono must load from its generated asset',
      );
    assert(
      fonts.urls.length > 0 &&
        fonts.urls.every((url) => new URL(url).pathname.startsWith('/_next/static/media/')),
      `${page.key}: font requests must use Next-generated assets`,
    );
    await hydrated.evaluate(async () => {
      // Force lazy assets into the request set before checking all runtime URLs.
      document.querySelectorAll('img[loading="lazy"]').forEach((image) => {
        image.loading = 'eager';
      });
      await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
    });
    const hydratedImages = await hydrated.evaluate(() =>
      [...document.images].filter((image) => image.naturalWidth === 0).map((image) => image.src),
    );
    assert.deepEqual(runtimeErrors, [], `${page.key}: runtime errors`);
    assert.deepEqual(hydratedImages, [], `${page.key}: runtime asset paths`);
    if (page.key === 'home') {
      assert.equal(await hydrated.locator('.studio-mode').count(), 3);
      await hydrated.locator('.studio-mode[data-mode="infrastructure"]').click();
      assert.equal(
        await hydrated
          .locator('.studio-mode[data-mode="infrastructure"]')
          .getAttribute('aria-pressed'),
        'true',
      );
      await hydrated.locator('.pb-controls [data-stage="design"]').click();
      assert.equal(await hydrated.locator('.process-board').getAttribute('data-stage'), 'design');
    }
    if (page.key === 'print') await verifyPdfViewer(hydrated, true);
    await hydrated.close();
    console.log(
      `PASS ${page.path}: initial HTML, no-JS navigation/content, metadata, runtime assets`,
    );
  }
  await mkdir(resolve(ROOT, '.build'), { recursive: true });
  await writeFile(
    resolve(ROOT, `.build/verification-${mode}.json`),
    JSON.stringify(
      {
        framework: 'Next.js static export',
        mode,
        verifiedAt: new Date().toISOString(),
        result: 'passed',
        routes: PAGES.map((page) => page.path),
        checks: [
          'initial HTML',
          'JavaScript-disabled mobile navigation/content/disclosures',
          'canonical, social metadata and JSON-LD',
          'desktop runtime controls and asset loading',
          'no mobile horizontal overflow',
          'PDF rendering, external print link and no-JS fallback',
          'clean publish output',
          'robots and sitemap',
          'HTTP 404',
        ],
        externalServices: {
          googleDrive: 'PDF endpoint stubbed locally; live fetch checked separately.',
        },
        liveDeploymentPerformed: false,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `PASS ${mode}: clean static export, robots/sitemap, PDF rendering and true 404.\nLocal checks only; PDF endpoint stubbed and no deployment performed.`,
  );
} finally {
  await browser?.close();
  await server.close();
}
