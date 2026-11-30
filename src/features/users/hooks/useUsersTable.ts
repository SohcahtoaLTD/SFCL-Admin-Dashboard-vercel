'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCustomerOverviewClient, fetchCustomersClient } from '../actions/users.client';
import { DEFAULT_CUSTOMERS_PER_PAGE } from '../mappers';
import type {
  AdminUser,
  CustomerOverviewSummary,
  PaginatedCustomers,
  UserStatus,
} from '../types/user';

type StatusFilter = 'all' | UserStatus;
export type UserDateRangePreset = 'all' | 'today' | 'seven_days' | 'thirty_days' | 'custom';
export type UserTierFilter = 'all' | 'Tier 1' | 'Tier 2' | 'Tier 3' | 'No tier';

export interface UserFilters {
  dateRange: UserDateRangePreset;
  dateFrom: string;
  dateTo: string;
  minWallet: string;
  maxWallet: string;
  tier: UserTierFilter;
}

export const DEFAULT_USER_FILTERS: UserFilters = {
  dateRange: 'all',
  dateFrom: '',
  dateTo: '',
  minWallet: '',
  maxWallet: '',
  tier: 'all',
};

const EMPTY_CUSTOMERS_PAGE: PaginatedCustomers = {
  data: [],
  meta: {
    total: 0,
    page: 1,
    perPage: DEFAULT_CUSTOMERS_PER_PAGE,
    lastPage: 1,
  },
};

const EMPTY_OVERVIEW: CustomerOverviewSummary = {
  activeCustomers: 0,
  incompleteRegistrations: 0,
  inactiveCustomers: 0,
  adminUsers: 0,
  activeAdmins: 0,
};

export interface UseUsersTableOptions {
  initialData?: PaginatedCustomers;
  initialOverview?: CustomerOverviewSummary;
  initialError?: string | null;
  isLiveApi?: boolean;
}

function matchesJoinedRange(joinedDate: string, filters: UserFilters): boolean {
  const value = new Date(joinedDate);
  if (Number.isNaN(value.getTime())) return true;

  const now = new Date();

  switch (filters.dateRange) {
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      return value >= start && value <= end;
    }
    case 'seven_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return value >= start && value <= now;
    }
    case 'thirty_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      return value >= start && value <= now;
    }
    case 'custom': {
      if (filters.dateFrom) {
        const from = new Date(filters.dateFrom);
        from.setHours(0, 0, 0, 0);
        if (value < from) return false;
      }
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(23, 59, 59, 999);
        if (value > to) return false;
      }
      return true;
    }
    case 'all':
    default:
      return true;
  }
}

export function useUsersTable({
  initialData = EMPTY_CUSTOMERS_PAGE,
  initialOverview = EMPTY_OVERVIEW,
  initialError = null,
  isLiveApi = false,
}: UseUsersTableOptions = {}) {
  const [status, setStatusState] = useState<StatusFilter>('all');
  const [search, setSearchState] = useState('');
  const [filters, setFiltersState] = useState<UserFilters>(DEFAULT_USER_FILTERS);
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [retryNonce, setRetryNonce] = useState(0);

  const perPageConfig = initialData.meta.perPage || DEFAULT_CUSTOMERS_PER_PAGE;
  const requestKey = `${page}:${retryNonce}`;
  const [resolved, setResolved] = useState<{
    key: string;
    data: PaginatedCustomers;
    overview: CustomerOverviewSummary;
    error: string | null;
  }>({
    key: isLiveApi ? '' : requestKey,
    data: initialData,
    overview: initialOverview,
    error: initialError,
  });
  const overviewLoaded = useRef(false);

  function setStatus(nextStatus: StatusFilter) {
    setStatusState(nextStatus);
    if (!isLiveApi) setPage(1);
  }

  function setSearch(nextSearch: string) {
    setSearchState(nextSearch);
    if (!isLiveApi) setPage(1);
  }

  function setFilters(nextFilters: UserFilters) {
    setFiltersState(nextFilters);
    if (!isLiveApi) setPage(1);
  }

  useEffect(() => {
    if (!isLiveApi) return;

    const controller = new AbortController();
    const activeKey = `${page}:${retryNonce}`;
    const shouldFetchOverview = !overviewLoaded.current || retryNonce > 0;

    fetchCustomersClient({ page, per_page: perPageConfig }, controller.signal)
      .then(async (result) => {
        if (controller.signal.aborted) return;
        let nextOverview: CustomerOverviewSummary | null = null;
        if (shouldFetchOverview) {
          nextOverview = await fetchCustomerOverviewClient(
            page === 1 ? result : undefined,
            controller.signal,
          ).catch(() => null);
          if (!controller.signal.aborted && nextOverview) {
            overviewLoaded.current = true;
          }
        }
        if (controller.signal.aborted) return;
        setResolved((prev) => ({
          key: activeKey,
          data: result,
          overview: nextOverview ?? prev.overview,
          error: null,
        }));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResolved((prev) => ({
          key: activeKey,
          data: prev.data,
          overview: prev.overview,
          error: err instanceof Error ? err.message : 'Unable to load customers. Please try again.',
        }));
      });

    return () => controller.abort();
  }, [isLiveApi, page, perPageConfig, retryNonce]);

  const retry = useCallback(() => {
    setRetryNonce((value) => value + 1);
  }, []);

  const updateUserStatus = useCallback((userId: string, nextStatus: UserStatus) => {
    setResolved((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        data: prev.data.data.map((item) => (item.id === userId ? { ...item, status: nextStatus } : item)),
      },
    }));
  }, []);

  const pageData = resolved.data;
  const overview = resolved.overview;
  const isLoading = isLiveApi && resolved.key !== requestKey;
  const error = resolved.error;

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return pageData.data.filter((user: AdminUser) => {
      if (status !== 'all' && user.status !== status) return false;

      if (query && !user.name.toLowerCase().includes(query) && !user.email.toLowerCase().includes(query)) {
        return false;
      }

      if (filters.tier !== 'all') {
        const userTier = user.tier ?? 'No tier';
        if (userTier !== filters.tier) return false;
      }

      if (filters.minWallet) {
        const minWallet = Number(filters.minWallet);
        if (!Number.isNaN(minWallet) && (user.walletBalance ?? 0) < minWallet) return false;
      }

      if (filters.maxWallet) {
        const maxWallet = Number(filters.maxWallet);
        if (!Number.isNaN(maxWallet) && (user.walletBalance ?? 0) > maxWallet) return false;
      }

      if (!matchesJoinedRange(user.joinedDate, filters)) return false;

      return true;
    });
  }, [pageData.data, status, search, filters]);

  const perPage = pageData.meta.perPage || DEFAULT_CUSTOMERS_PER_PAGE;
  const pageCount = Math.max(1, pageData.meta.lastPage || 1);
  const totalCount = pageData.meta.total;
  const startItem = visibleRows.length === 0 ? 0 : (page - 1) * perPage + 1;
  const endItem = visibleRows.length === 0 ? 0 : (page - 1) * perPage + visibleRows.length;

  return {
    status,
    setStatus,
    search,
    setSearch,
    filters,
    setFilters,
    rows: visibleRows,
    page,
    setPage,
    pageCount,
    totalCount,
    visibleRows,
    overview,
    startItem,
    endItem,
    isLoading,
    error,
    retry,
    updateUserStatus,
  };
}

export type { StatusFilter };
