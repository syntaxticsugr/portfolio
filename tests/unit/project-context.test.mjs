import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getProjectContext } from '../../src/lib/project-context.ts';

const source = JSON.parse(
  await readFile(new URL('../../src/content/site.json', import.meta.url), 'utf8'),
);

test('editing linked résumé employment updates project context despite an outdated fallback role', () => {
  const experiences = structuredClone(source.resume.experience.items);
  const project = { ...source.home.work.projects[0], role: 'Previous project role' };
  const experience = experiences.find((item) => item.company === project.company);
  assert(experience, 'The fixture project should have a linked employment record');

  experience.title = 'Updated engineering role';
  experience.dates = 'Jan 2026–present';
  experience.employmentType = 'Contract';
  const context = getProjectContext(project, experiences);

  assert.equal(context.role, 'Updated engineering role');
  assert.equal(context.experience.dates, 'Jan 2026–present');
  assert.equal(context.experience.employmentType, 'Contract');
});

test('an independent project can supply its role without an employment record', () => {
  const context = getProjectContext(
    { company: 'independent-project', role: 'Independent developer' },
    source.resume.experience.items,
  );
  assert.equal(context.role, 'Independent developer');
  assert.equal(context.experience, undefined);
});
