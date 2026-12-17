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
/**
 * Only addresses a screen in this app calls. Add an address in the change that adds its
 * screen: anything listed here can be reached by any signed-in staff browser session.
 */
const ADMIN_USER_DETAIL_PATTERN = new RegExp(`^/api/user/admin/a/${UUID_SEGMENT}$`, 'i');
const ADMIN_USER_UPDATE_PATTERN = new RegExp(`^/api/user/admin/${UUID_SEGMENT}$`, 'i');
/**
 * Upstream flips an admin's status on a GET. The browser must send PATCH, so that following a
 * link can never change an account; the proxy translates the method.
 */
const ADMIN_USER_TOGGLE_PATTERN = new RegExp(`^/api/user/admin/toggle/${UUID_SEGMENT}$`, 'i');
const ADMIN_LOOKUP_ENDPOINTS = new Set([
  '/api/user/admin/role/all',
  '/api/user/admin/permission',
  '/api/user/business/units',
  '/api/user/office/branches',
]);
const ADMIN_ROLE_ENDPOINT = '/api/user/admin/role';
const ADMIN_ROLE_DETAIL_PATTERN = new RegExp(`^/api/user/admin/role/${UUID_SEGMENT}$`, 'i');
const ADMIN_PERMISSION_DETAIL_PATTERN = new RegExp(
  `^/api/user/admin/permission/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_SUPPORT_REQUESTS_ENDPOINT = '/api/user/admin/support-requests';
const ADMIN_SUPPORT_REQUEST_DETAIL_PATTERN = new RegExp(
  `^/api/user/admin/support-requests/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_READ_ONLY_REPORT_ENDPOINTS = new Set([
  '/api/user/admin/reports/loans',
  '/api/user/admin/reports/customers',
  '/api/user/admin/reports/transactions',
]);
const ADMIN_CUSTOMER_TAB_PATTERN = new RegExp(
  `^/api/user/admin/customers/${UUID_SEGMENT}/(transactions|investments|loans|status-history|documents)$`,
  'i',
);
const ADMIN_CUSTOMER_STATUS_PATTERN = new RegExp(
  `^/api/user/admin/customers/${UUID_SEGMENT}/status$`,
  'i',
);
const ADMIN_CUSTOMER_FREEZE_PATTERN = new RegExp(
  `^/api/user/admin/customers/${UUID_SEGMENT}/freeze$`,
  'i',
);
const ADMIN_CUSTOMER_UNFREEZE_PATTERN = new RegExp(
  `^/api/user/admin/customers/${UUID_SEGMENT}/unfreeze$`,
  'i',
);
const ADMIN_KYC_CORRECTIONS_ENDPOINT = '/api/user/admin/kyc-corrections';
const ADMIN_KYC_CORRECTION_DETAIL_PATTERN = new RegExp(
  `^/api/user/admin/kyc-corrections/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_KYC_CORRECTION_REQUEST_PATTERN = new RegExp(
  `^/api/user/admin/kyc-corrections/users/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_KYC_CORRECTION_DECISION_PATTERN = new RegExp(
  `^/api/user/admin/kyc-corrections/${UUID_SEGMENT}/(approve|reject)$`,
  'i',
);
const ADMIN_ACCOUNT_CLOSURES_ENDPOINT = '/api/user/admin/account-closures';
const ADMIN_ACCOUNT_CLOSURE_DETAIL_PATTERN = new RegExp(
  `^/api/user/admin/account-closures/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_ACCOUNT_CLOSURE_DECISION_PATTERN = new RegExp(
  `^/api/user/admin/account-closures/${UUID_SEGMENT}/(recommend|approve|decline)$`,
  'i',
);
const ADMIN_AUDIT_EVENTS_ENDPOINT = '/api/user/admin/audit/events';
const ADMIN_AUDIT_EVENT_FULL_PATTERN = new RegExp(
  `^/api/user/admin/audit/events/${UUID_SEGMENT}/full$`,
  'i',
);
const ADMIN_AUDIT_HOLDS_ENDPOINT = '/api/user/admin/audit/holds';
const ADMIN_AUDIT_HOLD_DETAIL_PATTERN = new RegExp(
  `^/api/user/admin/audit/holds/${UUID_SEGMENT}$`,
  'i',
);
const ADMIN_AUDIT_HOLD_DECISION_PATTERN = new RegExp(
  `^/api/user/admin/audit/holds/${UUID_SEGMENT}/(approve|reject)$`,
  'i',
);
const ADMIN_AUDIT_HOLD_RELEASE_PATTERN = new RegExp(
  `^/api/user/admin/audit/holds/${UUID_SEGMENT}/release$`,
  'i',
);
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
  if (method === 'GET' && ADMIN_USER_DETAIL_PATTERN.test(endpoint)) return true;
  if ((method === 'PATCH' || method === 'DELETE') && ADMIN_USER_UPDATE_PATTERN.test(endpoint)) {
    return true;
  }
  if (method === 'PATCH' && ADMIN_USER_TOGGLE_PATTERN.test(endpoint)) return true;
  if (method === 'GET' && ADMIN_LOOKUP_ENDPOINTS.has(endpoint)) return true;
  if (endpoint === ADMIN_ROLE_ENDPOINT) return method === 'POST';
  if (ADMIN_ROLE_DETAIL_PATTERN.test(endpoint)) {
    return method === 'GET' || method === 'PATCH' || method === 'DELETE';
  }
  if (ADMIN_PERMISSION_DETAIL_PATTERN.test(endpoint)) return method === 'GET' || method === 'PATCH';
  if (endpoint === ADMIN_SUPPORT_REQUESTS_ENDPOINT) return method === 'GET';
  if ((method === 'GET' || method === 'PATCH') && ADMIN_SUPPORT_REQUEST_DETAIL_PATTERN.test(endpoint)) {
    return true;
  }
  if (method === 'GET' && ADMIN_READ_ONLY_REPORT_ENDPOINTS.has(endpoint)) return true;
  if (method === 'GET' && ADMIN_CUSTOMER_TAB_PATTERN.test(endpoint)) return true;
  if (method === 'PATCH' && ADMIN_CUSTOMER_STATUS_PATTERN.test(endpoint)) return true;
  if (method === 'GET' && endpoint === ADMIN_KYC_CORRECTIONS_ENDPOINT) return true;
  if (method === 'GET' && ADMIN_KYC_CORRECTION_DETAIL_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_KYC_CORRECTION_REQUEST_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_KYC_CORRECTION_DECISION_PATTERN.test(endpoint)) return true;
  if (method === 'GET' && endpoint === ADMIN_ACCOUNT_CLOSURES_ENDPOINT) return true;
  if (method === 'GET' && ADMIN_ACCOUNT_CLOSURE_DETAIL_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_ACCOUNT_CLOSURE_DECISION_PATTERN.test(endpoint)) return true;
  if (method === 'GET' && endpoint === ADMIN_AUDIT_EVENTS_ENDPOINT) return true;
  if (method === 'GET' && ADMIN_AUDIT_EVENT_FULL_PATTERN.test(endpoint)) return true;
  if ((method === 'GET' || method === 'POST') && endpoint === ADMIN_AUDIT_HOLDS_ENDPOINT) {
    return true;
  }
  if (method === 'GET' && ADMIN_AUDIT_HOLD_DETAIL_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_AUDIT_HOLD_DECISION_PATTERN.test(endpoint)) return true;
  if (method === 'PATCH' && ADMIN_AUDIT_HOLD_RELEASE_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_CUSTOMER_FREEZE_PATTERN.test(endpoint)) return true;
  if (method === 'POST' && ADMIN_CUSTOMER_UNFREEZE_PATTERN.test(endpoint)) return true;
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

  const isAdminToggle = ADMIN_USER_TOGGLE_PATTERN.test(endpoint);

  let upstream: Response;
  try {
    upstream = await authenticatedServerFetch(targetPath, {
      method: isAdminToggle ? 'GET' : method,
      // This GET flips the status, so repeating it would undo the change.
      ...(isAdminToggle ? { retry: false } : {}),
      headers,
      ...(body && !isAdminToggle ? { body } : {}),
    });
  } catch {
    return Response.json(
      {
        success: false,
        error: { message: 'Unable to reach the server. Please try again.' },
        meta: { statusCode: 502 },
      },
      { status: 502 },
    );
  }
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
