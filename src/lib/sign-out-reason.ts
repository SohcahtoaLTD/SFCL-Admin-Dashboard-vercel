/** Why a session ended; carried to the logout route for logging and to Login for the notice. */
export type SignOutReason = 'user' | 'inactivity';

const SIGN_OUT_REASONS: readonly SignOutReason[] = ['user', 'inactivity'];

/** Set by the logout route on every response sent after it expired the session cookies. */
export const SESSION_CLEARED_HEADER = 'X-Session-Cleared';

/** Query parameter Login reads to explain why the user was signed out. */
export const SIGN_OUT_REASON_PARAM = 'signedOut';

export function isSignOutReason(value: unknown): value is SignOutReason {
  return typeof value === 'string' && (SIGN_OUT_REASONS as readonly string[]).includes(value);
}

export function getSignedOutLoginPath(reason: SignOutReason): string {
  return `/login?${SIGN_OUT_REASON_PARAM}=${reason}`;
}
