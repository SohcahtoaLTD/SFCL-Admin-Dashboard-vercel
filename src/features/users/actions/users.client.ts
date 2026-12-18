'use client';

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { COLLECTION_PAGE_SIZE, collectPages, type CollectedRows } from '@/lib/collect-pages';
import type { Investment } from '@/features/investments';
import type { Loan } from '@/features/loans';
import type { Transaction } from '@/features/transactions';
import {
  buildCustomersQueryString,
  parseAdminUsersResponse,
  parseCustomerInvestmentsTabResponse,
  parseCustomerKycDocumentsResponse,
  parseCustomerLoansTabResponse,
  parseCustomerOverviewReportResponse,
  parseCustomerStatusHistoryResponse,
  parseCustomerTransactionsTabResponse,
  parseCustomersResponse,
  parseFreezeCustomerResponse,
  parseKycCorrectionResponse,
  parseKycCorrectionsListResponse,
  parseUnfreezeCustomerResponse,
} from '../mappers';
import type {
  AdminUser,
  CustomerFreezeReasonCode,
  CustomerKycDocumentsResult,
  CustomerListParams,
  CustomerOverviewSummary,
  CustomerStatusHistoryItem,
  CustomerTabPage,
  FreezeCustomerResult,
  KycCorrectionPayload,
  KycCorrectionRecord,
  PaginatedCustomers,
  UnfreezeCustomerResult,
} from '../types/user';

const BFF_CUSTOMERS_PATH = '/api/authenticated/api/user/user/all';
const BFF_ADMIN_USERS_PATH = '/api/authenticated/api/user/admin';
const BFF_CUSTOMERS_REPORT_PATH = '/api/authenticated/api/user/admin/reports/customers';

function safeClientErrorMessage(status: number, resource: string): string {
  if (status === 403) return `You do not have permission to view ${resource}.`;
  return `Unable to load ${resource}. Please try again.`;
}

/**
 * Fetches paginated customer accounts from the Next.js BFF proxy
 * so the HttpOnly admin session token never leaves the server.
 */
export async function fetchCustomersClient(
  params: CustomerListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedCustomers> {
  const query = buildCustomersQueryString(params);
  const response = await fetch(`${BFF_CUSTOMERS_PATH}?${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'customers'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load customers. Please try again.');
  }

  return parseCustomersResponse(payload, params.page, params.per_page);
}

/**
 * Fetches the customer pages from the BFF proxy (`COLLECTION_PAGE_SIZE` per request) so
 * client-side status/search/tier/date filters operate on the dataset rather than a
 * single server page. Stops after `MAX_COLLECTION_PAGES` pages and says so with `truncated`.
 */
export async function fetchAllCustomersClient(
  signal?: AbortSignal,
): Promise<CollectedRows<AdminUser>> {
  return collectPages(
    async (page) => {
      const result = await fetchCustomersClient(
        { page, per_page: COLLECTION_PAGE_SIZE, user_type: 'USER' },
        signal,
      );
      return { items: result.data, lastPage: result.meta.lastPage };
    },
    { signal },
  );
}

/**
 * Fetches admin staff accounts from the Next.js BFF proxy.
 */
export async function fetchAdminUsersClient(signal?: AbortSignal): Promise<AdminUser[]> {
  const response = await fetch(BFF_ADMIN_USERS_PATH, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'admin users'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load admin users. Please try again.');
  }

  return parseAdminUsersResponse(payload);
}

/**
 * Fetches overview card counts from `GET /api/user/admin/reports/customers` via the BFF proxy.
 */
export async function fetchCustomerOverviewClient(
  _firstPageCustomers?: PaginatedCustomers,
  signal?: AbortSignal,
): Promise<CustomerOverviewSummary> {
  const response = await fetch(BFF_CUSTOMERS_REPORT_PATH, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'customer overview'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load customer overview. Please try again.');
  }

  return parseCustomerOverviewReportResponse(payload);
}

export async function fetchCustomerTransactionsTabClient(
  customerId: string,
  customer: { name: string; email: string },
  params: CustomerListParams = {},
  signal?: AbortSignal,
): Promise<CustomerTabPage<Transaction>> {
  const query = buildCustomersQueryString({
    page: params.page ?? 1,
    per_page: params.per_page ?? 10,
  });
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/transactions?${query}`,
    { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal },
  );
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'customer transactions'));
  }
  const payload: unknown = await response.json();
  return parseCustomerTransactionsTabResponse(payload, customer);
}

export async function fetchCustomerInvestmentsTabClient(
  customerId: string,
  customer: { id: string; name: string; email: string },
  params: CustomerListParams = {},
  signal?: AbortSignal,
): Promise<CustomerTabPage<Investment>> {
  const query = buildCustomersQueryString({
    page: params.page ?? 1,
    per_page: params.per_page ?? 10,
  });
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/investments?${query}`,
    { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal },
  );
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'customer investments'));
  }
  const payload: unknown = await response.json();
  return parseCustomerInvestmentsTabResponse(payload, customer);
}

export async function fetchCustomerLoansTabClient(
  customerId: string,
  kind: 'loan' | 'lease',
  customer: { name: string; email: string },
  params: CustomerListParams = {},
  signal?: AbortSignal,
): Promise<CustomerTabPage<Loan>> {
  const query = buildCustomersQueryString({
    page: params.page ?? 1,
    per_page: params.per_page ?? 10,
  });
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/loans?kind=${kind}&${query}`,
    { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal },
  );
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, `customer ${kind}s`));
  }
  const payload: unknown = await response.json();
  return parseCustomerLoansTabResponse(payload, customer);
}

function collectAllCustomerTabPages<T>(
  fetchPage: (page: number, perPage: number) => Promise<CustomerTabPage<T>>,
  signal?: AbortSignal,
): Promise<CollectedRows<T>> {
  return collectPages(
    async (page) => {
      const result = await fetchPage(page, COLLECTION_PAGE_SIZE);
      return { items: result.items, lastPage: result.totalPages };
    },
    { signal },
  );
}

export async function fetchAllCustomerTransactionsTabClient(
  customerId: string,
  customer: { name: string; email: string },
  signal?: AbortSignal,
): Promise<CollectedRows<Transaction>> {
  return collectAllCustomerTabPages(
    (page, per_page) =>
      fetchCustomerTransactionsTabClient(customerId, customer, { page, per_page }, signal),
    signal,
  );
}

export async function fetchAllCustomerInvestmentsTabClient(
  customerId: string,
  customer: { id: string; name: string; email: string },
  signal?: AbortSignal,
): Promise<CollectedRows<Investment>> {
  return collectAllCustomerTabPages(
    (page, per_page) =>
      fetchCustomerInvestmentsTabClient(customerId, customer, { page, per_page }, signal),
    signal,
  );
}

export async function fetchAllCustomerLoansTabClient(
  customerId: string,
  kind: 'loan' | 'lease',
  customer: { name: string; email: string },
  signal?: AbortSignal,
): Promise<CollectedRows<Loan>> {
  return collectAllCustomerTabPages(
    (page, per_page) =>
      fetchCustomerLoansTabClient(customerId, kind, customer, { page, per_page }, signal),
    signal,
  );
}

export class CustomerStatusActionError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'CustomerStatusActionError';
    this.status = status;
    this.code = code;
  }
}

async function extractBackendError(
  response: Response,
): Promise<{ message: string; code?: string }> {
  try {
    const errPayload = (await response.json()) as {
      message?: unknown;
      code?: unknown;
      error?: { message?: unknown; code?: unknown } | string;
    };
    const errorObj =
      typeof errPayload?.error === 'object' && errPayload.error !== null
        ? errPayload.error
        : undefined;
    const rawCode = errorObj?.code ?? errPayload?.code;
    const code = typeof rawCode === 'string' && rawCode.trim() ? rawCode.trim() : undefined;

    const raw =
      errPayload?.message ??
      (typeof errPayload?.error === 'string' ? errPayload.error : errorObj?.message);
    if (typeof raw === 'string' && raw.trim()) return { message: raw.trim(), code };
    if (Array.isArray(raw)) {
      const first = raw.find(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      );
      if (first) return { message: first.trim(), code };
    }
    return { message: '', code };
  } catch {
    // ignore parse errors
  }
  return { message: '' };
}

export async function updateCustomerStatusClient(
  customerId: string,
  body: { action: 'ACTIVATE' | 'DEACTIVATE'; reason: string },
): Promise<void> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/status`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You do not have permission to change customer status.',
        response.status,
        code,
      );
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message || 'This customer status cannot be changed right now.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to update customer status. Please try again.',
      response.status,
      code,
    );
  }
}

export async function freezeCustomerClient(
  customerId: string,
  body: { reason_code: CustomerFreezeReasonCode; reason: string },
): Promise<FreezeCustomerResult | null> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/freeze`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'Only an admin or super admin can freeze an account.',
        response.status,
        code,
      );
    }
    if (response.status === 404) {
      throw new CustomerStatusActionError(message || 'Customer not found.', response.status, code);
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message || 'This account is already frozen. Refreshing customer details.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to freeze customer account. Please try again.',
      response.status,
      code,
    );
  }

  try {
    const payload: unknown = await response.json();
    return parseFreezeCustomerResponse(payload);
  } catch {
    return null;
  }
}

export async function unfreezeCustomerClient(
  customerId: string,
  body: { reason: string },
): Promise<UnfreezeCustomerResult | null> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/unfreeze`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You do not have permission to unfreeze this account.',
        response.status,
        code,
      );
    }
    if (response.status === 404) {
      throw new CustomerStatusActionError(message || 'Customer not found.', response.status, code);
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message || 'This account is no longer frozen. Refreshing customer details.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to unfreeze customer account. Please try again.',
      response.status,
      code,
    );
  }

  try {
    const payload: unknown = await response.json();
    return parseUnfreezeCustomerResponse(payload);
  } catch {
    return null;
  }
}

export async function fetchCustomerStatusHistoryClient(
  customerId: string,
  signal?: AbortSignal,
): Promise<CustomerStatusHistoryItem[]> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/status-history`,
    { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal },
  );
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'status history'));
  }
  const payload: unknown = await response.json();
  return parseCustomerStatusHistoryResponse(payload);
}

/** Fetches a customer's uploaded KYC documents with presigned view/download links (`GET /api/user/admin/customers/:id/documents`). */
export async function fetchCustomerDocumentsClient(
  customerId: string,
  signal?: AbortSignal,
): Promise<CustomerKycDocumentsResult> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/customers/${encodeURIComponent(customerId)}/documents`,
    { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal },
  );
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'KYC documents'));
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load KYC documents. Please try again.');
  }
  return parseCustomerKycDocumentsResponse(payload);
}

/** Submits a KYC correction request (`POST /api/user/admin/kyc-corrections/users/:userId`). */
export async function requestKycCorrectionClient(
  customerId: string,
  body: KycCorrectionPayload,
): Promise<KycCorrectionRecord> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/kyc-corrections/users/${encodeURIComponent(customerId)}`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You do not have permission to request KYC corrections.',
        response.status,
        code,
      );
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message ||
          'This correction could not be requested because a pending request exists, a field is locked after BVN validation, or the correction limit was reached.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to submit KYC correction request. Please try again.',
      response.status,
      code,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CustomerStatusActionError(
      'Unable to submit KYC correction request. Please try again.',
      response.status,
    );
  }

  return parseKycCorrectionResponse(payload);
}

/** Fetches the pending KYC corrections queue (`GET /api/user/admin/kyc-corrections?status=PENDING`). */
export async function fetchPendingKycCorrectionsClient(
  signal?: AbortSignal,
): Promise<KycCorrectionRecord[]> {
  const response = await fetch('/api/authenticated/api/user/admin/kyc-corrections?status=PENDING', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message } = await extractBackendError(response);
    throw new Error(message || safeClientErrorMessage(response.status, 'KYC corrections'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load KYC corrections. Please try again.');
  }

  return parseKycCorrectionsListResponse(payload);
}

/** Fetches a customer's KYC correction history (`GET /api/user/admin/kyc-corrections?user_id=<uuid>`). */
export async function fetchCustomerKycCorrectionsClient(
  customerId: string,
  signal?: AbortSignal,
): Promise<KycCorrectionRecord[]> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/kyc-corrections?user_id=${encodeURIComponent(customerId)}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message } = await extractBackendError(response);
    throw new Error(message || safeClientErrorMessage(response.status, 'correction history'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load correction history. Please try again.');
  }

  return parseKycCorrectionsListResponse(payload);
}

/** Approves and applies a pending KYC correction (`POST /api/user/admin/kyc-corrections/:id/approve`). */
export async function approveKycCorrectionClient(
  correctionId: string,
  note?: string,
): Promise<KycCorrectionRecord> {
  const trimmedNote = note?.trim();
  const response = await fetch(
    `/api/authenticated/api/user/admin/kyc-corrections/${encodeURIComponent(correctionId)}/approve`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(trimmedNote ? { note: trimmedNote } : {}),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You cannot approve your own request or you lack approval permission.',
        response.status,
        code,
      );
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message ||
          'This correction could not be applied because the customer profile changed or is no longer eligible.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to approve KYC correction. Please try again.',
      response.status,
      code,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CustomerStatusActionError(
      'Unable to approve KYC correction. Please try again.',
      response.status,
    );
  }

  return parseKycCorrectionResponse(payload);
}

/** Rejects or withdraws a pending KYC correction (`POST /api/user/admin/kyc-corrections/:id/reject`). */
export async function rejectKycCorrectionClient(
  correctionId: string,
  note: string,
): Promise<KycCorrectionRecord> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/kyc-corrections/${encodeURIComponent(correctionId)}/reject`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: note.trim() }),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code } = await extractBackendError(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You do not have permission to reject this KYC correction.',
        response.status,
        code,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to reject KYC correction. Please try again.',
      response.status,
      code,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CustomerStatusActionError(
      'Unable to reject KYC correction. Please try again.',
      response.status,
    );
  }

  return parseKycCorrectionResponse(payload);
}
