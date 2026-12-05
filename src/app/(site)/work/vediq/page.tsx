import CaseStudyPage from '../../../../views/CaseStudyPage';
import { pageMetadata, StructuredData } from '../../../../lib/seo';

export const metadata = pageMetadata('vediq');

export default function Page() {
  return (
    <div className="case-page">
      <StructuredData page="vediq" />
      <CaseStudyPage companyKey="vediq" />
    </div>
  );
}
