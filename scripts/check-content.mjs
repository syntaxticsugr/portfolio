import { readFile } from 'node:fs/promises';
import { validateContent } from './lib/content-validation.mjs';

try {
  const content = JSON.parse(
    await readFile(new URL('../src/content/site.json', import.meta.url), 'utf8'),
  );
  const issues = await validateContent(content);
  if (issues.length) {
    console.error(issues.map((issue) => `- ${issue}`).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Content is valid. Next.js refreshes the site when you save.');
  }
} catch (error) {
  console.error(`src/content/site.json: ${error.message}`);
  process.exitCode = 1;
}
