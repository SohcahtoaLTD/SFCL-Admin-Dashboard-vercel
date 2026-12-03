'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchAllStatementRequestsClient,
  fetchStatementRequestsClient,
} from '../actions/loans.client';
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
  const [search, setSearchState] = useState('');
  const [page, setPage] = useState(1);
  const [nonce, setNonce] = useState(0);
  const [pendingTotal, setPendingTotal] = useState<number>(0);

  const trimmedSearch = search.trim();
  const isSearchMode = isLiveApi && trimmedSearch.length > 0;
  const requestKey = `${status}:${page}:${nonce}`;
  const searchPoolKey = `${status}:${nonce}`;
  const [resolved, setResolved] = useState<{
    key: string;
    data: PaginatedStatementRequests;
    error: string | null;
  }>({
    key: isLiveApi ? '' : requestKey,
    data: EMPTY_QUEUE,
    error: null,
  });
  const [searchPool, setSearchPool] = useState<{
    key: string;
    items: LoanStatementRequest[];
    truncated: boolean;
    error: string | null;
  }>({
    key: '',
    items: [],
    truncated: false,
    error: null,
  });

  const setStatus = useCallback((nextStatus: StatementRequestStatus) => {
    setStatusState(nextStatus);
    setPage(1);
  }, []);

  const setSearch = useCallback((nextSearch: string) => {
    setSearchState(nextSearch);
    setPage(1);
  }, []);

  const refresh = useCallback(() => {
    setNonce((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!isLiveApi || isSearchMode) return;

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
  }, [isLiveApi, isSearchMode, status, page, nonce]);

  useEffect(() => {
    if (!isSearchMode) return;
    if (searchPool.key === searchPoolKey) return;

    const controller = new AbortController();
    const activeKey = searchPoolKey;

    fetchAllStatementRequestsClient(status, controller.signal)
      .then(({ items, truncated }) => {
        setSearchPool({ key: activeKey, items, truncated, error: null });
        // A partial load undercounts the queue, so keep the server's total then.
        if (status === 'REQUESTED' && !truncated) {
          setPendingTotal(items.length);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSearchPool((prev) => ({
          key: activeKey,
          items: prev.items,
          truncated: prev.truncated,
          error: err instanceof Error ? err.message : 'Unable to load statement requests.',
        }));
      });

    return () => controller.abort();
  }, [isSearchMode, searchPool.key, searchPoolKey, status]);

  const filteredSearchRows = useMemo(() => {
    if (!isSearchMode || searchPool.key !== searchPoolKey) return [];
    const query = trimmedSearch.toLowerCase();
    return searchPool.items.filter(
      (req) =>
        req.requestedByName.toLowerCase().includes(query) ||
        req.loanApplicationId.toLowerCase().includes(query) ||
        (req.note ?? '').toLowerCase().includes(query),
    );
  }, [isSearchMode, searchPool, searchPoolKey, trimmedSearch]);

  const perPage = resolved.data.meta.perPage || DEFAULT_QUEUE_PER_PAGE;
  const totalCount = isSearchMode ? filteredSearchRows.length : resolved.data.meta.total;
  const pageCount = isSearchMode
    ? Math.max(1, Math.ceil(totalCount / perPage))
    : Math.max(1, resolved.data.meta.lastPage);
  const currentPage = Math.min(page, pageCount);
  const rows: LoanStatementRequest[] = isSearchMode
    ? filteredSearchRows.slice((currentPage - 1) * perPage, currentPage * perPage)
    : resolved.data.data;
  const isLoading = isLiveApi
    ? isSearchMode
      ? searchPool.key !== searchPoolKey
      : resolved.key !== requestKey
    : false;
  const error = isSearchMode ? searchPool.error : resolved.error;
  const isTruncated = isSearchMode && searchPool.key === searchPoolKey && searchPool.truncated;

  return {
    status,
    setStatus,
    search,
    setSearch,
    page: currentPage,
    setPage,
    perPage,
    pageCount,
    totalCount,
    pendingTotal,
    rows,
    isLoading,
    error,
    /** True when search only covers the first `MAX_COLLECTION_ROWS` requests. */
    isTruncated,
    retry: refresh,
    refresh,
  };
}
