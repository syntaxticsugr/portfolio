import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../../src/server/worker.ts';

const endpoint = 'https://syntaxticsugr.com/api/resume.pdf';
const bytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const upstream = () => new Response(bytes, { headers: { 'Content-Type': 'application/pdf' } });
const noAssets = { ASSETS: { fetch: () => assert.fail('PDF requests must not reach assets.') } };

function withCache(t, cache) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: cache } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'caches', previous);
    else delete globalThis.caches;
  });
}

test('the exact PDF route reaches the handler and returns its verified content', async (t) => {
  const source = t.mock.method(globalThis, 'fetch', async () => upstream());
  const response = await worker.fetch(new Request(endpoint), noAssets);
  assert.equal(source.mock.callCount(), 1);
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test('all other paths preserve the original request and the assets response, including 404s', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('Asset routes must not fetch Drive.'));
  for (const path of ['/resume-print', '/missing', '/api/missing', '/api/resume.pdf/extra']) {
    const request = new Request(`https://syntaxticsugr.com${path}`, {
      headers: { 'X-Request-Marker': 'unchanged' },
    });
    const response = new Response('<html>Custom not found</html>', {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
    assert.equal(
      await worker.fetch(request, {
        ASSETS: {
          fetch: async (forwarded) => {
            assert.equal(forwarded, request);
            return response;
          },
        },
      }),
      response,
    );
  }
});

test('query overrides and unsupported PDF methods stay uncached and do not fetch upstream', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    assert.fail('Invalid requests cannot fetch Drive.'),
  );
  withCache(t, {
    match: () => assert.fail('Invalid requests cannot read the PDF cache.'),
    put: () => assert.fail('Invalid requests cannot write the PDF cache.'),
  });
  const altered = await worker.fetch(new Request(`${endpoint}?url=https://example.com`), noAssets);
  assert.equal(altered.status, 404);
  assert.equal(altered.headers.get('cache-control'), 'no-store');
  const unsupported = await worker.fetch(new Request(endpoint, { method: 'POST' }), noAssets);
  assert.equal(unsupported.status, 405);
  assert.equal(unsupported.headers.get('allow'), 'GET, HEAD');
});

test('each GET fetches the current PDF without reading or writing the old edge cache', async (t) => {
  const revised = new TextEncoder().encode('%PDF-1.4\n% New public résumé\n%%EOF\n');
  let calls = 0;
  const source = t.mock.method(globalThis, 'fetch', async (_input, options) => {
    calls += 1;
    assert.equal(options.cache, 'no-store');
    return new Response(calls === 1 ? bytes : revised, {
      headers: { 'Content-Type': 'application/pdf' },
    });
  });
  withCache(t, {
    match: () => assert.fail('PDF requests cannot read an old cached file.'),
    put: () => assert.fail('PDF requests cannot store a cached file.'),
  });
  const first = await worker.fetch(new Request(endpoint), noAssets);
  assert.equal(first.status, 200);
  assert.deepEqual(new Uint8Array(await first.arrayBuffer()), bytes);
  const second = await worker.fetch(
    new Request(endpoint, { headers: { 'If-None-Match': '"old-pdf"' } }),
    noAssets,
  );
  assert.equal(second.status, 200);
  assert.deepEqual(new Uint8Array(await second.arrayBuffer()), revised);
  for (const header of ['cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control'])
    assert.equal(second.headers.get(header), 'no-store');
  assert.equal(second.headers.get('etag'), null);
  assert.equal(source.mock.callCount(), 2);
});

test('an upstream failure is returned without falling back to an older cached PDF', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Unavailable', { status: 503 }));
  withCache(t, {
    match: () => assert.fail('An old file must not mask an upstream failure.'),
    put: () => assert.fail('Failures must not be cached.'),
  });
  const unavailable = await worker.fetch(new Request(endpoint), noAssets);
  assert.equal(unavailable.status, 502);
  for (const header of ['cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control'])
    assert.equal(unavailable.headers.get(header), 'no-store');
});
