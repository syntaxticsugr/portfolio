import { resolve, sep } from 'node:path';

/** Resolve an exported asset without allowing the URL to escape its output directory. */
export function publicAssetPath(root, assetPath) {
  if (
    typeof assetPath !== 'string' ||
    !/^\/?assets\//.test(assetPath) ||
    /[?#\\\0]/.test(assetPath) ||
    assetPath.split('/').includes('..')
  ) {
    throw new Error('Public asset path must name a local file under assets/.');
  }
  const directory = resolve(root);
  const filename = resolve(directory, assetPath.replace(/^\//, ''));
  if (!filename.startsWith(`${directory}${sep}`))
    throw new Error('Public asset path must stay inside its output directory.');
  return filename;
}
