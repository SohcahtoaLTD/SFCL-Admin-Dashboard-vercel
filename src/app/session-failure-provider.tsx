'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AUTHENTICATION_FAILURE_EVENT } from '@/lib/auth-session-client';
import { getSafeReturnPath, isProtectedApplicationPath } from '@/lib/auth-redirect';

/** Handles terminal authenticated-request failures once for protected application routes. */
export function SessionFailureProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const hasRedirectedRef = useRef(false);

  useEffect(() => {
    hasRedirectedRef.current = false;
  }, [pathname]);

  useEffect(() => {
    const handleAuthenticationFailure = () => {
      if (hasRedirectedRef.current || !isProtectedApplicationPath(pathname)) return;

      hasRedirectedRef.current = true;
      const query = window.location.search;
      const returnTo = getSafeReturnPath(`${pathname}${query}`);
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    };

    window.addEventListener(AUTHENTICATION_FAILURE_EVENT, handleAuthenticationFailure);
    return () => {
      window.removeEventListener(AUTHENTICATION_FAILURE_EVENT, handleAuthenticationFailure);
    };
  }, [pathname, router]);

  return children;
}
