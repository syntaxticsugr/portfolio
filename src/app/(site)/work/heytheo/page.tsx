import CaseStudyPage from '../../../../views/CaseStudyPage';
import { pageMetadata, StructuredData } from '../../../../lib/seo';

export const metadata = pageMetadata('heytheo');

export default function Page() {
  return (
    <div className="case-page">
      <StructuredData page="heytheo" />
      <CaseStudyPage companyKey="heytheo" />
    </div>
  );
}
