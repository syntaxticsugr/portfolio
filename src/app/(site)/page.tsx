import HomePage from '../../views/HomePage';
import { pageMetadata, StructuredData } from '../../lib/seo';

export const metadata = pageMetadata('home');

export default function Page() {
  return (
    <div className="home-page">
      <StructuredData page="home" />
      <HomePage />
    </div>
  );
}
