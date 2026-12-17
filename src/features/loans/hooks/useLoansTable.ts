'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { matchesDateRangeFilter, type SharedDateRangePreset } from '@/lib/filters';
import {
  fetchAllLoansClient,
  fetchLoansClient,
  fetchLoansSummaryClient,
  updateLoanStatusClient,
} from '../actions/loans.client';
import { DEFAULT_LOANS_PER_PAGE, buildLoanSummary, normalizeLoanStatus } from '../mappers';
import type {
  ApiLoanCategory,
  ApiLoanStatus,
  Loan,
  LoanListParams,
  LoanStatus,
  LoanSummary,
  PaginatedLoans,
} from '../types/loan';

export type LoanCategoryFilter = 'all' | ApiLoanCategory;
export type LoanStatusFilter = 'all' | ApiLoanStatus;

export interface LoanAdvancedFilters {
  dateRange: SharedDateRangePreset;
  dateFrom: string;
  dateTo: string;
  minAmount: string;
  maxAmount: string;
}

export const DEFAULT_LOAN_ADVANCED_FILTERS: LoanAdvancedFilters = {
  dateRange: 'all',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
};

function matchesLoanAdvancedFilters(loan: Loan, filters: LoanAdvancedFilters): boolean {
  if (!matchesDateRangeFilter(loan.requested, filters)) return false;

  if (filters.minAmount.trim() !== '') {
    const minAmount = Number(filters.minAmount);
    if (Number.isFinite(minAmount) && loan.amount < minAmount) return false;
  }

  if (filters.maxAmount.trim() !== '') {
    const maxAmount = Number(filters.maxAmount);
    if (Number.isFinite(maxAmount) && loan.amount > maxAmount) return false;
  }

  return true;
}

const MOCK_PAGE_SIZE = 10;

const MOCK_STATUS_MATCH: Record<ApiLoanStatus, readonly LoanStatus[]> = {
  INITIALIZED: ['initialized'],
  PENDING: ['pending', 'in-review'],
  UNDER_REVIEW: ['under-review', 'in-review'],
  APPROVED: ['approved'],
  REJECTED: ['rejected', 'declined'],
  DISBURSED: ['disbursed', 'active'],
  CLOSED: ['closed', 'repay'],
  DEFAULTED: ['defaulted'],
  WITHDRAWN: ['withdrawn'],
};

export interface UseLoansTableOptions {
  initialData: PaginatedLoans;
  initialSummary: LoanSummary;
  /** True when `initialSummary` was loaded from the API, so mount need not refetch it. */
  hasInitialSummary?: boolean;
  initialError?: string | null;
  mockLoans?: Loan[];
  isLiveApi?: boolean;
  initialStatus?: LoanStatusFilter;
}

export function buildLoanServerParams({
  page,
  category,
  status,
}: {
  page: number;
  category: LoanCategoryFilter;
  status: LoanStatusFilter;
}): LoanListParams {
  return {
    page,
    per_page: DEFAULT_LOANS_PER_PAGE,
    ...(category !== 'all' ? { category } : {}),
    ...(status !== 'all' ? { status } : {}),
  };
}

export function useLoansTable({
  initialData,
  initialSummary,
  hasInitialSummary = false,
  initialError = null,
  mockLoans,
  isLiveApi = false,
  initialStatus = 'all',
}: UseLoansTableOptions) {
  const { startDate: yearStartDate, endDate: yearEndDate, hasProvider: hasYearProvider } =
    useReportingYear();
  const [category, setCategory] = useState<LoanCategoryFilter>('all');
  const [status, setStatus] = useState<LoanStatusFilter>(initialStatus);
  const [advancedFilters, setAdvancedFilters] = useState<LoanAdvancedFilters>(
    DEFAULT_LOAN_ADVANCED_FILTERS,
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [selected, setSelected] = useState<Loan | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, LoanStatus>>({});

  const [pageData, setPageData] = useState<PaginatedLoans>(initialData);
  const [clientFilterPool, setClientFilterPool] = useState<{
    key: string;
    items: Loan[];
    truncated: boolean;
    error: string | null;
  }>({
    key: '',
    items: [],
    truncated: false,
    error: null,
  });
  const [summary, setSummary] = useState<LoanSummary>(initialSummary);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [retryNonce, setRetryNonce] = useState(0);

  const effectiveAdvancedFilters = useMemo<LoanAdvancedFilters>(
    () =>
      hasYearProvider && advancedFilters.dateRange === 'all'
        ? {
            ...advancedFilters,
            dateRange: 'custom',
            dateFrom: yearStartDate,
            dateTo: yearEndDate,
          }
        : advancedFilters,
    [advancedFilters, hasYearProvider, yearEndDate, yearStartDate],
  );

  const [appliedFilters, setAppliedFilters] = useState({
    category,
    status,
    advancedFilters,
    search,
    yearStartDate,
    yearEndDate,
  });
  if (
    appliedFilters.category !== category ||
    appliedFilters.status !== status ||
    appliedFilters.advancedFilters !== advancedFilters ||
    appliedFilters.search !== search ||
    appliedFilters.yearStartDate !== yearStartDate ||
    appliedFilters.yearEndDate !== yearEndDate
  ) {
    setAppliedFilters({ category, status, advancedFilters, search, yearStartDate, yearEndDate });
    setPage(1);
  }

  const trimmedSearch = search.trim();
  const hasAdvancedFilters =
    hasYearProvider ||
    advancedFilters.dateRange !== 'all' ||
    advancedFilters.dateFrom !== '' ||
    advancedFilters.dateTo !== '' ||
    advancedFilters.minAmount.trim() !== '' ||
    advancedFilters.maxAmount.trim() !== '';
  const isLiveClientFiltered = isLiveApi && (trimmedSearch.length > 0 || hasAdvancedFilters);
  const clientFilterPoolKey = `${category}:${status}:${retryNonce}`;

  const lastAppliedQueryRef = useRef({ page, category, status, retryNonce });
  // The server render already loaded the summary; skip fetching it again on mount.
  const skipSummaryFetchRef = useRef(hasInitialSummary);

  useEffect(() => {
    if (!isLiveApi) return;
    if (skipSummaryFetchRef.current) {
      skipSummaryFetchRef.current = false;
      return;
    }

    const controller = new AbortController();
    fetchLoansSummaryClient(controller.signal)
      .then((nextSummary) => {
        if (!controller.signal.aborted) {
          setSummary(nextSummary);
        }
      })
      .catch(() => {});

    return () => {
      controller.abort();
    };
  }, [isLiveApi, retryNonce]);

  useEffect(() => {
    if (!isLiveApi || isLiveClientFiltered) return;

    const prev = lastAppliedQueryRef.current;
    const isInitialUnchanged =
      prev.page === page &&
      prev.category === category &&
      prev.status === status &&
      prev.retryNonce === retryNonce &&
      retryNonce === 0;
    if (isInitialUnchanged) {
      return;
    }
    lastAppliedQueryRef.current = { page, category, status, retryNonce };

    const controller = new AbortController();
    const params = buildLoanServerParams({ page, category, status });

    setIsLoading(true);
    setError(null);

    fetchLoansClient(params, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPageData(result);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Unable to load loans. Please try again.';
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
  }, [isLiveApi, isLiveClientFiltered, page, category, status, retryNonce]);

  useEffect(() => {
    if (!isLiveClientFiltered) return;
    if (clientFilterPool.key === clientFilterPoolKey) return;

    const controller = new AbortController();

    fetchAllLoansClient(
      {
        ...(category !== 'all' ? { category } : {}),
        ...(status !== 'all' ? { status } : {}),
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
        const message = err instanceof Error ? err.message : 'Unable to load loans. Please try again.';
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
  }, [isLiveClientFiltered, clientFilterPool.key, clientFilterPoolKey, category, status]);

  const retry = useCallback(() => {
    setRetryNonce((value) => value + 1);
  }, []);

  const mockSource = mockLoans ?? initialData.data;

  const mockLoansWithOverrides = useMemo(
    () =>
      isLiveApi
        ? []
        : mockSource.map((loan) =>
            statusOverrides[loan.id] ? { ...loan, status: statusOverrides[loan.id] } : loan,
          ),
    [isLiveApi, mockSource, statusOverrides],
  );

  const mockSummary = useMemo(
    () => (isLiveApi ? null : buildLoanSummary(mockLoansWithOverrides)),
    [isLiveApi, mockLoansWithOverrides],
  );

  const mockRows = useMemo(() => {
    if (isLiveApi) return [];
    const query = search.trim().toLowerCase();

    return mockLoansWithOverrides.filter((loan) => {
        if (category !== 'all' && loan.category !== category) return false;
        if (status !== 'all') {
          const allowed = MOCK_STATUS_MATCH[status] ?? [normalizeLoanStatus(status)];
          if (!allowed.includes(loan.status)) return false;
        }
        if (!matchesLoanAdvancedFilters(loan, effectiveAdvancedFilters)) return false;
        if (
          query.length > 0 &&
          !loan.customerName.toLowerCase().includes(query) &&
          !loan.customerEmail.toLowerCase().includes(query) &&
          !loan.reference.toLowerCase().includes(query) &&
          !loan.product.toLowerCase().includes(query) &&
          !(loan.productName ?? '').toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      });
  }, [isLiveApi, mockLoansWithOverrides, category, status, effectiveAdvancedFilters, search]);

  const liveRows = useMemo(() => {
    if (!isLiveApi) return [];
    const query = trimmedSearch.toLowerCase();
    const source = isLiveClientFiltered
      ? clientFilterPool.key === clientFilterPoolKey
        ? clientFilterPool.items
        : []
      : pageData.data;
    const withOverrides = source.map((loan) =>
      statusOverrides[loan.id] ? { ...loan, status: statusOverrides[loan.id] } : loan,
    );

    if (!isLiveClientFiltered) return withOverrides;

    return withOverrides.filter((loan) => {
      if (!matchesLoanAdvancedFilters(loan, effectiveAdvancedFilters)) return false;
      if (
        query.length > 0 &&
        !loan.customerName.toLowerCase().includes(query) &&
        !loan.customerEmail.toLowerCase().includes(query) &&
        !loan.reference.toLowerCase().includes(query) &&
        !loan.product.toLowerCase().includes(query) &&
        !(loan.productName ?? '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [
    isLiveApi,
    isLiveClientFiltered,
    clientFilterPool,
    clientFilterPoolKey,
    pageData.data,
    statusOverrides,
    effectiveAdvancedFilters,
    trimmedSearch,
  ]);

  const perPage = isLiveApi ? pageData.meta.perPage || DEFAULT_LOANS_PER_PAGE : MOCK_PAGE_SIZE;
  const pageCount = isLiveApi
    ? isLiveClientFiltered
      ? Math.max(1, Math.ceil(liveRows.length / perPage))
      : Math.max(1, pageData.meta.lastPage)
    : Math.max(1, Math.ceil(mockRows.length / MOCK_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);

  const visibleRows = useMemo(
    () =>
      isLiveApi
        ? isLiveClientFiltered
          ? liveRows.slice((currentPage - 1) * perPage, currentPage * perPage)
          : liveRows
        : mockRows.slice((currentPage - 1) * MOCK_PAGE_SIZE, currentPage * MOCK_PAGE_SIZE),
    [isLiveApi, isLiveClientFiltered, liveRows, mockRows, currentPage, perPage],
  );

  const totalCount = isLiveApi
    ? isLiveClientFiltered
      ? liveRows.length
      : pageData.meta.total
    : mockRows.length;

  const updateLoanStatus = useCallback(
    async (loan: Loan, nextStatus: ApiLoanStatus, reason?: string) => {
      if (!isLiveApi) {
        setStatusOverrides((current) => ({ ...current, [loan.id]: normalizeLoanStatus(nextStatus) }));
        return;
      }

      setIsUpdatingStatus(true);
      try {
        await updateLoanStatusClient(loan.id, { status: nextStatus, reason });
        setRetryNonce((value) => value + 1);
      } finally {
        setIsUpdatingStatus(false);
      }
    },
    [isLiveApi],
  );

  return {
    category,
    setCategory,
    status,
    setStatus,
    advancedFilters,
    setAdvancedFilters,
    search,
    setSearch,
    page: currentPage,
    setPage,
    perPage,
    pageCount,
    visibleRows,
    totalCount,
    summary: mockSummary ?? summary,
    isLoading: isLiveClientFiltered ? clientFilterPool.key !== clientFilterPoolKey : isLoading,
    isUpdatingStatus,
    error: isLiveClientFiltered ? clientFilterPool.error : error,
    /** True when search and filters only cover the first `MAX_COLLECTION_ROWS` records. */
    isTruncated:
      isLiveClientFiltered &&
      clientFilterPool.key === clientFilterPoolKey &&
      clientFilterPool.truncated,
    retry,
    selected,
    setSelected,
    updateLoanStatus,
  };
}
