'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchStatementRequestsClient } from '../actions/loans.client';
import type {
  LoanStatementRequest,
  PaginatedStatementRequests,
  StatementRequestStatus,
} from '../types/loan';

const DEFAULT_QUEUE_PER_PAGE = 15;

const EMPTY_QUEUE: PaginatedStatementRequests = {
  data: [],
  meta: {
    total: 0,
    page: 1,
    perPage: DEFAULT_QUEUE_PER_PAGE,
    lastPage: 1,
  },
};

export interface UseStatementRequestsOptions {
  isLiveApi?: boolean;
}

/**
 * Manages the admin loan statement requests queue (`GET /api/loans/admin/statement-requests`).
 */
export function useStatementRequests({ isLiveApi = false }: UseStatementRequestsOptions = {}) {
  const [status, setStatusState] = useState<StatementRequestStatus>('REQUESTED');
  const [page, setPage] = useState(1);
  const [nonce, setNonce] = useState(0);
  const [pendingTotal, setPendingTotal] = useState<number>(0);

  const requestKey = `${status}:${page}:${nonce}`;
  const [resolved, setResolved] = useState<{
    key: string;
    data: PaginatedStatementRequests;
    error: string | null;
  }>({
    key: isLiveApi ? '' : requestKey,
    data: EMPTY_QUEUE,
    error: null,
  });

  const setStatus = useCallback((nextStatus: StatementRequestStatus) => {
    setStatusState(nextStatus);
    setPage(1);
  }, []);

  const refresh = useCallback(() => {
    setNonce((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!isLiveApi) return;

    const controller = new AbortController();
    const activeKey = `${status}:${page}:${nonce}`;

    fetchStatementRequestsClient(
      { status, page, per_page: DEFAULT_QUEUE_PER_PAGE },
      controller.signal,
    )
      .then((result) => {
        setResolved({ key: activeKey, data: result, error: null });
        if (status === 'REQUESTED') {
          setPendingTotal(result.meta.total);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResolved((prev) => ({
          key: activeKey,
          data: prev.data,
          error: err instanceof Error ? err.message : 'Unable to load statement requests.',
        }));
      });

    return () => controller.abort();
  }, [isLiveApi, status, page, nonce]);

  const isLoading = isLiveApi && resolved.key !== requestKey;
  const rows: LoanStatementRequest[] = resolved.data.data;

  return {
    status,
    setStatus,
    page,
    setPage,
    perPage: resolved.data.meta.perPage,
    pageCount: resolved.data.meta.lastPage,
    totalCount: resolved.data.meta.total,
    pendingTotal,
    rows,
    isLoading,
    error: resolved.error,
    retry: refresh,
    refresh,
  };
}
