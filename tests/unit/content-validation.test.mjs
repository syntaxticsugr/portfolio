import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { validateContent } from '../../scripts/lib/content-validation.mjs';

const source = JSON.parse(
  await readFile(new URL('../../src/content/site.json', import.meta.url), 'utf8'),
);

test('toolkit additions and removals need only a JSON edit', async () => {
  const content = structuredClone(source);
  content.resume.profile.toolkit.items.push('A new tool');
  assert.deepEqual(await validateContent(content), []);
  content.resume.profile.toolkit.items = [];
  assert.deepEqual(await validateContent(content), []);
});

test('malformed nested entries and missing controls report actionable paths without throwing', async () => {
  const content = structuredClone(source);
  content.home.work.projects = [null];
  content.resume.experience.items = [];
  delete content.home.hero.illustration.motionLabels;
  content.home.approach.processBoard.stages.design.label = '';
  const issues = await validateContent(content);
  for (const path of [
    'home.work.projects.0',
    'resume.experience.items',
    'home.hero.illustration.motionLabels',
    'home.approach.processBoard.stages.design.label',
  ]) {
    assert(
      issues.some((issue) => issue.startsWith(path)),
      `Expected an actionable error for ${path}`,
    );
  }
});

test('broken public assets, unsafe links, invalid dimensions and routing mismatches fail validation', async () => {
  const content = structuredClone(source);
  content.companies.vediq.logo = 'assets/missing-logo.svg';
  content.companies.heytheo.url = 'javascript:alert(1)';
  content.home.work.projects[0].preview.width = 0;
  content.seo.pages.resume.path = '/wrong';
  content.seo.pages.home.lastmod = '2026-02-30';
  const issues = await validateContent(content);
  for (const path of [
    'companies.vediq.logo',
    'companies.heytheo.url',
    'home.work.projects.0.preview.width',
    'seo.pages.resume.path',
    'seo.pages.home.lastmod',
  ]) {
    assert(
      issues.some((issue) => issue.startsWith(path)),
      `Expected a validation error for ${path}`,
    );
  }
});

test('linked companies need destinations, while unlinked résumé history may omit one', async () => {
  const content = structuredClone(source);
  content.companies.muzee.url = '';
  assert.deepEqual(await validateContent(content), []);
  content.companies.vediq.url = '';
  const issues = await validateContent(content);
  assert(issues.some((issue) => issue.startsWith('companies.vediq.url')));
  assert(!issues.some((issue) => issue.startsWith('companies.muzee.url')));
});

test('project IDs remain unique without reserving editable names used by page sections', async () => {
  const content = structuredClone(source);
  content.home.work.projects[0].id = 'work';
  content.caseStudies.vediq.project = 'work';
  assert.deepEqual(await validateContent(content), []);
  content.home.work.projects[1].id = 'work';
  const issues = await validateContent(content);
  assert(issues.some((issue) => issue.startsWith('home.work.projects.1.id duplicates')));
});

test('sitemap entries cannot name pages without a corresponding Next route', async () => {
  const content = structuredClone(source);
  content.seo.pages.missing = { path: '/missing' };
  const issues = await validateContent(content);
  assert(issues.some((issue) => issue.startsWith('seo.pages.missing')));
});

test('generated social image accepts its known route without a committed PNG', async () => {
  const content = structuredClone(source);
  content.seo.socialImage.path = '/assets/social-card.png';
  assert.deepEqual(await validateContent(content), []);
  content.seo.socialImage.path = '/assets/unbuilt-image.png';
  const issues = await validateContent(content);
  assert(issues.some((issue) => issue.startsWith('seo.socialImage.path')));
});

test('an independent project needs a role when no résumé record supplies it', async () => {
  const content = structuredClone(source);
  content.resume.experience.items = content.resume.experience.items.filter(
    (item) => item.company !== 'vediq',
  );
  const issues = await validateContent(content);
  assert(issues.some((issue) => issue.startsWith('home.work.projects.0.role')));
  content.home.work.projects[0].role = 'Product Engineer';
  assert.deepEqual(await validateContent(content), []);
});
