import { NextRequest } from 'next/server';
import { getPublicApiUrl } from '@/config/env';
import { backendFetch } from '@/lib/server/backend-fetch';
import {
  clientAddressHeaders,
  crossSiteRequestResponse,
  isCrossSiteRequest,
} from '@/lib/server/request-origin';
import { payloadTooLargeResponse, readTextBodyWithLimit } from '@/lib/server/request-body';

/**
 * Same-origin relay for the admin password-reset calls the browser used to
 * send straight to the API. Only this server holds the request-signing key, so
 * the gateway accepts these calls from here and nowhere else. The visitor's IP
 * travels inside the signature, so the API's per-IP limits still see each
 * visitor separately.
 *
 * Only the listed endpoints are relayed; the response is passed back unchanged,
 * exactly as the browser received it before.
 */
const RELAYED_ENDPOINTS = new Set([
  'forgot/password',
  'token/verify',
  'password/new/create',
  'password/first-set',
]);

/** Response headers the browser relies on (`Retry-After` drives the rate-limit message). */
const PASSED_RESPONSE_HEADERS = ['content-type', 'retry-after'];

function notFound(): Response {
  return Response.json(
    { success: false, error: { message: 'Not found' }, meta: { statusCode: 404 } },
    { status: 404 },
  );
}

export async function POST(
  request: NextRequest,
  context: RouteContext<'/api/auth/public/[...path]'>,
) {
  if (isCrossSiteRequest(request)) return crossSiteRequestResponse();
  const { path } = await context.params;
  const endpoint = path.join('/');
  if (!RELAYED_ENDPOINTS.has(endpoint)) return notFound();

  const requestBody = await readTextBodyWithLimit(request);
  if (requestBody === null) return payloadTooLargeResponse();

  let response: Response;
  try {
    response = await backendFetch(new URL(`/api/user/admin/auth/${endpoint}`, getPublicApiUrl()), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...clientAddressHeaders(request),
      },
      body: requestBody,
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      {
        success: false,
        error: { message: 'Unable to reach the service. Please try again.' },
        meta: { statusCode: 502 },
      },
      { status: 502 },
    );
  }

  const headers = new Headers();
  for (const name of PASSED_RESPONSE_HEADERS) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(response.body, { status: response.status, headers });
}
