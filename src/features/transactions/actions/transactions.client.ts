'use client';

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { COLLECTION_PAGE_SIZE, collectPages, type CollectedRows } from '@/lib/collect-pages';
import { buildTransactionQueryString, parseTransactionsResponse } from '../mappers';
import type { PaginatedTransactions, Transaction, TransactionListParams } from '../types/transaction';

const BFF_TRANSACTIONS_PATH = '/api/authenticated/api/transactions/transaction';

function safeClientErrorMessage(status: number): string {
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to view transactions.';
  return 'Unable to load transactions. Please try again.';
}

/**
 * Fetches paginated transactions from the Next.js BFF proxy so the HttpOnly
 * admin session token never leaves the server.
 */
export async function fetchTransactionsClient(
  params: TransactionListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedTransactions> {
  const query = buildTransactionQueryString(params);
  const response = await fetch(`${BFF_TRANSACTIONS_PATH}?${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load transactions. Please try again.');
  }

  return parseTransactionsResponse(payload, params.page, params.per_page);
}

/**
 * Fetches the pages of transactions matching server-side filters (`transaction_type`,
 * `transaction_status`, `startDate`, `endDate`) so client-side search and panel
 * filters operate on the matching dataset instead of a single page. Stops after
 * `MAX_COLLECTION_PAGES` pages and says so with `truncated`.
 */
export async function fetchAllTransactionsClient(
  params: Omit<TransactionListParams, 'page' | 'per_page'> = {},
  signal?: AbortSignal,
): Promise<CollectedRows<Transaction>> {
  return collectPages(
    async (page) => {
      const result = await fetchTransactionsClient(
        { ...params, page, per_page: COLLECTION_PAGE_SIZE },
        signal,
      );
      return { items: result.data, lastPage: result.meta.last_page };
    },
    { signal },
  );
}
