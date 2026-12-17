'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { fetchAllTransactionsClient, fetchTransactionsClient } from '../actions/transactions.client';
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
  defaultDateRange,
}: {
  page: number;
  category: CategoryFilter;
  status: StatusFilter;
  filters: TransactionFilters;
  defaultDateRange?: { startDate: string; endDate: string };
}): TransactionListParams {
  const localDates = dateRangeToApiDates(filters);
  const startDate = localDates.startDate ?? defaultDateRange?.startDate;
  const endDate = localDates.endDate ?? defaultDateRange?.endDate;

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
  const { startDate: yearStartDate, endDate: yearEndDate, hasProvider: hasYearProvider } =
    useReportingYear();
  const defaultDateRange = useMemo(
    () => (hasYearProvider ? { startDate: yearStartDate, endDate: yearEndDate } : undefined),
    [hasYearProvider, yearStartDate, yearEndDate],
  );
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_TRANSACTION_FILTERS);
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [selected, setSelected] = useState<Transaction | null>(null);

  const [pageData, setPageData] = useState<PaginatedTransactions>(initialData);
  const [clientFilterPool, setClientFilterPool] = useState<{
    key: string;
    items: Transaction[];
    truncated: boolean;
    error: string | null;
  }>({
    key: '',
    items: [],
    truncated: false,
    error: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [retryNonce, setRetryNonce] = useState(0);
  const isInitialMount = useRef(true);

  // Reset to page 1 whenever the active filters change. Adjusting state
  // during render (rather than in a useEffect) avoids an extra render pass.
  const [appliedFilters, setAppliedFilters] = useState({
    category,
    status,
    search,
    filters,
    yearStartDate,
    yearEndDate,
  });
  if (
    appliedFilters.category !== category ||
    appliedFilters.status !== status ||
    appliedFilters.search !== search ||
    appliedFilters.filters !== filters ||
    appliedFilters.yearStartDate !== yearStartDate ||
    appliedFilters.yearEndDate !== yearEndDate
  ) {
    setAppliedFilters({ category, status, search, filters, yearStartDate, yearEndDate });
    setPage(1);
  }

  const trimmedSearch = search.trim();
  const hasClientOnlyFilters =
    trimmedSearch.length > 0 ||
    filters.type !== 'all' ||
    filters.channel !== 'all' ||
    filters.amountMin !== '' ||
    filters.amountMax !== '' ||
    filters.riskMin !== '' ||
    filters.riskMax !== '';
  const isLiveClientFiltered = isLiveApi && hasClientOnlyFilters;
  const localDates = dateRangeToApiDates(filters);
  const serverStartDate = localDates.startDate ?? defaultDateRange?.startDate;
  const serverEndDate = localDates.endDate ?? defaultDateRange?.endDate;
  const clientFilterPoolKey = `${category}:${status}:${serverStartDate ?? ''}:${serverEndDate ?? ''}:${retryNonce}`;

  useEffect(() => {
    if (!isLiveApi || isLiveClientFiltered) return;

    if (isInitialMount.current && retryNonce === 0) {
      isInitialMount.current = false;
      return;
    }
    isInitialMount.current = false;

    const controller = new AbortController();
    const params = buildServerParams({ page, category, status, filters, defaultDateRange });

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
  }, [isLiveApi, isLiveClientFiltered, page, category, status, filters, defaultDateRange, retryNonce]);

  useEffect(() => {
    if (!isLiveClientFiltered) return;
    if (clientFilterPool.key === clientFilterPoolKey) return;

    isInitialMount.current = false;
    const controller = new AbortController();
    const serverParams = buildServerParams({ page: 1, category, status, filters, defaultDateRange });

    fetchAllTransactionsClient(
      {
        ...(serverParams.transaction_type ? { transaction_type: serverParams.transaction_type } : {}),
        ...(serverParams.transaction_status
          ? { transaction_status: serverParams.transaction_status }
          : {}),
        ...(serverParams.startDate ? { startDate: serverParams.startDate } : {}),
        ...(serverParams.endDate ? { endDate: serverParams.endDate } : {}),
      },
      controller.signal,
    )
      .then(({ items, truncated }) => {
        if (!controller.signal.aborted) {
          setClientFilterPool({ key: clientFilterPoolKey, items, truncated, error: null });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Unable to load transactions. Please try again.';
        setClientFilterPool((prev) => ({
          key: clientFilterPoolKey,
          items: prev.items,
          truncated: prev.truncated,
          error: message,
        }));
      });

    return () => {
      controller.abort();
    };
  }, [
    isLiveClientFiltered,
    clientFilterPool.key,
    clientFilterPoolKey,
    category,
    status,
    filters,
    defaultDateRange,
  ]);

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

  const liveFilteredRows = useMemo(() => {
    if (!isLiveClientFiltered) return [];
    if (clientFilterPool.key !== clientFilterPoolKey) return [];

    const query = trimmedSearch.toLowerCase();
    const amountMin = filters.amountMin === '' ? null : Number(filters.amountMin);
    const amountMax = filters.amountMax === '' ? null : Number(filters.amountMax);
    const riskMin = filters.riskMin === '' ? null : Number(filters.riskMin);
    const riskMax = filters.riskMax === '' ? null : Number(filters.riskMax);

    return clientFilterPool.items.filter((transaction) => {
      if (filters.type !== 'all' && transaction.type !== filters.type) return false;
      if (filters.channel !== 'all' && transaction.channel !== filters.channel) return false;
      if (amountMin !== null && Number.isFinite(amountMin) && transaction.amount < amountMin) return false;
      if (amountMax !== null && Number.isFinite(amountMax) && transaction.amount > amountMax) return false;
      if (riskMin !== null && Number.isFinite(riskMin) && transaction.riskScore < riskMin) return false;
      if (riskMax !== null && Number.isFinite(riskMax) && transaction.riskScore > riskMax) return false;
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
  }, [isLiveClientFiltered, clientFilterPool, clientFilterPoolKey, trimmedSearch, filters]);

  const perPage = isLiveApi ? pageData.meta.per_page || DEFAULT_TRANSACTIONS_PER_PAGE : MOCK_PAGE_SIZE;
  const totalCount = isLiveApi
    ? isLiveClientFiltered
      ? liveFilteredRows.length
      : pageData.meta.total
    : mockRows.length;

  const categoryCounts: Record<CategoryFilter, number | null> = isLiveApi
    ? {
        all: category === 'all' ? totalCount : null,
        credit: category === 'credit' ? totalCount : null,
        debit: category === 'debit' ? totalCount : null,
      }
    : mockCategoryCounts;

  const pageCount = isLiveApi
    ? isLiveClientFiltered
      ? Math.max(1, Math.ceil(liveFilteredRows.length / perPage))
      : Math.max(1, pageData.meta.last_page)
    : Math.max(1, Math.ceil(mockRows.length / MOCK_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);

  const visibleRows = useMemo(
    () =>
      isLiveApi
        ? isLiveClientFiltered
          ? liveFilteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)
          : pageData.data
        : mockRows.slice((currentPage - 1) * MOCK_PAGE_SIZE, currentPage * MOCK_PAGE_SIZE),
    [isLiveApi, isLiveClientFiltered, liveFilteredRows, pageData.data, mockRows, currentPage, perPage],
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
    page: currentPage,
    setPage,
    perPage,
    pageCount,
    visibleRows,
    totalCount,
    isLoading: isLiveClientFiltered ? clientFilterPool.key !== clientFilterPoolKey : isLoading,
    error: isLiveClientFiltered ? clientFilterPool.error : error,
    /** True when search and filters only cover the first `MAX_COLLECTION_ROWS` records. */
    isTruncated:
      isLiveClientFiltered &&
      clientFilterPool.key === clientFilterPoolKey &&
      clientFilterPool.truncated,
    retry,
    selected,
    setSelected,
  };
}

export type { CategoryFilter, StatusFilter };
