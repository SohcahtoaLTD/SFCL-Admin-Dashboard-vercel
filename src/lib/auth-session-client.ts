/** Browser event used by the shared API client when the server session expires. */
export const AUTHENTICATION_FAILURE_EVENT = 'sfcl-admin:authentication-failure';

/** LocalStorage key used to synchronize user activity across browser tabs. */
export const SESSION_ACTIVITY_KEY = 'sfcl-admin:session-activity';

/** Browser event used by the shared API client when the server session expires. */
export function notifyAuthenticationFailure(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTHENTICATION_FAILURE_EVENT));
  }
}

/** Removes shared cross-tab inactivity tracking state. */
export function clearSessionActivity(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_ACTIVITY_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}

/** Clears per-tab sessionStorage data on sign-out. */
export function clearSessionStorageData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}
