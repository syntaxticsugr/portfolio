import type { ReactNode } from 'react';
import { SiteLayout } from '../../components/layout/SiteLayout';

/** Persistent site chrome; the standalone print route is outside this group. */
export default function PortfolioLayout({ children }: { children: ReactNode }) {
  return <SiteLayout>{children}</SiteLayout>;
}
