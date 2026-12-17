'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AUTHENTICATION_FAILURE_EVENT } from '@/lib/auth-session-client';
import { clearSession } from '@/lib/session';
import { getDefaultReportingYear } from '@/lib/reporting-year';
import { ReportingYearProvider } from '@/hooks/useReportingYear';
import { Sidebar } from './Sidebar';
import { TopBar, type TopBarProps } from './TopBar';

/**
 * Dashboard frame. From `lg` up the sidebar is a fixed column; below that it is a
 * slide-in drawer opened from the top bar's menu button, so content gets the full width.
 */
function AppShell({
  children,
  initialReportingYear = getDefaultReportingYear(),
  showAuditTrail = true,
  ...topBarProps
}: TopBarProps & {
  initialReportingYear?: number;
  showAuditTrail?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isHandlingAuthFailureRef = useRef(false);
  // Stable identity: the drawer's focus/scroll-lock effect depends on it.
  const closeNav = useCallback(() => setNavOpen(false), []);

  useEffect(() => {
    function handleAuthenticationFailure() {
      if (isHandlingAuthFailureRef.current) return;
      isHandlingAuthFailureRef.current = true;
      toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
      void clearSession().finally(() => {
        router.replace('/login');
        router.refresh();
      });
    }

    window.addEventListener(AUTHENTICATION_FAILURE_EVENT, handleAuthenticationFailure);
    return () =>
      window.removeEventListener(AUTHENTICATION_FAILURE_EVENT, handleAuthenticationFailure);
  }, [router]);

  return (
    <ReportingYearProvider initialYear={initialReportingYear}>
      <div className="flex h-dvh overflow-x-hidden bg-cream">
        <Sidebar
          open={navOpen}
          onClose={closeNav}
          returnFocusRef={menuButtonRef}
          showAuditTrail={showAuditTrail}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden">
          <TopBar
            {...topBarProps}
            onMenuClick={() => setNavOpen(true)}
            menuOpen={navOpen}
            menuButtonRef={menuButtonRef}
          />
          <main
            data-dashboard-main
            className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-cream-dark"
          >
            {children}
          </main>
        </div>
      </div>
    </ReportingYearProvider>
  );
}

export { AppShell };
