'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  initialError?: string | null;
  mockLoans?: Loan[];
  isLiveApi?: boolean;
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
  initialError = null,
  mockLoans,
  isLiveApi = false,
}: UseLoansTableOptions) {
  const [category, setCategory] = useState<LoanCategoryFilter>('all');
  const [status, setStatus] = useState<LoanStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [selected, setSelected] = useState<Loan | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, LoanStatus>>({});

  const [pageData, setPageData] = useState<PaginatedLoans>(initialData);
  const [summary, setSummary] = useState<LoanSummary>(initialSummary);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [retryNonce, setRetryNonce] = useState(0);
  const isInitialMount = useRef(true);

  const [appliedFilters, setAppliedFilters] = useState({ category, status, search });
  if (
    appliedFilters.category !== category ||
    appliedFilters.status !== status ||
    appliedFilters.search !== search
  ) {
    setAppliedFilters({ category, status, search });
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
    const params = buildLoanServerParams({ page, category, status });

    setIsLoading(true);
    setError(null);

    const summaryPromise =
      retryNonce > 0
        ? fetchLoansSummaryClient(controller.signal).then((nextSummary) => {
            if (!controller.signal.aborted) {
              setSummary(nextSummary);
            }
          })
        : Promise.resolve();

    Promise.all([fetchLoansClient(params, controller.signal), summaryPromise])
      .then(([result]) => {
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
  }, [isLiveApi, page, category, status, retryNonce]);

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
  }, [isLiveApi, mockLoansWithOverrides, category, status, search]);

  const liveRows = useMemo(() => {
    if (!isLiveApi) return [];
    const query = search.trim().toLowerCase();
    const withOverrides = pageData.data.map((loan) =>
      statusOverrides[loan.id] ? { ...loan, status: statusOverrides[loan.id] } : loan,
    );

    if (!query) return withOverrides;
    return withOverrides.filter(
      (loan) =>
        loan.customerName.toLowerCase().includes(query) ||
        loan.customerEmail.toLowerCase().includes(query) ||
        loan.reference.toLowerCase().includes(query) ||
        loan.product.toLowerCase().includes(query) ||
        (loan.productName ?? '').toLowerCase().includes(query),
    );
  }, [isLiveApi, pageData.data, statusOverrides, search]);

  const pageCount = isLiveApi
    ? Math.max(1, pageData.meta.lastPage)
    : Math.max(1, Math.ceil(mockRows.length / MOCK_PAGE_SIZE));

  const visibleRows = useMemo(
    () => (isLiveApi ? liveRows : mockRows.slice((page - 1) * MOCK_PAGE_SIZE, page * MOCK_PAGE_SIZE)),
    [isLiveApi, liveRows, mockRows, page],
  );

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
    search,
    setSearch,
    page,
    setPage,
    perPage: isLiveApi ? pageData.meta.perPage : MOCK_PAGE_SIZE,
    pageCount,
    visibleRows,
    totalCount: isLiveApi ? pageData.meta.total : mockRows.length,
    summary: mockSummary ?? summary,
    isLoading,
    isUpdatingStatus,
    error,
    retry,
    selected,
    setSelected,
    updateLoanStatus,
  };
}
