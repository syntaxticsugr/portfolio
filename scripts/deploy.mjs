import { spawn } from 'node:child_process';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--dry-run'))
  throw new Error('Usage: node scripts/deploy.mjs [--dry-run]');

try {
  await access(resolve(root, 'out/index.html'));
} catch {
  throw new Error('No static export found. Run npm run build before deploying.');
}

const directory = resolve(root, '.build');
const configPath = resolve(directory, 'worker-deploy.json');
await mkdir(directory, { recursive: true });
await writeFile(
  configPath,
  JSON.stringify(
    {
      name: 'portfolio',
      compatibility_date: '2026-10-19',
      main: resolve(root, 'src/server/worker.ts'),
      assets: {
        directory: resolve(root, 'out'),
        binding: 'ASSETS',
        not_found_handling: '404-page',
        run_worker_first: ['/api/resume.pdf'],
      },
    },
    null,
    2,
  ) + '\n',
  'utf8',
);

// Pin the deployment tool without adding it or a hosting config to the app's dependencies.
const command = ['--yes', 'wrangler@4.171.0', 'deploy', '--config', configPath, '--no-autoconfig'];
if (args[0] === '--dry-run')
  command.push('--dry-run', '--outdir', resolve(directory, 'worker-dry-run'));

const exitCode = await new Promise((resolveExit, reject) => {
  const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', command, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_LOG_PATH: resolve(directory, 'wrangler.log') },
  });
  child.once('error', reject);
  child.once('exit', (code) => resolveExit(code ?? 1));
});
process.exitCode = exitCode;
