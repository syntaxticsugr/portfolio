import Link from 'next/link';
import { site } from '../content';
import { routes } from '../lib/routes';
import './not-found.css';

export default function NotFoundPage() {
  const copy = site.notFound;
  return (
    <main id="main" className="not-found shell">
      <span className="eyebrow accent">404</span>
      <h1>{copy.heading}</h1>
      <p>{copy.description}</p>
      <div className="not-found-actions">
        <Link className="button button-coral" href={routes.home}>
          {copy.homeLabel}
        </Link>
        <Link className="plain-link" href={routes.resume}>
          {copy.resumeLabel}
        </Link>
      </div>
    </main>
  );
}
