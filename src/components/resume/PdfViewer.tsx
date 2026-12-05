'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFPageProxy, RenderTask, TextLayer } from 'pdfjs-dist';
import { Symbol } from '../ui/Symbol';
import './pdf-viewer.css';

type PdfLibrary = typeof import('pdfjs-dist');
const MIN_ZOOM = 75;
const MAX_ZOOM = 500;
const ZOOM_STEP = 25;
const MAX_CANVAS_PIXELS = 16_000_000;

export interface PdfViewerCopy {
  loadingLabel: string;
  loadingDescription: string;
  errorTitle: string;
  errorDescription: string;
  retryLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  resetZoomLabel: string;
  zoomLabel: string;
  pageLabel: string;
  renderingLabel: string;
}

interface PdfViewerProps {
  src: string;
  title: string;
  copy: PdfViewerCopy;
}

function externalLink(value: unknown) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function PdfPage({
  page,
  library,
  width,
  label,
  renderingLabel,
  onReady,
  onError,
}: {
  page: PDFPageProxy;
  library: PdfLibrary;
  width: number;
  label: string;
  renderingLabel: string;
  onReady: () => void;
  onError: () => void;
}) {
  const layers = useRef<HTMLDivElement>(null);
  const [renderedWidth, setRenderedWidth] = useState(0);
  const original = page.getViewport({ scale: 1 });
  const height = (width * original.height) / original.width;
  const rendering = renderedWidth !== width;

  useEffect(() => {
    if (!layers.current || width <= 0) return;
    const host = layers.current;
    let active = true;
    let task: RenderTask | undefined;
    let textLayer: TextLayer | undefined;
    const viewport = page.getViewport({ scale: width / original.width });
    const canvas = document.createElement('canvas');
    canvas.className = 'pdf-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    // Keep high-DPI text crisp without allocating an unbounded canvas when zoomed.
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)),
      8192 / Math.max(viewport.width, viewport.height),
    );
    canvas.width = Math.ceil(viewport.width * pixelRatio);
    canvas.height = Math.ceil(viewport.height * pixelRatio);
    const text = document.createElement('div');
    text.className = 'pdf-text-layer';
    text.style.setProperty('--total-scale-factor', String(viewport.scale * page.userUnit));
    const annotations = document.createElement('div');
    annotations.className = 'pdf-annotations';

    async function render() {
      try {
        task = page.render({
          canvas,
          viewport,
          transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });
        const [content, links] = await Promise.all([
          page.getTextContent(),
          page.getAnnotations({ intent: 'display' }) as Promise<unknown[]>,
          task.promise,
        ]);
        if (!active) return;
        textLayer = new library.TextLayer({
          textContentSource: content,
          container: text,
          viewport,
        });
        await textLayer.render();
        if (!active) return;

        for (const value of links) {
          if (!value || typeof value !== 'object') continue;
          const annotation = value as Record<string, unknown>;
          if (annotation.annotationType !== library.AnnotationType.LINK) continue;
          const href = externalLink(annotation.url);
          if (
            !href ||
            !Array.isArray(annotation.rect) ||
            annotation.rect.length !== 4 ||
            !annotation.rect.every(
              (number) => typeof number === 'number' && Number.isFinite(number),
            )
          )
            continue;
          const [x1, y1] = viewport.convertToViewportPoint(annotation.rect[0], annotation.rect[1]);
          const [x2, y2] = viewport.convertToViewportPoint(annotation.rect[2], annotation.rect[3]);
          const link = document.createElement('a');
          link.href = href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.setAttribute('aria-label', href);
          link.style.left = `${Math.min(x1, x2)}px`;
          link.style.top = `${Math.min(y1, y2)}px`;
          link.style.width = `${Math.abs(x2 - x1)}px`;
          link.style.height = `${Math.abs(y2 - y1)}px`;
          annotations.append(link);
        }

        host.replaceChildren(canvas, text, annotations);
        setRenderedWidth(width);
        onReady();
      } catch {
        if (active) onError();
      }
    }
    void render();
    return () => {
      active = false;
      task?.cancel();
      textLayer?.cancel();
      // React keeps the previous canvas visible while a new zoom level renders.
    };
  }, [library, onError, onReady, original.width, page, width]);

  return (
    <figure className="pdf-page" style={{ width }} aria-label={label}>
      <div className="pdf-sheet" style={{ height }} data-rendering={rendering || undefined}>
        <div ref={layers} className="pdf-layers" />
        {rendering && (
          <span className="pdf-rendering" role="status">
            {renderingLabel}
          </span>
        )}
      </div>
      <figcaption className="pdf-page-caption">{label}</figcaption>
    </figure>
  );
}

function PdfDocument({ src, title, copy, onRetry }: PdfViewerProps & { onRetry: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [loaded, setLoaded] = useState<{ library: PdfLibrary; pages: PDFPageProxy[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [firstPageReady, setFirstPageReady] = useState(false);
  const ready = useCallback(() => setFirstPageReady(true), []);
  const fail = useCallback(() => setFailed(true), []);
  const baseWidth = Math.min(availableWidth, 800);
  const zoomPercent = zoom === 'fit' ? (availableWidth / (baseWidth || 1)) * 100 : zoom;
  const width = Math.floor(zoom === 'fit' ? availableWidth : (baseWidth * zoom) / 100);

  function changeZoom(direction: 1 | -1) {
    const step =
      direction > 0 ? Math.floor(zoomPercent / ZOOM_STEP) : Math.ceil(zoomPercent / ZOOM_STEP);
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (step + direction) * ZOOM_STEP)));
  }

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries.find((item) => item.target === element);
      if (entry) setAvailableWidth(Math.floor(entry.contentRect.width));
      setViewportWidth(document.documentElement.clientWidth);
    });
    observer.observe(element);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = container.current;
    const page = element?.closest<HTMLElement>('.print-page');
    if (!element || !page || !viewportWidth) return;
    const gutter =
      Number.parseFloat(getComputedStyle(element).getPropertyValue('--shell-gutter')) || 0;
    const canvasWidth =
      firstPageReady && !failed ? Math.max(viewportWidth, width + gutter) : viewportWidth;
    page.style.setProperty('--pdf-viewport-width', `${viewportWidth}px`);
    page.style.setProperty('--pdf-canvas-width', `${canvasWidth}px`);
    // Grow the document symmetrically, then keep its middle in view. Both edges remain reachable.
    window.scrollTo({
      left: Math.max(0, (document.documentElement.scrollWidth - viewportWidth) / 2),
      top: window.scrollY,
      behavior: 'instant',
    });
  }, [failed, firstPageReady, viewportWidth, width]);

  useLayoutEffect(() => {
    const page = container.current?.closest<HTMLElement>('.print-page');
    return () => {
      page?.style.removeProperty('--pdf-viewport-width');
      page?.style.removeProperty('--pdf-canvas-width');
      window.scrollTo({ left: 0, top: window.scrollY, behavior: 'instant' });
    };
  }, []);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      void task?.destroy().catch(() => {});
      if (active) setFailed(true);
    }, 40_000);
    async function load() {
      try {
        const [library, response] = await Promise.all([
          import('pdfjs-dist'),
          fetch(src, { signal: controller.signal, credentials: 'same-origin', cache: 'no-store' }),
        ]);
        if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf'))
          throw new Error('PDF unavailable');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!active) return;
        const assets = `/assets/pdfjs/${library.version}/`;
        library.GlobalWorkerOptions.workerSrc = `${assets}pdf.worker.min.mjs`;
        task = library.getDocument({
          data: bytes,
          cMapUrl: `${assets}cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${assets}standard_fonts/`,
          wasmUrl: `${assets}wasm/`,
          iccUrl: `${assets}iccs/`,
          // No PDF forms, document actions, attachments, or scripting are enabled.
          enableXfa: false,
          disableWorkerRendering: true,
        });
        task.onPassword = () => {
          if (active) setFailed(true);
          void task?.destroy().catch(() => {});
        };
        const document = await task.promise;
        const pageRequests: Promise<PDFPageProxy>[] = [];
        for (let number = 1; number <= document.numPages; number++)
          pageRequests.push(document.getPage(number));
        const pages = await Promise.all(pageRequests);
        if (active) setLoaded({ library, pages });
      } catch {
        if (active) setFailed(true);
      } finally {
        clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [src]);

  const loading = !firstPageReady && !failed;

  return (
    <div
      className="pdf-viewer"
      ref={container}
      role="group"
      aria-label={title}
      data-state={failed ? 'error' : loading ? 'loading' : 'ready'}
    >
      <div className="pdf-toolbar" role="group" aria-label={copy.zoomLabel}>
        <button
          type="button"
          onClick={() => changeZoom(-1)}
          disabled={zoomPercent <= MIN_ZOOM || !firstPageReady || failed}
          aria-label={copy.zoomOutLabel}
          title={copy.zoomOutLabel}
        >
          <span aria-hidden="true">−</span>
        </button>
        <output aria-label={copy.zoomLabel}>
          {availableWidth > 0 ? `${Math.round(zoomPercent)}%` : '—'}
        </output>
        <button
          type="button"
          onClick={() => changeZoom(1)}
          disabled={zoomPercent >= MAX_ZOOM || !firstPageReady || failed}
          aria-label={copy.zoomInLabel}
          title={copy.zoomInLabel}
        >
          <span aria-hidden="true">+</span>
        </button>
        <button
          type="button"
          className="pdf-fit-button"
          onClick={() => setZoom('fit')}
          aria-pressed={zoom === 'fit'}
          disabled={!firstPageReady || failed}
        >
          {copy.resetZoomLabel}
        </button>
      </div>

      {loading && (
        <div className="pdf-loading" role="status">
          <Symbol name="loading" className="pdf-loading-spinner" size={32} />
          <div>
            <p className="pdf-status-title">{loaded ? copy.renderingLabel : copy.loadingLabel}</p>
            <p className="pdf-status-description">{copy.loadingDescription}</p>
          </div>
          <div className="pdf-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      )}

      {failed && (
        <div className="pdf-error" role="alert">
          <p className="pdf-status-title">{copy.errorTitle}</p>
          <p className="pdf-status-description">{copy.errorDescription}</p>
          <button type="button" className="button button-coral" onClick={onRetry}>
            {copy.retryLabel}
          </button>
        </div>
      )}

      {loaded && width > 0 && !failed && (
        <div
          className="pdf-pages"
          data-loading={loading || undefined}
          style={{ width, marginInline: `calc((100% - ${width}px) / 2)` }}
        >
          {loaded.pages.map((page, index) => (
            <PdfPage
              key={page.pageNumber}
              page={page}
              library={loaded.library}
              width={width}
              label={copy.pageLabel
                .replace('{page}', String(index + 1))
                .replace('{total}', String(loaded.pages.length))}
              renderingLabel={copy.renderingLabel}
              onReady={index === 0 ? ready : () => {}}
              onError={fail}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function PdfViewer(props: PdfViewerProps) {
  const [attempt, setAttempt] = useState(0);
  return (
    <PdfDocument
      key={`${props.src}-${attempt}`}
      {...props}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}
