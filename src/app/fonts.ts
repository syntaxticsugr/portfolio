import localFont from 'next/font/local';

// Source fonts stay private; Next publishes hashed assets and handles preload
// links and a metric-adjusted Arial fallback while Manrope is loading.
export const manrope = localFont({
  src: '../assets/fonts/manrope-latin.woff2',
  weight: '200 800',
  style: 'normal',
  display: 'swap',
  variable: '--font-manrope',
  fallback: ['Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
});

export const plexMono = localFont({
  src: '../assets/fonts/ibm-plex-mono-latin.woff2',
  weight: '400',
  style: 'normal',
  display: 'swap',
  variable: '--font-plex-mono',
  fallback: ['monospace'],
  // Next's automatic fallbacks are proportional fonts. Keep labels monospace.
  adjustFontFallback: false,
});
