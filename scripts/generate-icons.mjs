import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/**
 * Renders the site icon (src/app/icon.svg) into the raster files browsers and
 * search engines look for. Next.js serves each file from src/app and writes the tags.
 * Google wants a square icon whose size is a multiple of 48px; /favicon.ico is the
 * long-standing fallback that crawlers request without reading the page.
 */

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '../src/app');
const svg = await readFile(resolve(APP, 'icon.svg'), 'utf8');
// iOS rounds home-screen icons itself, so its copy needs square, opaque corners.
const squareSvg = svg.replace(/\s+rx="[^"]*"/, '');

/** An ICO file can hold PNG images directly; browsers pick the best size. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const render = async (source, size) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}img{display:block;width:${size}px;height:${size}px}</style>` +
        `<img src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}">`,
    );
    await page.locator('img').evaluate((image) => image.decode());
    return page.screenshot({ omitBackground: true });
  };

  const favicon = [];
  for (const size of [16, 32, 48]) favicon.push({ size, png: await render(svg, size) });
  await writeFile(resolve(APP, 'favicon.ico'), ico(favicon));
  await writeFile(resolve(APP, 'icon.png'), await render(svg, 192));
  await writeFile(resolve(APP, 'apple-icon.png'), await render(squareSvg, 180));
  console.log('Generated favicon.ico, icon.png and apple-icon.png from icon.svg.');
} finally {
  await browser.close();
}
