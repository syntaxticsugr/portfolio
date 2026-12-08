import assert from 'node:assert/strict';
import test from 'node:test';
import content from '../../src/content/site.json' with { type: 'json' };
import { handleResumePdf } from '../../src/server/resume-pdf.ts';

const endpoint = 'https://syntaxticsugr.com/api/resume.pdf';
const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const upstream = () =>
  new Response(pdf, { headers: { 'Content-Type': 'application/octet-stream' } });

test('the endpoint fetches only the configured public Drive file and serves validated PDF bytes', async () => {
  const response = await handleResumePdf(new Request(endpoint), {
    fetch: async (input, options) => {
      const source = new URL(input);
      const id = new URL(content.print.document.url).pathname.split('/')[3];
      assert.equal(source.origin, 'https://drive.usercontent.google.com');
      assert.equal(source.pathname, '/download');
      assert.equal(source.searchParams.get('id'), id);
      assert.equal(options.redirect, 'manual');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.cache, 'no-store');
      return upstream();
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(response.headers.get('content-length'), String(pdf.byteLength));
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  for (const header of ['cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control'])
    assert.equal(response.headers.get(header), 'no-store');
  assert.equal(response.headers.get('etag'), null);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), pdf);
});

test('caller destinations, extra paths and unsupported methods never reach the source', async () => {
  let calls = 0;
  const options = {
    fetch: async () => {
      calls += 1;
      return upstream();
    },
  };
  for (const url of [
    `${endpoint}?url=https://example.com/private`,
    `${endpoint}?id=another-file`,
    `${endpoint}/extra`,
  ]) {
    const response = await handleResumePdf(new Request(url), options);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  const response = await handleResumePdf(new Request(endpoint, { method: 'POST' }), options);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
  assert.equal(calls, 0);
});

test('HEAD keeps PDF metadata and conditional GET requests still fetch the current file', async () => {
  let calls = 0;
  const revised = new TextEncoder().encode('%PDF-1.4\n% Revised résumé\n%%EOF\n');
  const options = {
    fetch: async () => {
      calls += 1;
      return new Response(calls > 2 ? revised : pdf, {
        headers: { 'Content-Type': 'application/pdf' },
      });
    },
  };
  const head = await handleResumePdf(new Request(endpoint, { method: 'HEAD' }), options);
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), String(pdf.byteLength));
  assert.equal(await head.text(), '');
  const first = await handleResumePdf(new Request(endpoint), options);
  assert.deepEqual(new Uint8Array(await first.arrayBuffer()), pdf);
  const conditional = await handleResumePdf(
    new Request(endpoint, {
      headers: {
        'If-None-Match': '"an-older-version"',
        'If-Modified-Since': new Date().toUTCString(),
      },
    }),
    options,
  );
  assert.equal(conditional.status, 200);
  assert.equal(conditional.headers.get('content-length'), String(revised.byteLength));
  assert.equal(conditional.headers.get('etag'), null);
  assert.deepEqual(new Uint8Array(await conditional.arrayBuffer()), revised);
  assert.equal(calls, 3);
});

test('HTML, missing PDF signatures, upstream failures and redirects cannot become cached PDFs', async () => {
  const cases = [
    () => new Response('<html>Sign in</html>', { headers: { 'Content-Type': 'text/html' } }),
    () =>
      new Response('<html>Not a PDF</html>', { headers: { 'Content-Type': 'application/pdf' } }),
    () => new Response(null, { status: 503 }),
    () => Response.redirect('https://example.com/untrusted', 302),
    () => {
      throw new TypeError('Network unavailable');
    },
  ];
  for (const source of cases) {
    const response = await handleResumePdf(new Request(endpoint), { fetch: async () => source() });
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('etag'), null);
  }
});

test('the size limit applies to declared lengths and chunked bodies', async () => {
  const limit = 10 * 1024 * 1024;
  let cancelled = false;
  const sources = [
    () =>
      new Response(pdf, {
        headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(limit + 1) },
      }),
    () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(limit));
            controller.enqueue(new Uint8Array(1));
          },
          cancel() {
            cancelled = true;
          },
        }),
        { headers: { 'Content-Type': 'application/pdf' } },
      ),
  ];
  for (const source of sources) {
    const response = await handleResumePdf(new Request(endpoint), { fetch: async () => source() });
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal(cancelled, true);
});

test('aborted downloads return an uncached failure and do not expose upstream details', async () => {
  const controller = new AbortController();
  const response = await handleResumePdf(new Request(endpoint, { signal: controller.signal }), {
    fetch: async (_input, options) => {
      controller.abort();
      options.signal.throwIfAborted();
    },
  });
  assert.equal(response.status, 504);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match((await response.json()).error, /try again/i);
});
