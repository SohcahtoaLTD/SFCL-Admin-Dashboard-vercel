import { NextRequest } from 'next/server';
import { getPublicApiUrl } from '@/config/env';
import {
  extractLoginAuthenticationResult,
  sanitizeAuthenticationResponse,
} from '@/lib/server/auth-response';
import { persistTokenPair } from '@/lib/server/auth-session';
import {
  clientAddressHeaders,
  crossSiteRequestResponse,
  isCrossSiteRequest,
} from '@/lib/server/request-origin';
import { payloadTooLargeResponse, readTextBodyWithLimit } from '@/lib/server/request-body';
import { backendFetch } from '@/lib/server/backend-fetch';

const INVALID_LOGIN_RESPONSE = {
  success: false,
  error: { message: 'Unable to log in. Please try again.' },
};

function isUpstreamRouterError(body: unknown, status: number): boolean {
  if (status !== 404 && status !== 405) return false;
  if (!body || typeof body !== 'object') return false;
  const payload = body as Record<string, unknown>;
  const message =
    typeof payload.message === 'string'
      ? payload.message
      : typeof (payload.error as Record<string, unknown> | undefined)?.message === 'string'
        ? (payload.error as { message: string }).message
        : typeof payload.error === 'string'
          ? payload.error
          : '';
  return /cannot\s+(?:post|get|put|patch|delete)/i.test(message);
}

function extractMustSetPassword(body: unknown): { message?: string } | null {
  if (!body || typeof body !== 'object') return null;
  const root = body as Record<string, unknown>;
  const level1 = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null;
  const level2 =
    level1?.data && typeof level1.data === 'object' ? (level1.data as Record<string, unknown>) : null;
  const candidate = level2 ?? level1 ?? root;
  if (candidate.must_set_password === true) {
    return {
      message: typeof candidate.message === 'string' ? candidate.message : undefined,
    };
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (isCrossSiteRequest(request)) return crossSiteRequestResponse();
  const requestBody = await readTextBodyWithLimit(request);
  if (requestBody === null) return payloadTooLargeResponse();

  let response: Response;
  try {
    response = await backendFetch(new URL('/api/user/admin/auth/login', getPublicApiUrl()), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...clientAddressHeaders(request) },
      body: requestBody,
      cache: 'no-store',
    });
  } catch {
    return Response.json(INVALID_LOGIN_RESPONSE, { status: 502 });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return Response.json(INVALID_LOGIN_RESPONSE, { status: 502 });
  }

  if (isUpstreamRouterError(body, response.status)) {
    return Response.json(INVALID_LOGIN_RESPONSE, { status: 502 });
  }

  if (response.ok) {
    const mustSet = extractMustSetPassword(body);
    if (mustSet) {
      return Response.json(
        {
          success: true,
          data: {
            must_set_password: true,
            message: mustSet.message ?? 'Please set your password before signing in.',
          },
        },
        { status: response.status },
      );
    }

    const result = extractLoginAuthenticationResult(body);
    if (!result) {
      return Response.json(INVALID_LOGIN_RESPONSE, { status: 502 });
    }
    if (result.tokens) {
      await persistTokenPair(result.tokens, result.sessionKind);
    }
    return Response.json(sanitizeAuthenticationResponse(result.data), { status: response.status });
  }
  return Response.json(sanitizeAuthenticationResponse(body), { status: response.status });
}
