import { readFile, readdir } from 'node:fs/promises';
import { extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const extensions = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.jsonc',
  '.css',
  '.svg',
  '.html',
  '.md',
  '.txt',
  '.license',
  '.yml',
  '.yaml',
]);
const rootFiles = new Set(['.editorconfig', '.gitignore', '.nvmrc', '.prettierignore']);
const decoder = new TextDecoder('utf-8', { fatal: true });
const issues = [];
let checked = 0;

async function checkFile(path) {
  checked += 1;
  try {
    const text = decoder.decode(await readFile(path));
    if (text.includes('\0'))
      issues.push(`${relative(root, path)} contains NUL bytes; source files must be UTF-8 text.`);
  } catch (error) {
    if (error.code !== 'ERR_ENCODING_INVALID_ENCODED_DATA') throw error;
    issues.push(`${relative(root, path)} is not valid UTF-8.`);
  }
}

async function checkDirectory(path) {
  let entries;
  try {
    entries = await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  for (const entry of entries) {
    const child = resolve(path, entry.name);
    if (entry.isDirectory()) await checkDirectory(child);
    else if (entry.isFile() && extensions.has(extname(entry.name).toLowerCase()))
      await checkFile(child);
  }
}

for (const directory of ['src', 'scripts', 'tests', 'public', 'docs'])
  await checkDirectory(resolve(root, directory));
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (
    entry.isFile() &&
    (extensions.has(extname(entry.name).toLowerCase()) || rootFiles.has(entry.name))
  )
    await checkFile(resolve(root, entry.name));
}

if (issues.length) {
  console.error(issues.join('\n'));
  process.exitCode = 1;
} else
  console.log(`UTF-8 verified: ${checked} source, content, configuration and text asset files.`);
