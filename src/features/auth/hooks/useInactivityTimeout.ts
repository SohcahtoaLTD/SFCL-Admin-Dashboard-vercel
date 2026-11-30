'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SESSION_ACTIVITY_KEY } from '@/lib/auth-session-client';

/** Interactions that prove the user is present. `scroll` is caught in the capture phase. */
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];

/** Activity is recorded at most this often, keeping high-frequency events cheap. */
const ACTIVITY_THROTTLE_MS = 1_000;

export interface UseInactivityTimeoutOptions {
  timeoutMs: number;
  warningMs: number;
  onTimeout: () => void;
}

export interface UseInactivityTimeoutResult {
  /** Whole seconds until sign-out while the warning is shown; `null` otherwise. */
  secondsLeft: number | null;
  staySignedIn: () => void;
}

function readSharedActivity(): number | null {
  try {
    const value = Number(window.localStorage.getItem(SESSION_ACTIVITY_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeSharedActivity(at: number): void {
  try {
    window.localStorage.setItem(SESSION_ACTIVITY_KEY, String(at));
  } catch {
    // Without storage, each tab still times out on its own activity.
  }
}

/**
 * Tracks user inactivity against a wall-clock deadline, so throttled background
 * timers and sleeping devices still time out on schedule. Once the warning is
 * showing, only `staySignedIn` extends the session.
 */
export function useInactivityTimeout({
  timeoutMs,
  warningMs,
  onTimeout,
}: UseInactivityTimeoutOptions): UseInactivityTimeoutResult {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);
  const extendRef = useRef<() => void>(() => {});

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    let deadline = 0;
    let lastRecordedAt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hasTimedOut = false;

    const evaluate = () => {
      clearTimeout(timer);
      if (hasTimedOut) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        hasTimedOut = true;
        setSecondsLeft(0);
        onTimeoutRef.current();
        return;
      }
      if (remaining <= warningMs) {
        setSecondsLeft(Math.ceil(remaining / 1000));
        // Wake on the next whole-second boundary to keep the countdown exact.
        timer = setTimeout(evaluate, remaining % 1000 || 1000);
        return;
      }
      setSecondsLeft(null);
      timer = setTimeout(evaluate, remaining - warningMs);
    };

    const extend = (at: number, share: boolean) => {
      lastRecordedAt = at;
      deadline = at + timeoutMs;
      if (share) writeSharedActivity(at);
      evaluate();
    };

    const recordActivity = () => {
      const now = Date.now();
      if (hasTimedOut || deadline - now <= warningMs) return;
      if (now - lastRecordedAt < ACTIVITY_THROTTLE_MS) return;
      extend(now, true);
    };

    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key !== SESSION_ACTIVITY_KEY || hasTimedOut) return;
      const at = Number(event.newValue);
      if (Number.isFinite(at) && at > lastRecordedAt) extend(at, false);
    };

    extendRef.current = () => {
      if (!hasTimedOut) extend(Date.now(), true);
    };

    // Activity is shared across tabs and survives reloads, so a session left idle
    // in a closed or discarded tab still times out when the app is reopened.
    // Login clears the record, so a new session never inherits an old one.
    const lastActivity = readSharedActivity();
    if (lastActivity !== null && Date.now() - lastActivity >= timeoutMs) {
      deadline = lastActivity + timeoutMs;
      evaluate();
    } else {
      // Opening the app is activity, and it keeps any other open tab alive too.
      extend(Date.now(), true);
    }

    ACTIVITY_EVENTS.forEach((type) =>
      window.addEventListener(type, recordActivity, { capture: true, passive: true }),
    );
    window.addEventListener('storage', syncFromOtherTab);
    // Returning to a hidden tab re-checks the deadline instead of counting as activity.
    document.addEventListener('visibilitychange', evaluate);

    return () => {
      clearTimeout(timer);
      extendRef.current = () => {};
      ACTIVITY_EVENTS.forEach((type) =>
        window.removeEventListener(type, recordActivity, { capture: true }),
      );
      window.removeEventListener('storage', syncFromOtherTab);
      document.removeEventListener('visibilitychange', evaluate);
    };
  }, [timeoutMs, warningMs]);

  const staySignedIn = useCallback(() => extendRef.current(), []);

  return { secondsLeft, staySignedIn };
}
