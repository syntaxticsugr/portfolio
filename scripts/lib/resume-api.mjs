import { handleResumePdf } from '../../src/server/resume-pdf.ts';

/** Adapt the same Fetch handler used in production to Node's local HTTP server. */
export async function respondWithResumePdf(request, response) {
  const abort = new AbortController();
  const onClose = () => {
    if (!response.writableEnded) abort.abort();
  };
  response.once('close', onClose);
  try {
    const result = await handleResumePdf(
      new Request(new URL(request.url, 'http://127.0.0.1'), {
        method: request.method,
        signal: abort.signal,
      }),
    );
    if (response.destroyed) return;
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(result.body ? Buffer.from(await result.arrayBuffer()) : undefined);
  } catch {
    if (!response.destroyed) {
      response.writeHead(502, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'CDN-Cache-Control': 'no-store',
        'Cloudflare-CDN-Cache-Control': 'no-store',
      });
      response.end(JSON.stringify({ error: 'The résumé PDF is temporarily unavailable.' }));
    }
  } finally {
    response.off('close', onClose);
  }
}
