import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { respondWithResumePdf } from './resume-api.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = Object.entries((await readContent()).seo.pages).map(([key, page]) => ({
  key,
  path: page.path,
  output: page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`,
}));
export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

export async function readContent() {
  return JSON.parse(await readFile(resolve(ROOT, 'src/content/site.json'), 'utf8'));
}

/** Resolve a content asset URL beneath public/ or out/, never the filesystem root. */
export function publicAssetPath(root, assetPath) {
  if (
    typeof assetPath !== 'string' ||
    !/^\/?assets\//.test(assetPath) ||
    /[?#\\\0]/.test(assetPath) ||
    assetPath.split('/').includes('..')
  ) {
    throw new Error('Public asset path must name a local file under assets/.');
  }
  const directory = resolve(root);
  const filename = resolve(directory, assetPath.replace(/^\//, ''));
  if (!filename.startsWith(`${directory}${sep}`))
    throw new Error('Public asset path must stay inside its output directory.');
  return filename;
}

export function playwright() {
  const require = createRequire(import.meta.url);
  return require('@playwright/test');
}

export async function launchBrowser() {
  const { chromium } = playwright();
  // Use the Playwright-managed browser for reproducible local/CI checks.
  // Set PLAYWRIGHT_CHANNEL=chrome explicitly to use a system Chrome install.
  return chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
}

const fileExists = async (path) => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};

// Serve the exported files locally, including clean HTML paths and the real 404.
// This does not add redirects or other behavior that the export itself lacks.
export async function serve(root, { port = 0, built = false } = {}) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/api/resume.pdf') {
        await respondWithResumePdf(request, response);
        return;
      }
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.includes('\0')) throw new Error('Invalid path');
      if (pathname === '/') pathname = '/index.html';
      let filename = resolve(root, `.${pathname}`);
      if (!filename.startsWith(`${resolve(root)}${sep}`)) throw new Error('Invalid path');
      if (built && !extname(filename) && (await fileExists(`${filename}.html`)))
        filename += '.html';
      let status = 200;
      if (!(await fileExists(filename))) {
        filename = resolve(root, '404.html');
        status = 404;
        if (!(await fileExists(filename))) {
          response.writeHead(404);
          response.end('Not found');
          return;
        }
      }
      const headers = {
        'Content-Type': MIME[extname(filename)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      };
      response.writeHead(status, headers);
      response.end(request.method === 'HEAD' ? undefined : await readFile(filename));
    } catch {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Invalid request');
    }
  });
  await new Promise((resolveReady, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolveReady);
  });
  return {
    server,
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((done) => server.close(done)),
  };
}
