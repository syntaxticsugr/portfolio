import { useEffect, useState } from 'react';
import { sectionAtPosition } from '../lib/scroll-section';

export function useScrollPosition(home: boolean, sections: readonly string[]) {
  const [currentSection, setCurrentSection] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setShowBackToTop(window.scrollY > 400);
      if (!home) return;
      const readingLine =
        (document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0) + 100;
      const positions = sections.flatMap((section) => {
        const element = document.getElementById(section);
        return element ? [{ id: section, top: element.getBoundingClientRect().top }] : [];
      });
      const atBottom =
        window.scrollY > 0 &&
        window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      setCurrentSection(sectionAtPosition(positions, readingLine, atBottom));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    const header = document.querySelector('.site-header');
    if (header) observer.observe(header);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('toggle', schedule, true);
    let active = true;
    document.fonts.ready.then(() => {
      if (active) schedule();
    });
    schedule();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('toggle', schedule, true);
    };
  }, [home, sections]);

  return { currentSection: home ? currentSection : null, showBackToTop };
}
