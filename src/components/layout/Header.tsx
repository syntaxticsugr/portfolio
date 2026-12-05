'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import type { BrandCopy, NavigationCopy } from '../../content/types';
import { routes } from '../../lib/routes';
import { PageIcon } from '../ui';
import { Wordmark } from './Wordmark';
import { useSiteNavigation } from './SiteNavigation';

interface HeaderProps {
  navigation: NavigationCopy;
  brand: BrandCopy;
}
const mobileQuery = '(max-width: 650px)';
const getMobileSnapshot = () => window.matchMedia(mobileQuery).matches;
const getServerSnapshot = () => false;

export function Header({ navigation: copy, brand }: HeaderProps) {
  const { pathname, home, resume, currentSection } = useSiteNavigation();
  const [menuState, setMenuState] = useState({ pathname, open: false });
  // Reset on every route transition, including browser history navigation.
  // Comparing stored state also prevents an old menu reopening on return.
  if (menuState.pathname !== pathname) setMenuState({ pathname, open: false });
  const open = menuState.pathname === pathname && menuState.open;
  const setOpen = useCallback(
    (value: boolean) => setMenuState({ pathname, open: value }),
    [pathname],
  );
  const header = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const pendingFocus = useRef<HTMLElement | null>(null);

  // A browser subscription gives matching server/hydration output without a
  // synchronous state update in an effect. Preserve focused controls on resize.
  const subscribeToViewport = useCallback(
    (notify: () => void) => {
      const query = window.matchMedia(mobileQuery);
      const update = () => {
        const focused =
          document.activeElement === document.body ? lastFocus.current : document.activeElement;
        if (focused instanceof HTMLElement && header.current?.contains(focused)) {
          pendingFocus.current =
            !query.matches && focused === menu.current
              ? (nav.current?.querySelector('a') ?? null)
              : focused;
          if (query.matches && nav.current?.contains(focused)) setOpen(true);
        }
        if (!query.matches) setOpen(false);
        notify();
      };
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    },
    [setOpen],
  );
  const mobile = useSyncExternalStore(subscribeToViewport, getMobileSnapshot, getServerSnapshot);

  useEffect(() => {
    pendingFocus.current?.focus({ preventScroll: true });
    pendingFocus.current = null;
  }, [mobile]);

  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const measure = () =>
      document.documentElement.style.setProperty(
        '--header-height',
        `${element.getBoundingClientRect().height}px`,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--header-height');
    };
  }, []);

  useEffect(() => {
    const outside = (event: Event) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) {
        lastFocus.current = null;
        setOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        menu.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, setOpen]);

  const navigation = (
    <nav
      key="navigation"
      ref={nav}
      id="primary-nav"
      className={`main-nav${open ? ' is-open' : ''}`}
      aria-label={copy.label}
    >
      {copy.items.map((item) =>
        home ? (
          <a
            key={item.section}
            href={`#${item.section}`}
            aria-current={currentSection === item.section ? 'location' : undefined}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </a>
        ) : (
          <Link
            key={item.section}
            href={`${routes.home}#${item.section}`}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
  const resumeLink = (
    <Link
      key="resume"
      className="resume-link"
      href={routes.resume}
      aria-current={resume ? 'page' : undefined}
      onClick={() => setOpen(false)}
    >
      {copy.resumeLabel} <PageIcon />
    </Link>
  );
  const menuButton = (
    <button
      key="menu"
      ref={menu}
      className="menu-toggle"
      type="button"
      aria-controls="primary-nav"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      {copy.menuLabel}
      <span aria-hidden="true">+</span>
    </button>
  );

  return (
    <header
      className="site-header"
      ref={header}
      onFocusCapture={(event) => {
        lastFocus.current = event.target as HTMLElement;
      }}
    >
      <div className="header-inner shell">
        <Wordmark key="brand" href={home ? '#top' : routes.home} brand={brand} />
        {mobile ? [resumeLink, menuButton, navigation] : [navigation, resumeLink, menuButton]}
      </div>
    </header>
  );
}
