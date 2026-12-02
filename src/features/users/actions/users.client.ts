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
  parseCustomerLoansTabResponse,
  parseCustomerOverviewReportResponse,
  parseCustomerStatusHistoryResponse,
  parseCustomerTransactionsTabResponse,
  parseCustomersResponse,
  parseUnfreezeCustomerResponse,
} from '../mappers';
import type {
  AdminUser,
  CustomerListParams,
  CustomerOverviewSummary,
  CustomerStatusHistoryItem,
  CustomerTabPage,
  PaginatedCustomers,
  UnfreezeCustomerResult,
} from '../types/user';

const BFF_CUSTOMERS_PATH = '/api/authenticated/api/user/user/all';
const BFF_ADMIN_USERS_PATH = '/api/authenticated/api/user/admin';
const BFF_CUSTOMERS_REPORT_PATH = '/api/authenticated/api/user/admin/reports/customers';

function safeClientErrorMessage(status: number, resource: string): string {
  if (status === 401) return 'Your session has expired. Please sign in again.';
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
      const result = await fetchCustomersClient({ page, per_page: COLLECTION_PAGE_SIZE }, signal);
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
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: params.per_page ?? 10 });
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
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: params.per_page ?? 10 });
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
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: params.per_page ?? 10 });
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

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CustomerStatusActionError';
    this.status = status;
  }
}

async function extractBackendErrorMessage(response: Response): Promise<string> {
  try {
    const errPayload = (await response.json()) as {
      message?: unknown;
      error?: { message?: unknown } | string;
    };
    const raw =
      errPayload?.message ??
      (typeof errPayload?.error === 'string'
        ? errPayload.error
        : errPayload?.error?.message);
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (Array.isArray(raw)) {
      const first = raw.find((item): item is string => typeof item === 'string' && item.trim().length > 0);
      if (first) return first.trim();
    }
  } catch {
    // ignore parse errors
  }
  return '';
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
    const message = await extractBackendErrorMessage(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'You do not have permission to change customer status.',
        response.status,
      );
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message || 'This customer status cannot be changed right now.',
        response.status,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to update customer status. Please try again.',
      response.status,
    );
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
    const message = await extractBackendErrorMessage(response);
    if (response.status === 403) {
      throw new CustomerStatusActionError(
        message || 'Only a super admin can unfreeze an account.',
        response.status,
      );
    }
    if (response.status === 404) {
      throw new CustomerStatusActionError(message || 'Customer not found.', response.status);
    }
    if (response.status === 409) {
      throw new CustomerStatusActionError(
        message || 'This account is no longer frozen. Refreshing customer details.',
        response.status,
      );
    }
    throw new CustomerStatusActionError(
      message || 'Unable to unfreeze customer account. Please try again.',
      response.status,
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
