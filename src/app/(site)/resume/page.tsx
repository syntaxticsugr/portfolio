import ResumePage from '../../../views/ResumePage';
import { pageMetadata, StructuredData } from '../../../lib/seo';

export const metadata = pageMetadata('resume');

export default function Page() {
  return (
    <div className="resume-page">
      <StructuredData page="resume" />
      <ResumePage />
    </div>
  );
}
