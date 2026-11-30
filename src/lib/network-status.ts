/**
 * Tracks whether the app can reach its own server, for the offline/online toasts
 * and for pausing data fetching. Two signals feed it: the browser's
 * `online`/`offline` events (instant, but blind to "connected with no internet")
 * and network failures reported by `apiFetch` (which catch that case). While
 * offline it checks `/api/health` with a backoff until a request gets through.
 */

export type NetworkStatus = 'online' | 'offline';

/** One failed request can be a blip; this many in a row means the connection is down. */
const FAILURE_THRESHOLD = 2;
const PROBE_MIN_DELAY_MS = 5_000;
const PROBE_MAX_DELAY_MS = 30_000;
export const HEALTH_CHECK_PATH = '/api/health';

let status: NetworkStatus = 'online';
let consecutiveFailures = 0;
let probeDelay = PROBE_MIN_DELAY_MS;
let probeTimer: ReturnType<typeof setTimeout> | null = null;
let isProbing = false;
let hasStarted = false;
const listeners = new Set<() => void>();

function setStatus(next: NetworkStatus) {
  if (status === next) return;
  status = next;
  if (next === 'offline') {
    probeDelay = PROBE_MIN_DELAY_MS;
    scheduleProbe(probeDelay);
  } else {
    stopProbe();
  }
  listeners.forEach((listener) => listener());
}

function stopProbe() {
  if (probeTimer) clearTimeout(probeTimer);
  probeTimer = null;
}

function scheduleProbe(delay: number) {
  stopProbe();
  probeTimer = setTimeout(() => void probe(), delay);
}

async function probe() {
  if (isProbing) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (status === 'offline') {
      probeDelay = Math.min(probeDelay * 2, PROBE_MAX_DELAY_MS);
      scheduleProbe(probeDelay);
    }
    return;
  }
  isProbing = true;
  try {
    // Plain fetch, not `apiFetch`: a failed check must not count as another failure.
    const response = await fetch(HEALTH_CHECK_PATH, { cache: 'no-store' });
    if (response.ok) {
      reportNetworkSuccess();
      return;
    }
  } catch {
    // Still unreachable; try again after a longer wait.
  } finally {
    isProbing = false;
  }
  if (status === 'offline') {
    probeDelay = Math.min(probeDelay * 2, PROBE_MAX_DELAY_MS);
    scheduleProbe(probeDelay);
  }
}

function start() {
  if (hasStarted || typeof window === 'undefined') return;
  hasStarted = true;
  window.addEventListener('offline', () => setStatus('offline'));
  // The browser regaining a network does not prove the server is reachable.
  window.addEventListener('online', () => void probe());
  if (typeof navigator !== 'undefined' && navigator.onLine === false) setStatus('offline');
}

/** Called by `apiFetch` when a request could not reach the server at all. */
export function reportNetworkFailure() {
  // Server-side requests (route handlers, server components) say nothing about the user's connection.
  if (typeof window === 'undefined') return;
  consecutiveFailures += 1;
  if (consecutiveFailures >= FAILURE_THRESHOLD) setStatus('offline');
}

/** Called whenever a request gets any response, which proves the server is reachable. */
export function reportNetworkSuccess() {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  consecutiveFailures = 0;
  setStatus('online');
}

export function subscribeToNetworkStatus(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getNetworkStatus(): NetworkStatus {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  return status;
}

/** The server always renders as online; the browser corrects it after hydration. */
export function getServerNetworkStatus(): NetworkStatus {
  return 'online';
}

/** Test-only: returns the module to its initial state. */
export function resetNetworkStatusForTests() {
  stopProbe();
  status = 'online';
  consecutiveFailures = 0;
  probeDelay = PROBE_MIN_DELAY_MS;
  isProbing = false;
  listeners.clear();
}
