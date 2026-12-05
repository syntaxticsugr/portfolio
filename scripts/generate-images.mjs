import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const targets = {
  social: { filename: 'social-card.png', width: 1200, height: 630 },
  linkedin: { filename: 'linkedin-banner.png', width: 3168, height: 792 },
};
const usage = 'Usage: npm run generate:images -- [social|linkedin|all]\nDefaults to both images.';

async function writeImage(filename, bytes, signal) {
  const temporary = `${filename}.${process.pid}.tmp`;
  await mkdir(dirname(filename), { recursive: true });
  try {
    signal.throwIfAborted();
    await writeFile(temporary, bytes);
    signal.throwIfAborted();
    await rename(temporary, filename);
  } finally {
    await rm(temporary, { force: true });
  }
}

function buildSite(signal) {
  signal.throwIfAborted();
  const npm = process.env.npm_execpath;
  const command = npm ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const args = npm ? [npm, 'run', 'build'] : ['run', 'build'];
  return new Promise((done, reject) => {
    const child = spawn(command, args, {
      cwd: ROOT,
      stdio: 'inherit',
      detached: process.platform !== 'win32',
    });
    const stop = () => {
      if (!child.pid) return;
      try {
        // Stop only this build and its descendants, including Next's build workers.
        if (process.platform === 'win32') child.kill('SIGTERM');
        else process.kill(-child.pid, 'SIGTERM');
      } catch (error) {
        if (error.code !== 'ESRCH') reject(error);
      }
    };
    signal.addEventListener('abort', stop, { once: true });
    child.once('error', (error) => {
      signal.removeEventListener('abort', stop);
      reject(error);
    });
    child.once('close', (code, reason) => {
      signal.removeEventListener('abort', stop);
      if (signal.aborted) reject(signal.reason);
      else if (code === 0) done();
      else
        reject(
          new Error(`Site build failed (${reason ?? `exit ${code}`}); images were not exported.`),
        );
    });
  });
}

// Capture the actual CSS illustration from a fresh build. Text stays in the renderer.
async function refreshArtwork(signal) {
  signal.throwIfAborted();
  const [html, css] = await Promise.all([
    readFile(resolve(ROOT, 'out/index.html'), 'utf8'),
    readFile(resolve(ROOT, 'src/components/home/ProductLayers.css'), 'utf8'),
  ]);
  signal.throwIfAborted();
  let browser;
  const stop = () => void browser?.close().catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  try {
    browser = await chromium.launch({
      headless: true,
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    });
    signal.throwIfAborted();
    const artwork = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    // Read the exported illustration without executing the app or serving its assets.
    const markup = await artwork.evaluate((source) => {
      const document = new DOMParser().parseFromString(source, 'text/html');
      const illustration = document.querySelector('.studio-experience');
      if (!illustration) throw new Error('The built homepage is missing the product illustration.');
      return illustration.outerHTML;
    }, html);
    await artwork.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      ${css}
      body { margin: 0; width: 560px; background: transparent; }
      .studio-experience { width: 560px; margin: 0; }
      .studio-figure-top, .studio-tag, .studio-controls { display: none; }
      .studio-stack { animation: none; }
    </style></head><body>${markup}</body></html>`);
    const png = await artwork.locator('.studio-figure').screenshot({
      omitBackground: true,
      animations: 'disabled',
      scale: 'device',
    });
    signal.throwIfAborted();
    const filename = resolve(ROOT, 'src/assets/social/product-layers.png');
    if (png.equals(await readFile(filename))) return false;
    await writeImage(filename, png, signal);
    return true;
  } finally {
    signal.removeEventListener('abort', stop);
    await browser?.close();
  }
}

async function exportImages(selected, signal) {
  // Check every requested artifact before replacing any existing export.
  const images = await Promise.all(
    selected.map(async (target) => {
      const png = await readFile(resolve(ROOT, 'out/assets', target.filename));
      assert(
        png.length >= 24 &&
          png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
          png.subarray(12, 16).toString() === 'IHDR',
        `${target.filename}: expected a PNG, not an HTML fallback.`,
      );
      assert.equal(png.readUInt32BE(16), target.width, `${target.filename}: incorrect width.`);
      assert.equal(png.readUInt32BE(20), target.height, `${target.filename}: incorrect height.`);
      return { ...target, png };
    }),
  );
  for (const { filename, png, width, height } of images) {
    const destination = resolve(ROOT, 'syntaxticsugr/exports', filename);
    await writeImage(destination, png, signal);
    console.log(`Exported ${width} × ${height}: ${destination}`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { help: { type: 'boolean', short: 'h' } },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  const target = positionals[0] ?? 'all';
  if (positionals.length > 1 || (target !== 'all' && !Object.hasOwn(targets, target)))
    throw new Error(usage);
  const selected = target === 'all' ? Object.values(targets) : [targets[target]];
  const controller = new AbortController();
  const interrupt = () => controller.abort(new Error('Image generation cancelled.'));
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    console.log('Building the current site for image generation.');
    await buildSite(controller.signal);
    console.log('Refreshing the product artwork at 2× resolution.');
    if (await refreshArtwork(controller.signal)) {
      console.log('Artwork changed; rebuilding the images with the refreshed source.');
      await buildSite(controller.signal);
    } else console.log('Artwork unchanged; the first build is current.');
    await exportImages(selected, controller.signal);
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
