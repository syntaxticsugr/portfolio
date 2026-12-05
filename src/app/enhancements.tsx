'use client';

import { useEffect } from 'react';

/** Native links/content remain usable before hydration and with JavaScript disabled. */
export function Enhancements() {
  useEffect(() => {
    document.documentElement.classList.add('js');
    return () => document.documentElement.classList.remove('js');
  }, []);
  return null;
}
