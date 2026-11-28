'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchTransactionsClient } from '../actions/transactions.client';
import { DEFAULT_TRANSACTIONS_PER_PAGE, dateRangeToApiDates } from '../mappers';
import { DEFAULT_TRANSACTION_FILTERS, matchesDateRange, type TransactionFilters } from '../types/filters';
import type {
  PaginatedTransactions,
  Transaction,
  TransactionListParams,
  TransactionStatus,
} from '../types/transaction';

type CategoryFilter = 'all' | 'credit' | 'debit';
type StatusFilter = 'all' | TransactionStatus;
const MOCK_PAGE_SIZE = 32;

const API_STATUS_MAP: Record<TransactionStatus, 'SUCCESSFUL' | 'FAILED' | 'PENDING'> = {
  successful: 'SUCCESSFUL',
  failed: 'FAILED',
  pending: 'PENDING',
};

export interface UseTransactionsTableOptions {
  initialData: PaginatedTransactions;
  initialError?: string | null;
  mockTransactions?: Transaction[];
  isLiveApi?: boolean;
}

export function buildServerParams({
  page,
  category,
  status,
  filters,
}: {
  page: number;
  category: CategoryFilter;
  status: StatusFilter;
  filters: TransactionFilters;
}): TransactionListParams {
  const { startDate, endDate } = dateRangeToApiDates(filters);

  return {
    page,
    per_page: DEFAULT_TRANSACTIONS_PER_PAGE,
    ...(category !== 'all' ? { transaction_type: category === 'credit' ? 'CREDIT' : 'DEBIT' } : {}),
    ...(status !== 'all' ? { transaction_status: API_STATUS_MAP[status] } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };
}

export function useTransactionsTable({
  initialData,
  initialError = null,
  mockTransactions,
  isLiveApi = false,
}: UseTransactionsTableOptions) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_TRANSACTION_FILTERS);
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [selected, setSelected] = useState<Transaction | null>(null);

  const [pageData, setPageData] = useState<PaginatedTransactions>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [retryNonce, setRetryNonce] = useState(0);
  const isInitialMount = useRef(true);

  // Reset to page 1 whenever the active filters change. Adjusting state
  // during render (rather than in a useEffect) avoids an extra render pass.
  const [appliedFilters, setAppliedFilters] = useState({ category, status, search, filters });
  if (
    appliedFilters.category !== category ||
    appliedFilters.status !== status ||
    appliedFilters.search !== search ||
    appliedFilters.filters !== filters
  ) {
    setAppliedFilters({ category, status, search, filters });
    setPage(1);
  }

  useEffect(() => {
    if (!isLiveApi) return;

    if (isInitialMount.current && retryNonce === 0) {
      isInitialMount.current = false;
      return;
    }
    isInitialMount.current = false;

    const controller = new AbortController();
    const params = buildServerParams({ page, category, status, filters });

    setIsLoading(true);
    setError(null);

    fetchTransactionsClient(params, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPageData(result);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Unable to load transactions. Please try again.';
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isLiveApi, page, category, status, filters, retryNonce]);

  const retry = useCallback(() => {
    setRetryNonce((value) => value + 1);
  }, []);

  const mockSource = mockTransactions ?? initialData.data;

  const mockCategoryCounts = useMemo(
    () => ({
      all: mockSource.length,
      credit: mockSource.filter((transaction) => transaction.direction === 'credit').length,
      debit: mockSource.filter((transaction) => transaction.direction === 'debit').length,
    }),
    [mockSource],
  );

  const mockRows = useMemo(() => {
    if (isLiveApi) return [];

    const query = search.trim().toLowerCase();
    const amountMin = filters.amountMin === '' ? null : Number(filters.amountMin);
    const amountMax = filters.amountMax === '' ? null : Number(filters.amountMax);
    const riskMin = filters.riskMin === '' ? null : Number(filters.riskMin);
    const riskMax = filters.riskMax === '' ? null : Number(filters.riskMax);

    // Sorted by date descending by default (newest first).
    const sorted = [...mockSource].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return sorted.filter((transaction) => {
      if (category !== 'all' && transaction.direction !== category) return false;
      if (status !== 'all' && transaction.status !== status) return false;
      if (filters.type !== 'all' && transaction.type !== filters.type) return false;
      if (filters.channel !== 'all' && transaction.channel !== filters.channel) return false;
      if (amountMin !== null && transaction.amount < amountMin) return false;
      if (amountMax !== null && transaction.amount > amountMax) return false;
      if (riskMin !== null && transaction.riskScore < riskMin) return false;
      if (riskMax !== null && transaction.riskScore > riskMax) return false;
      if (!matchesDateRange(transaction.date, filters)) return false;
      if (
        query &&
        !transaction.id.toLowerCase().includes(query) &&
        !transaction.reference.toLowerCase().includes(query) &&
        !transaction.customerName.toLowerCase().includes(query) &&
        !transaction.accountNumber.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [isLiveApi, mockSource, category, status, search, filters]);

  const categoryCounts: Record<CategoryFilter, number | null> = isLiveApi
    ? {
        all: category === 'all' ? pageData.meta.total : null,
        credit: category === 'credit' ? pageData.meta.total : null,
        debit: category === 'debit' ? pageData.meta.total : null,
      }
    : mockCategoryCounts;

  const pageCount = isLiveApi
    ? Math.max(1, pageData.meta.last_page)
    : Math.max(1, Math.ceil(mockRows.length / MOCK_PAGE_SIZE));

  const visibleRows = useMemo(
    () => (isLiveApi ? pageData.data : mockRows.slice((page - 1) * MOCK_PAGE_SIZE, page * MOCK_PAGE_SIZE)),
    [isLiveApi, pageData.data, mockRows, page],
  );

  return {
    category,
    setCategory,
    status,
    setStatus,
    search,
    setSearch,
    filters,
    setFilters,
    categoryCounts,
    page,
    setPage,
    pageCount,
    visibleRows,
    totalCount: isLiveApi ? pageData.meta.total : mockRows.length,
    isLoading,
    error,
    retry,
    selected,
    setSelected,
  };
}

export type { CategoryFilter, StatusFilter };
