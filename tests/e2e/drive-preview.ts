import type { BrowserContext } from '@playwright/test';
import content from '../../src/content/site.json' with { type: 'json' };
import { driveFileLinks } from '../../src/lib/drive-file';
import { resumePdfFixture } from '../fixtures/resume-pdf.mjs';

export const resumeDocument = driveFileLinks(content.print.document.url);

// Keep PDF rendering real while replacing only the external file source.
export async function stubDrivePreview(context: BrowserContext) {
  await context.route(
    (url) => url.pathname === '/api/resume.pdf',
    (route) =>
      route.fulfill({
        contentType: 'application/pdf',
        headers: { 'Cache-Control': 'no-store' },
        body: Buffer.from(resumePdfFixture()),
      }),
  );
  await context.route(
    (url) => url.href === resumeDocument.viewUrl,
    (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Résumé PDF fixture</title></head><body><p>Local PDF preview fixture</p></body></html>',
      }),
  );
}
