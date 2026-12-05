import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { respondWithResumePdf } from './lib/resume-api.mjs';

const require = createRequire(import.meta.url);
const api = createServer(respondWithResumePdf);
await new Promise((ready, reject) => {
  api.once('error', reject);
  api.listen(0, '127.0.0.1', ready);
});

const next = spawn(
  process.execPath,
  [
    require.resolve('next/dist/bin/next'),
    'dev',
    '--hostname',
    '127.0.0.1',
    ...process.argv.slice(2),
  ],
  {
    stdio: 'inherit',
    env: { ...process.env, RESUME_PDF_API_ORIGIN: `http://127.0.0.1:${api.address().port}` },
  },
);

let stopping = false;
function stop(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  api.closeAllConnections();
  api.close();
  next.kill(signal);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop(signal));
next.once('error', (error) => {
  console.error(error.message);
  stop();
  process.exitCode = 1;
});
next.once('exit', (code) => {
  api.closeAllConnections();
  api.close();
  process.exitCode = code ?? (stopping ? 0 : 1);
});
