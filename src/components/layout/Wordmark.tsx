import Link from 'next/link';
import type { Route } from 'next';
import type { BrandCopy } from '../../content/types';

export function Wordmark({
  href,
  brand,
  footer = false,
}: {
  href: Route;
  brand: BrandCopy;
  footer?: boolean;
}) {
  const className = `wordmark${footer ? ' footer-wordmark' : ''}`;
  const word = (
    <span>
      {brand.primary}
      <span className="wordmark-soft">{brand.secondary}</span>
      <span className="wordmark-dot" aria-hidden="true">
        {brand.suffix}
      </span>
    </span>
  );
  return href.startsWith('#') ? (
    <a className={className} href={href} aria-label={brand.homeLabel}>
      {word}
    </a>
  ) : (
    <Link className={className} href={href} aria-label={brand.homeLabel}>
      {word}
    </Link>
  );
}
