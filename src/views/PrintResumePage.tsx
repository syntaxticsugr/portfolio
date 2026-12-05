import Link from 'next/link';
import { site } from '../content';
import { routes } from '../lib/routes';
import { driveFileLinks } from '../lib/drive-file';
import { Wordmark } from '../components/layout/Wordmark';
import { Footer } from '../components/layout/Footer';
import { Heading, Star } from '../components/ui';
import { PdfViewer } from '../components/resume/PdfViewer';
import './print-resume.css';

export default function PrintResumePage() {
  const { print, shared } = site;
  const { viewUrl } = driveFileLinks(print.document.url);

  return (
    <>
      <a href="#main" className="skip-link">
        {shared.navigation.skipLabel}
      </a>
      <header className="print-header shell">
        <Wordmark href={routes.home} brand={shared.brand} />
        <nav aria-label={print.actionsLabel}>
          <Link className="print-back" href={routes.resume}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m15 6-6 6 6 6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {print.backLabel}
          </Link>
        </nav>
      </header>
      <main className="print-document shell" id="main">
        <header className="print-document-heading">
          <div className="print-intro">
            <p className="print-byline eyebrow">
              <Star />
              <span>{shared.identity.name}</span>
            </p>
            <h1>
              <Heading copy={print.heading} />
            </h1>
            <p className="print-description">{print.document.description}</p>
          </div>
          <a
            className="print-open-link button button-coral"
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {print.printLabel}
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 18 18 6M6 6h12v12"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </header>
        <section className="print-viewer" aria-label={print.document.title}>
          <PdfViewer src="/api/resume.pdf" title={print.document.title} copy={print.viewer} />
          <p className="print-fallback">
            <span>{print.document.fallbackText}</span>{' '}
            <a href={viewUrl} target="_blank" rel="noopener noreferrer">
              {print.document.linkLabel}
              <span aria-hidden="true">↗</span>
            </a>
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
