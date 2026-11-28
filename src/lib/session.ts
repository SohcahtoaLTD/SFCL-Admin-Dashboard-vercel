import { SESSION_CLEARED_HEADER, type SignOutReason } from '@/lib/sign-out-reason';

/** Ends the HttpOnly server session through the same-origin logout route. */
export async function clearSession(reason?: SignOutReason): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    cache: 'no-store',
    ...(reason
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        }
      : {}),
  });
  if (response.headers.get(SESSION_CLEARED_HEADER) !== '1') {
    throw new Error('The server could not end the session.');
  }
}
