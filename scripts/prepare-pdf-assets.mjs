import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const source = dirname(require.resolve('pdfjs-dist/package.json'));
const { version } = JSON.parse(await readFile(resolve(source, 'package.json'), 'utf8'));
const root = fileURLToPath(new URL('../public/assets/pdfjs/', import.meta.url));
const destination = resolve(root, version);

// Generated from the locked package: the viewer and its worker must use the same version.
await rm(root, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const item of ['standard_fonts', 'cmaps', 'wasm', 'iccs', 'LICENSE'])
  await cp(resolve(source, item), resolve(destination, item), { recursive: true });
await cp(resolve(source, 'build/pdf.worker.min.mjs'), resolve(destination, 'pdf.worker.min.mjs'));
console.log(`Prepared self-hosted PDF.js ${version} assets.`);
