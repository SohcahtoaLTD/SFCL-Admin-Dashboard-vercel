'use client';

import { useCallback } from 'react';
import { INACTIVITY_TIMEOUT_MS, INACTIVITY_WARNING_MS } from '@/config/constants';
import { useReloadOnPageRestore } from '@/hooks/useReloadOnPageRestore';
import { useSignOut } from '@/lib/use-sign-out';
import { useInactivityTimeout } from '../hooks/useInactivityTimeout';
import { InactivityWarningDialog } from './InactivityWarningDialog';

/** Session lifecycle for authenticated pages: inactivity sign-out and no restored views. */
export function AuthenticatedSessionGuard() {
  const { signOut, isSigningOut } = useSignOut();
  useReloadOnPageRestore();

  // A failed attempt leaves the dialog in its failed state with a retry action.
  const signOutForInactivity = useCallback(() => void signOut('inactivity'), [signOut]);

  const { secondsLeft, staySignedIn } = useInactivityTimeout({
    timeoutMs: INACTIVITY_TIMEOUT_MS,
    warningMs: INACTIVITY_WARNING_MS,
    onTimeout: signOutForInactivity,
  });

  return (
    <InactivityWarningDialog
      open={secondsLeft !== null}
      secondsLeft={secondsLeft ?? 0}
      hasTimedOut={secondsLeft === 0}
      isSigningOut={isSigningOut}
      onStaySignedIn={staySignedIn}
      onRetrySignOut={signOutForInactivity}
    />
  );
}
