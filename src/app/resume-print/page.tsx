import PrintResumePage from '../../views/PrintResumePage';
import { pageMetadata, StructuredData } from '../../lib/seo';

export const metadata = pageMetadata('print');

export default function Page() {
  return (
    <div className="print-page">
      <StructuredData page="print" />
      <PrintResumePage />
    </div>
  );
}
