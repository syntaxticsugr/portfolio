import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { publicAssetPath } from '../../scripts/build-utils.mjs';

test('relative and root-relative asset URLs resolve to the same public file', () => {
  const root = resolve('public');
  const expected = resolve(root, 'assets/social-card.png');
  assert.equal(publicAssetPath(root, 'assets/social-card.png'), expected);
  assert.equal(publicAssetPath(root, '/assets/social-card.png'), expected);
  assert.equal(
    publicAssetPath(root, '/assets/licenses/Manrope-OFL.LICENSE'),
    resolve(root, 'assets/licenses/Manrope-OFL.LICENSE'),
  );
});

test('asset resolution rejects paths that escape or do not identify a local asset', () => {
  const root = resolve('public');
  for (const value of [
    '/etc/passwd',
    '../outside.png',
    'assets/../../outside.png',
    '/assets/../outside.png',
    '//assets/social-card.png',
    'assets\\social-card.png',
    'assets/image.png?version=1',
    'assets/image.png#fragment',
    'assets/\0.png',
    'https://example.com/image.png',
    '',
    null,
  ]) {
    assert.throws(
      () => publicAssetPath(root, value),
      /Public asset path/,
      `Should reject ${JSON.stringify(value)}`,
    );
  }
});
