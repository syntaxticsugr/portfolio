import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, serve } from './build-utils.mjs';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--port'))
  throw new Error('Usage: node scripts/preview.mjs [--port 4174]');
const port = args.length ? Number(args[1]) : 4174;
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Port must be an integer between 1 and 65535.');
const output = resolve(ROOT, 'out');
try {
  await access(resolve(output, 'index.html'));
} catch {
  console.error('No static export found. Run npm run build before npm run preview.');
  process.exit(1);
}

const preview = await serve(output, { port, built: true });
console.log(`Static Next.js export: ${preview.origin}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await preview.close();
    process.exit(0);
  });
}
