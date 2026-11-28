'use client';

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import {
  buildCustomerOverviewSummary,
  buildCustomersQueryString,
  parseAdminUsersResponse,
  parseCustomersResponse,
} from '../mappers';
import type {
  AdminUser,
  CustomerListParams,
  CustomerOverviewSummary,
  PaginatedCustomers,
} from '../types/user';

const BFF_CUSTOMERS_PATH = '/api/authenticated/api/user/user/all';
const BFF_ADMIN_USERS_PATH = '/api/authenticated/api/user/admin';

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
 * Computes overview card counts from `/api/authenticated/api/user/admin`
 * and `/api/authenticated/api/user/user/all`.
 */
export async function fetchCustomerOverviewClient(
  firstPageCustomers?: PaginatedCustomers,
  signal?: AbortSignal,
): Promise<CustomerOverviewSummary> {
  const adminsPromise = fetchAdminUsersClient(signal).catch(() => [] as AdminUser[]);

  const perPage = 100;
  const seedPage =
    firstPageCustomers && firstPageCustomers.meta.lastPage === 1
      ? firstPageCustomers
      : await fetchCustomersClient({ page: 1, per_page: perPage }, signal);
  const allCustomers = [...seedPage.data];

  const maxSummaryPages = 5;
  const pagesToFetch = Math.min(seedPage.meta.lastPage, maxSummaryPages);
  if (pagesToFetch > 1) {
    const remaining = Array.from({ length: pagesToFetch - 1 }, (_, index) =>
      fetchCustomersClient({ page: index + 2, per_page: perPage }, signal),
    );
    const results = await Promise.all(remaining);
    for (const pageResult of results) {
      allCustomers.push(...pageResult.data);
    }
  }

  const admins = await adminsPromise;
  return buildCustomerOverviewSummary(allCustomers, admins);
}
