import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/**
 * Refreshes each project's public-website preview from its live homepage.
 * A failed capture keeps the last good image, so a website outage never blocks a build.
 * Set SKIP_PREVIEW_CAPTURE=true to build offline.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NAVIGATION_TIMEOUT = 30_000;
const SETTLE_TIMEOUT = 10_000;
const SETTLE_DELAY = 1_500;
const MIN_BYTES = 20_000;
const PUBLIC_ASSETS = resolve(ROOT, 'public/assets');

const content = JSON.parse(await readFile(resolve(ROOT, 'src/content/site.json'), 'utf8'));
const targets = content.home.work.projects
  .map((project) => ({
    name: content.companies[project.company]?.name ?? project.company,
    url: content.companies[project.company]?.url,
    preview: project.preview,
  }))
  .filter((target) => target.url && target.preview?.image);

function pngSize(bytes) {
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return undefined;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function exists(path) {
  return stat(path).then(
    () => true,
    () => false,
  );
}

// This runs before content validation in the build, so check its own inputs.
function previewPath(image) {
  const filename = resolve(PUBLIC_ASSETS, relative('assets', image));
  if (!/^assets\/[\w-]+\.png$/.test(image) || !filename.startsWith(`${PUBLIC_ASSETS}${sep}`))
    throw new Error(`preview image must be a PNG directly under assets/: ${image}`);
  return filename;
}

async function capture(browser, { url, preview }) {
  if (new URL(url).protocol !== 'https:') throw new Error(`refusing non-HTTPS URL ${url}`);
  const { width, height } = preview;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    locale: 'en-US',
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'load', timeout: NAVIGATION_TIMEOUT });
    if (!response?.ok()) throw new Error(`HTTP ${response?.status() ?? 'no response'}`);
    // Live sites may poll forever; settle on what has loaded rather than failing.
    await page.waitForLoadState('networkidle', { timeout: SETTLE_TIMEOUT }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(SETTLE_DELAY);
    const bytes = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    const size = pngSize(bytes);
    if (size?.width !== width || size?.height !== height)
      throw new Error(`expected ${width}×${height}, got ${size?.width}×${size?.height}`);
    if (bytes.byteLength < MIN_BYTES) throw new Error('screenshot looks blank');
    return bytes;
  } finally {
    await context.close();
  }
}

async function main() {
  if (process.env.SKIP_PREVIEW_CAPTURE === 'true') {
    console.log('Skipped website preview capture (SKIP_PREVIEW_CAPTURE=true).');
    return;
  }

  const browser = await chromium.launch();
  const missing = [];
  try {
    for (const target of targets) {
      const filename = previewPath(target.preview.image);
      try {
        const bytes = await capture(browser, target);
        const previous = await readFile(filename).catch(() => undefined);
        if (previous?.equals(bytes)) {
          console.log(`${target.name} preview unchanged.`);
          continue;
        }
        const temporary = `${filename}.${process.pid}.tmp`;
        try {
          await writeFile(temporary, bytes);
          await rename(temporary, filename);
        } finally {
          await rm(temporary, { force: true });
        }
        console.log(`Updated ${target.name} preview from ${target.url}`);
      } catch (error) {
        const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
        if (await exists(filename))
          console.warn(`Kept the previous ${target.name} preview: ${reason}`);
        else missing.push(`${target.name}: ${reason}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (missing.length) throw new Error(`No preview image available for ${missing.join('; ')}`);
}

await main();
