import { NextRequest } from 'next/server';
import { getPublicApiUrl } from '@/config/env';
import { clearServerSession, getServerRefreshToken } from '@/lib/server/auth-session';
import { crossSiteRequestResponse, isCrossSiteRequest } from '@/lib/server/request-origin';
import { payloadTooLargeResponse, readTextBodyWithLimit } from '@/lib/server/request-body';
import { isSignOutReason, SESSION_CLEARED_HEADER, type SignOutReason } from '@/lib/sign-out-reason';
import { backendFetch } from '@/lib/server/backend-fetch';

const BACKEND_LOGOUT_TIMEOUT_MS = 4_000;
const BACKEND_LOGOUT_ATTEMPTS = 2;

type RevocationOutcome = { kind: 'response'; response: Response } | { kind: 'unreachable' };

/**
 * Revokes the session's tokens upstream. A network failure or 5xx is retried
 * once, because the cookies are cleared afterwards and the browser cannot ask
 * again without its refresh token.
 */
async function revokeBackendSession(
  refreshToken: string,
  deviceId: string,
): Promise<RevocationOutcome> {
  let outcome: RevocationOutcome = { kind: 'unreachable' };
  for (let attempt = 1; attempt <= BACKEND_LOGOUT_ATTEMPTS; attempt += 1) {
    try {
      const response = await backendFetch(new URL('/api/user/auth/logout', getPublicApiUrl()), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refresh_token: refreshToken,
          device_id: deviceId,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(BACKEND_LOGOUT_TIMEOUT_MS),
      });
      outcome = { kind: 'response', response };
      if (response.status < 500 || attempt === BACKEND_LOGOUT_ATTEMPTS) return outcome;
      // Release the failed attempt's connection before retrying.
      await response.body?.cancel();
    } catch {
      outcome = { kind: 'unreachable' };
    }
  }
  return outcome;
}

/** Tells the browser its session cookies were expired, whatever the backend outcome. */
function sessionClearedResponse(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { [SESSION_CLEARED_HEADER]: '1' } });
}

/** Silent server-side audit line; never includes tokens or device identifiers. */
function logSignOut(reason: SignOutReason, upstream: number | 'unreachable' | 'no-session'): void {
  const revoked = typeof upstream === 'number' && (upstream < 400 || upstream === 401);
  const log = revoked || upstream === 'no-session' ? console.info : console.warn;
  log('[auth] sign-out', { reason, upstream, revoked });
}

export async function POST(request: NextRequest) {
  if (isCrossSiteRequest(request)) return crossSiteRequestResponse();
  let deviceId = '';
  let refreshToken: string | null = null;
  let reason: SignOutReason = 'user';

  try {
    const text = await readTextBodyWithLimit(request);
    if (text === null) return payloadTooLargeResponse();
    if (text) {
      const body = JSON.parse(text) as {
        refresh_token?: string;
        device_id?: string;
        device_hash?: string;
        reason?: string;
      };
      if (typeof body.refresh_token === 'string' && body.refresh_token.trim()) {
        refreshToken = body.refresh_token.trim();
      }
      if (typeof body.device_id === 'string' && body.device_id.trim()) {
        deviceId = body.device_id.trim();
      } else if (typeof body.device_hash === 'string' && body.device_hash.trim()) {
        deviceId = body.device_hash.trim();
      }
      if (isSignOutReason(body.reason)) reason = body.reason;
    }
  } catch {
    // Non-JSON or empty body is acceptable
  }

  if (!deviceId) {
    deviceId =
      request.headers.get('x-device-id')?.trim() ||
      request.headers.get('x-device-hash')?.trim() ||
      '';
  }

  if (!refreshToken) {
    refreshToken = await getServerRefreshToken();
  }

  if (refreshToken) {
    const outcome = await revokeBackendSession(refreshToken, deviceId);
    // The browser loses its credentials whatever the backend says, so this
    // device is signed out even when revocation could not be confirmed.
    await clearServerSession();
    logSignOut(reason, outcome.kind === 'response' ? outcome.response.status : 'unreachable');

    if (outcome.kind === 'unreachable') {
      return sessionClearedResponse(
        {
          success: false,
          error: { message: 'Unable to reach authentication service' },
        },
        502,
      );
    }

    const { response } = outcome;
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      // Non-JSON response
    }

    if (response.ok || response.status === 401) {
      return sessionClearedResponse(
        body ?? {
          success: true,
          status_code: 200,
          response_code: '00',
          response_description: 'Logged out',
          data: null,
        },
        200,
      );
    }

    return sessionClearedResponse(
      body ?? {
        success: false,
        error: { message: 'Failed to log out from backend' },
      },
      response.status,
    );
  }

  logSignOut(reason, 'no-session');
  await clearServerSession();
  return sessionClearedResponse(
    {
      success: true,
      status_code: 200,
      response_code: '00',
      response_description: 'Logged out',
      data: null,
    },
    200,
  );
}
