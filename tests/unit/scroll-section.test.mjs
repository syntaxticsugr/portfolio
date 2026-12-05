import assert from 'node:assert/strict';
import test from 'node:test';
import { sectionAtPosition } from '../../src/lib/scroll-section.ts';

test('active section follows page position when navigation items are reordered', () => {
  const sections = [
    { id: 'contact', top: 1600 },
    { id: 'work', top: 0 },
    { id: 'approach', top: 800 },
  ];
  assert.equal(sectionAtPosition(sections, -1, false), null);
  assert.equal(sectionAtPosition(sections, 100, false), 'work');
  assert.equal(sectionAtPosition(sections, 800, false), 'approach');
  assert.equal(sectionAtPosition(sections, 1700, false), 'contact');
  assert.deepEqual(
    sections.map((section) => section.id),
    ['contact', 'work', 'approach'],
  );
});

test('the bottom of the page selects its last section, even if the menu lists it first', () => {
  const sections = [
    { id: 'contact', top: 300 },
    { id: 'work', top: -1500 },
    { id: 'approach', top: -600 },
  ];
  assert.equal(sectionAtPosition(sections, 100, true), 'contact');
  assert.equal(sectionAtPosition([], 100, true), null);
});
