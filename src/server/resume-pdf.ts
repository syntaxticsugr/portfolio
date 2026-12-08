import content from '../content/site.json' with { type: 'json' };
import { driveFileLinks } from '../lib/drive-file.ts';

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
};

type FetchOptions = { fetch?: typeof globalThis.fetch };

function errorResponse(request: Request, status: number, error: string, headers?: HeadersInit) {
  return new Response(request.method === 'HEAD' ? null : JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...NO_STORE_HEADERS,
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

async function readPdf(response: Response) {
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (mime !== 'application/pdf' && mime !== 'application/octet-stream')
    throw new Error('The source did not return a PDF.');
  const declaredLength = response.headers.get('content-length');
  if (
    declaredLength !== null &&
    (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_PDF_BYTES)
  )
    throw new Error('The source PDF is too large.');
  if (!response.body) throw new Error('The source PDF is empty.');

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_PDF_BYTES) {
        await reader.cancel();
        throw new Error('The source PDF is too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (!PDF_SIGNATURE.every((byte, index) => bytes[index] === byte))
    throw new Error('The source did not return PDF content.');
  return bytes;
}

/** Only the configured public résumé can be fetched; this is not an open proxy. */
export async function handleResumePdf(request: Request, options: FetchOptions = {}) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/resume.pdf' || url.search)
    return errorResponse(request, 404, 'Not found.');
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return errorResponse(request, 405, 'Use GET or HEAD.', { Allow: 'GET, HEAD' });

  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, FETCH_TIMEOUT_MS);
  request.signal.addEventListener('abort', abort, { once: true });
  if (request.signal.aborted) abort();

  try {
    const { downloadUrl } = driveFileLinks(content.print.document.url);
    const response = await (options.fetch ?? globalThis.fetch)(downloadUrl, {
      method: 'GET',
      headers: { Accept: 'application/pdf, application/octet-stream;q=0.9' },
      credentials: 'omit',
      // Reject 3xx below instead of following them; supported by the deployed runtime date.
      redirect: 'manual',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok || response.redirected) throw new Error('The source PDF is unavailable.');
    const bytes = await readPdf(response);
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="Aditya-Raj-Resume.pdf"',
      ...NO_STORE_HEADERS,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      // The print page is noindex; keep its PDF out of search results too.
      'X-Robots-Tag': 'noindex',
    });
    headers.set('Content-Length', String(bytes.byteLength));
    return new Response(request.method === 'HEAD' ? null : bytes, { headers });
  } catch {
    return controller.signal.aborted
      ? errorResponse(request, 504, 'The résumé request timed out. Please try again.')
      : errorResponse(request, 502, 'The résumé is temporarily unavailable. Please try again.');
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener('abort', abort);
    // Stop an unread upstream body when headers or content validation fail.
    controller.abort();
  }
}
