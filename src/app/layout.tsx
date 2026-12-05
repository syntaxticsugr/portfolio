import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { site } from '../content';
import { origin } from '../lib/seo';
import { Enhancements } from './enhancements';
import { manrope, plexMono } from './fonts';
import '../styles/index.css';

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  icons: { icon: { url: '/assets/favicon.svg', type: 'image/svg+xml' } },
};

export const viewport: Viewport = { themeColor: '#101112' };

// Keep the first scripted paint the same size as the hydrated page. Only a
// browser with JavaScript disabled expands the fallback mobile navigation.
const noScriptStyles = `
  html:not(.js) .studio-mode-group,
  html:not(.js) .studio-motion,
  html:not(.js) .pb-controls,
  html:not(.js) .copy-email,
  html:not(.js) .print-page .toolbar button,
  html:not(.js) .menu-toggle { display: none; }
  @media (max-width: 650px) {
    html:not(.js) { scroll-padding-top: 0; }
    html:not(.js) .site-header { position: static; }
    html:not(.js) .main-nav {
      display: flex; position: static; order: 1;
      padding: 0; border: 0; background: none;
    }
  }
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={site.seo.language}
      className={`${manrope.variable} ${plexMono.variable}`}
      data-scroll-behavior="smooth"
    >
      <head>
        <noscript>
          <style>{noScriptStyles}</style>
        </noscript>
      </head>
      <body>
        <Enhancements />
        {children}
      </body>
    </html>
  );
}
