import { site } from '../content';
import { isPreview } from '../lib/seo';
import { SiteLayout } from '../components/layout/SiteLayout';
import NotFoundPage from '../views/NotFoundPage';

export const metadata = {
  title: site.notFound.pageTitle,
  description: site.notFound.description,
  robots: { index: false, follow: !isPreview },
};

export default function NotFound() {
  return (
    <div className="not-found-page">
      <SiteLayout>
        <NotFoundPage />
      </SiteLayout>
    </div>
  );
}
