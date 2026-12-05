import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, launchBrowser, serve } from './build-utils.mjs';

// Developer-only: refresh the artwork when the live CSS illustration changes.
// Text is deliberately excluded; the social-card renderer reads it from JSON.
const server = await serve(resolve(ROOT, 'out'), { built: true });
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  await page.goto(server.origin, { waitUntil: 'networkidle' });
  const markup = await page.locator('.studio-experience').evaluate((element) => element.outerHTML);
  const css = await readFile(resolve(ROOT, 'src/components/home/ProductLayers.css'), 'utf8');
  const artwork = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  await artwork.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    ${css}
    body { margin: 0; width: 560px; background: transparent; }
    .studio-experience { width: 560px; margin: 0; }
    .studio-figure-top, .studio-tag, .studio-controls { display: none; }
    .studio-stack { animation: none; }
  </style></head><body>${markup}</body></html>`);
  await mkdir(resolve(ROOT, 'src/assets/social'), { recursive: true });
  await artwork.locator('.studio-figure').screenshot({
    path: resolve(ROOT, 'src/assets/social/product-layers.png'),
    omitBackground: true,
    animations: 'disabled',
  });
  console.log(
    'Captured the actual product illustration without text. The social card renders its labels from site.json.',
  );
} finally {
  await browser?.close();
  await server.close();
}
