'use client';

import { useEffect } from 'react';

/**
 * Reloads a page the browser restored from its back/forward cache, so the
 * server decides again whether it may be shown (for example after sign-out).
 */
export function useReloadOnPageRestore(): void {
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);
}
