import { site } from '../../content';
import { routes } from '../../lib/routes';
import { Wordmark } from './Wordmark';

export function Footer() {
  return (
    <footer className="site-footer shell">
      <Wordmark href={`${routes.home}#top`} brand={site.shared.brand} footer />
      <p>{site.shared.footer.tagline}</p>
      <span className="footer-note">{site.shared.footer.note}</span>
    </footer>
  );
}
