import assert from 'node:assert/strict';
import test from 'node:test';
import { driveFileLinks } from '../../src/lib/drive-file.ts';

const file = '1FVz55QUyDZr3plrE7vd9KKH5Lq4HGyX6';

test('one Drive sharing URL supplies the viewer and fixed server download without changing the input', () => {
  const source = `https://drive.google.com/file/d/${file}/view?usp=sharing&resourcekey=0-example#page=2`;
  const links = driveFileLinks(source);
  assert.equal(
    links.viewUrl,
    `https://drive.google.com/file/d/${file}/view?usp=sharing&resourcekey=0-example`,
  );
  assert.equal(
    links.downloadUrl,
    `https://drive.usercontent.google.com/download?id=${file}&export=download&confirm=t&resourcekey=0-example`,
  );
  assert(source.endsWith('#page=2'));
});

test('preview URLs and trailing slashes normalize to the same Drive file', () => {
  assert.deepEqual(driveFileLinks(`https://drive.google.com/file/d/${file}/preview/`), {
    viewUrl: `https://drive.google.com/file/d/${file}/view`,
    downloadUrl: `https://drive.usercontent.google.com/download?id=${file}&export=download&confirm=t`,
  });
});

test('invalid Drive destinations fail before they become external links or fetch sources', () => {
  for (const value of [
    `http://drive.google.com/file/d/${file}/view`,
    `https://drive.google.com.evil.example/file/d/${file}/view`,
    `https://drive.google.com@evil.example/file/d/${file}/view`,
    `https://user:password@drive.google.com/file/d/${file}/view`,
    `https://drive.google.com:8443/file/d/${file}/view`,
    `https://drive.google.com/drive/folders/${file}`,
    `https://drive.google.com/file/d/${file}/edit`,
    'https://drive.google.com/file/d//view',
    `//drive.google.com/file/d/${file}/view`,
    'javascript:alert(1)',
    '',
  ]) {
    assert.throws(() => driveFileLinks(value), undefined, `Should reject ${value}`);
  }
});
