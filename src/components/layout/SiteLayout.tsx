import type { ReactNode } from 'react';
import { site } from '../../content';
import { Header } from './Header';
import { Footer } from './Footer';
import { BackToTop } from './BackToTop';
import { SiteNavigation } from './SiteNavigation';

export function SiteLayout({ children }: { children: ReactNode }) {
  const { navigation, brand } = site.shared;
  return (
    <SiteNavigation sections={navigation.items.map((item) => item.section)}>
      <a href="#main" className="skip-link">
        {navigation.skipLabel}
      </a>
      <Header navigation={navigation} brand={brand} />
      {children}
      <Footer />
      <BackToTop label={navigation.backToTopLabel} />
    </SiteNavigation>
  );
}
