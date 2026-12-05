/** One editable Drive sharing link supplies the public viewer and server download. */
export function driveFileLinks(value: string) {
  const url = new URL(value);
  const match = url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)\/(?:view|preview)\/?$/);
  if (
    url.protocol !== 'https:' ||
    url.host !== 'drive.google.com' ||
    url.username ||
    url.password ||
    !match
  ) {
    throw new Error('Use a Google Drive file link: https://drive.google.com/file/d/FILE_ID/view');
  }

  url.hash = '';
  url.pathname = `/file/d/${match[1]}/view`;
  const viewUrl = url.href;
  const downloadUrl = new URL('https://drive.usercontent.google.com/download');
  downloadUrl.searchParams.set('id', match[1]);
  downloadUrl.searchParams.set('export', 'download');
  downloadUrl.searchParams.set('confirm', 't');
  const resourceKey = url.searchParams.get('resourcekey');
  if (resourceKey) downloadUrl.searchParams.set('resourcekey', resourceKey);
  return { viewUrl, downloadUrl: downloadUrl.href };
}
