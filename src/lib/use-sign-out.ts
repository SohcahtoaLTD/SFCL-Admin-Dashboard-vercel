'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { clearSessionActivity, clearSessionStorageData } from '@/lib/auth-session-client';
import { clearSession } from '@/lib/session';
import { getSignedOutLoginPath, type SignOutReason } from '@/lib/sign-out-reason';

/**
 * Shared by every caller (logout dialog, inactivity timeout) so a second
 * trigger cannot send another request, and every caller shows the same
 * progress. It stays set once navigation starts, because the page is leaving.
 */
let isSignOutInFlight = false;
const listeners = new Set<() => void>();

function setSignOutInFlight(value: boolean): void {
  isSignOutInFlight = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => isSignOutInFlight;
const getServerSnapshot = () => false;

export interface UseSignOutResult {
  /** Resolves `false` only when this browser could not be signed out. */
  signOut: (reason: SignOutReason) => Promise<boolean>;
  isSigningOut: boolean;
}

/**
 * Ends the current session and leaves the authenticated app with a full
 * document replacement, so no in-memory state, query cache or history entry
 * can restore the signed-in view.
 */
export function useSignOut(): UseSignOutResult {
  const isSigningOut = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const signOut = useCallback(async (reason: SignOutReason) => {
    if (isSignOutInFlight) return true;
    setSignOutInFlight(true);
    try {
      await clearSession(reason);
    } catch {
      setSignOutInFlight(false);
      return false;
    }
    clearSessionStorageData();
    clearSessionActivity();
    window.location.replace(getSignedOutLoginPath(reason));
    return true;
  }, []);

  return { signOut, isSigningOut };
}
