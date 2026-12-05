import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

// Next 16.5 supports ESLint 10. Three bundled plugins still declare older peer
// ranges; package.json scopes compatibility overrides to those plugins only.
// Linting uses the TypeScript 6 API; the separate native tsc CLI is TypeScript 7.
export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    files: ['**/*.{ts,tsx}'],
    // Check authored code here: Next dev generates unused imports in its route
    // validator, which still needs full TypeScript checking under strict mode.
    rules: { '@typescript-eslint/no-unused-vars': ['error', { args: 'all', caughtErrors: 'all' }] },
  },
  globalIgnores([
    '.build/**',
    '.next/**',
    '.wrangler/**',
    'next-env.d.ts',
    'node_modules/**',
    'out/**',
    'playwright-report/**',
    'public/assets/pdfjs/**',
    'research/**',
    'syntaxticsugr/**',
    'test-results/**',
  ]),
  prettier,
]);
