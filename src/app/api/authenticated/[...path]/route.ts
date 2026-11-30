import { authenticatedServerFetch } from '@/lib/server/auth-session';
import { readBodyWithLimit } from '@/lib/server/request-body';
import {
  clientAddressHeaders,
  crossSiteRequestResponse,
  isCrossSiteRequest,
} from '@/lib/server/request-origin';

const ALLOWED_ENDPOINTS = new Set([
  '/api/users/admin',
  '/api/user/user/all',
  '/api/user/admin',
  '/api/transactions/transaction',
  '/api/loans/admin/summary',
  '/api/loans/admin/statement-requests',
  '/api/loans/documents/presign',
  '/api/loans/documents/upload',
  '/api/loans',
  '/api/save-invest/investment/subscriptions',
]);
const UUID_SEGMENT = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const LOAN_DETAIL_ENDPOINT_PATTERN = new RegExp(`^/api/loans/${UUID_SEGMENT}$`, 'i');
const LOAN_STATUS_ENDPOINT_PATTERN = new RegExp(`^/api/loans/${UUID_SEGMENT}/status$`, 'i');
const LOAN_STATEMENT_REQUESTS_PATTERN = new RegExp(
  `^/api/loans/${UUID_SEGMENT}/statement-requests$`,
  'i',
);
const LOAN_ISSUED_DOCUMENTS_PATTERN = new RegExp(
  `^/api/loans/${UUID_SEGMENT}/issued-documents$`,
  'i',
);
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_REQUEST_BODY_BYTES = 1024 * 1024;
const MAX_DOCUMENT_UPLOAD_BODY_BYTES = 12 * 1024 * 1024;

function isAllowedEndpoint(endpoint: string, method: string): boolean {
  if (ALLOWED_ENDPOINTS.has(endpoint)) {
    if (endpoint === '/api/loans/documents/presign' || endpoint === '/api/loans/documents/upload') {
      return method === 'POST';
    }
    return true;
  }
  if (method === 'GET' && LOAN_DETAIL_ENDPOINT_PATTERN.test(endpoint)) return true;
  if (method === 'GET' && LOAN_STATEMENT_REQUESTS_PATTERN.test(endpoint)) return true;
  if ((method === 'GET' || method === 'POST') && LOAN_ISSUED_DOCUMENTS_PATTERN.test(endpoint)) {
    return true;
  }
  return method === 'PATCH' && LOAN_STATUS_ENDPOINT_PATTERN.test(endpoint);
}

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  if (isCrossSiteRequest(request)) return crossSiteRequestResponse();

  const method = request.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }

  const { path } = await context.params;
  const endpoint = `/${path.join('/')}`;
  if (!isAllowedEndpoint(endpoint, method)) {
    return Response.json({ message: 'Not found' }, { status: 404 });
  }

  let body: ArrayBuffer | undefined;
  if (method !== 'GET' && method !== 'DELETE') {
    const bodyLimit =
      endpoint === '/api/loans/documents/upload'
        ? MAX_DOCUMENT_UPLOAD_BODY_BYTES
        : MAX_REQUEST_BODY_BYTES;
    const limitedBody = await readBodyWithLimit(request, bodyLimit);
    if (!limitedBody)
      return Response.json({ message: 'Request body is too large.' }, { status: 413 });
    body = limitedBody;
  }

  const incomingUrl = new URL(request.url);
  const targetPath = `${endpoint}${incomingUrl.search}`;
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const accept = request.headers.get('accept');
  if (accept) headers.set('accept', accept);
  // The staff member's IP, signed by backendFetch, for the API's limits and audit logs.
  for (const [name, value] of Object.entries(clientAddressHeaders(request))) {
    headers.set(name, value);
  }

  const upstream = await authenticatedServerFetch(targetPath, {
    method,
    headers,
    ...(body ? { body } : {}),
  });
  const responseHeaders = new Headers({ 'Cache-Control': 'private, no-store, max-age=0' });
  const upstreamContentType = upstream.headers.get('content-type');
  if (upstreamContentType) responseHeaders.set('content-type', upstreamContentType);
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
