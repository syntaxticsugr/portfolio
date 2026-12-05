'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { routes } from '../../lib/routes';
import { useScrollPosition } from '../../hooks/useScrollPosition';

interface NavigationState {
  pathname: string;
  home: boolean;
  resume: boolean;
  currentSection: string | null;
  showBackToTop: boolean;
}

const NavigationContext = createContext<NavigationState | null>(null);

/** One scroll subscription; page content remains server-rendered children. */
export function SiteNavigation({
  sections,
  children,
}: {
  sections: readonly string[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const home = pathname === routes.home;
  const scroll = useScrollPosition(home, sections);
  return (
    <NavigationContext value={{ pathname, home, resume: pathname === routes.resume, ...scroll }}>
      {children}
    </NavigationContext>
  );
}

export function useSiteNavigation() {
  const state = useContext(NavigationContext);
  if (!state) throw new Error('Site navigation controls must be inside SiteLayout.');
  return state;
}
