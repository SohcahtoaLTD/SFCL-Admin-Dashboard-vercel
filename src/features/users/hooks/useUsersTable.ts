'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { matchesDateRangeFilter, parseFilterDate } from '@/lib/filters';
import { fetchAllCustomersClient, fetchCustomerOverviewClient } from '../actions/users.client';
import { DEFAULT_CUSTOMERS_PER_PAGE } from '../mappers';
import type {
  AdminUser,
  CustomerOverviewSummary,
  PaginatedCustomers,
  UserStatus,
} from '../types/user';

type StatusFilter = 'all' | UserStatus | 'frozen';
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
  initialStatus?: StatusFilter;
  isLiveApi?: boolean;
}

function matchesJoinedRange(joinedDate: string, filters: UserFilters): boolean {
  // A customer with no readable join date stays visible rather than vanishing from every tab.
  if (!parseFilterDate(joinedDate)) return true;
  return matchesDateRangeFilter(joinedDate, filters);
}

export function useUsersTable({
  initialData = EMPTY_CUSTOMERS_PAGE,
  initialOverview = EMPTY_OVERVIEW,
  initialError = null,
  initialStatus = 'all',
  isLiveApi = false,
}: UseUsersTableOptions = {}) {
  const {
    startDate: yearStartDate,
    endDate: yearEndDate,
    hasProvider: hasYearProvider,
  } = useReportingYear();
  const [status, setStatusState] = useState<StatusFilter>(initialStatus);
  const [search, setSearchState] = useState('');
  const [filters, setFiltersState] = useState<UserFilters>(DEFAULT_USER_FILTERS);
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [retryNonce, setRetryNonce] = useState(0);

  const perPageConfig = initialData.meta.perPage || DEFAULT_CUSTOMERS_PER_PAGE;
  const requestKey = `${retryNonce}`;
  const [resolved, setResolved] = useState<{
    key: string;
    users: AdminUser[];
    truncated: boolean;
    overview: CustomerOverviewSummary;
    error: string | null;
  }>({
    key: isLiveApi ? '' : requestKey,
    users: initialData.data,
    truncated: false,
    overview: initialOverview,
    error: initialError,
  });
  const overviewLoaded = useRef(false);

  function setStatus(nextStatus: StatusFilter) {
    setStatusState(nextStatus);
    setPage(1);
  }

  function setSearch(nextSearch: string) {
    setSearchState(nextSearch);
    setPage(1);
  }

  function setFilters(nextFilters: UserFilters) {
    setFiltersState(nextFilters);
    setPage(1);
  }

  useEffect(() => {
    if (!isLiveApi) return;

    const controller = new AbortController();
    const activeKey = `${retryNonce}`;
    const shouldFetchOverview = !overviewLoaded.current || retryNonce > 0;

    // The overview counts do not depend on the customer pages, so both load together.
    const overviewRequest = shouldFetchOverview
      ? fetchCustomerOverviewClient(undefined, controller.signal).catch(() => null)
      : Promise.resolve(null);

    Promise.all([fetchAllCustomersClient(controller.signal), overviewRequest])
      .then(([{ items: users, truncated }, nextOverview]) => {
        if (!controller.signal.aborted && nextOverview) {
          overviewLoaded.current = true;
        }
        if (controller.signal.aborted) return;
        setResolved((prev) => ({
          key: activeKey,
          users,
          truncated,
          overview: nextOverview ?? prev.overview,
          error: null,
        }));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResolved((prev) => ({
          key: activeKey,
          users: prev.users,
          truncated: prev.truncated,
          overview: prev.overview,
          error: err instanceof Error ? err.message : 'Unable to load customers. Please try again.',
        }));
      });

    return () => controller.abort();
  }, [isLiveApi, retryNonce]);

  const retry = useCallback(() => {
    setRetryNonce((value) => value + 1);
  }, []);

  const updateUserStatus = useCallback((userId: string, nextStatus: UserStatus) => {
    setResolved((prev) => ({
      ...prev,
      users: prev.users.map((item) =>
        item.id === userId ? { ...item, status: nextStatus } : item,
      ),
    }));
  }, []);

  const overview = useMemo<CustomerOverviewSummary>(() => {
    const base = resolved.overview;
    const totalCustomers =
      base.totalCustomers ??
      base.activeCustomers + base.incompleteRegistrations + base.inactiveCustomers;
    const derivedFrozen = resolved.users.filter((user) => user.isFrozen).length;
    const derivedActiveFrozen = resolved.users.filter(
      (user) => user.isFrozen && user.status === 'active',
    ).length;

    return {
      ...base,
      totalCustomers,
      frozenAccounts: base.frozenAccounts ?? derivedFrozen,
      activeFrozenAccounts: base.activeFrozenAccounts ?? derivedActiveFrozen,
    };
  }, [resolved.overview, resolved.users]);
  const isLoading = isLiveApi && resolved.key !== requestKey;
  const error = resolved.error;
  const isTruncated = isLiveApi && resolved.key === requestKey && resolved.truncated;

  const effectiveFilters = useMemo<UserFilters>(
    () =>
      hasYearProvider && filters.dateRange === 'all'
        ? { ...filters, dateRange: 'custom', dateFrom: yearStartDate, dateTo: yearEndDate }
        : filters,
    [filters, hasYearProvider, yearEndDate, yearStartDate],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return resolved.users.filter((user: AdminUser) => {
      if (status === 'frozen') {
        if (!user.isFrozen) return false;
      } else if (status !== 'all' && user.status !== status) {
        return false;
      } else if (status === 'active' && user.isFrozen) {
        // A frozen account can't be used, so it isn't active even when its status says so.
        return false;
      }

      if (
        query &&
        !user.name.toLowerCase().includes(query) &&
        !user.email.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (effectiveFilters.tier !== 'all') {
        const userTier = user.tier ?? 'No tier';
        if (userTier !== effectiveFilters.tier) return false;
      }

      if (effectiveFilters.minWallet) {
        const minWallet = Number(effectiveFilters.minWallet);
        if (!Number.isNaN(minWallet) && (user.walletBalance ?? 0) < minWallet) return false;
      }

      if (effectiveFilters.maxWallet) {
        const maxWallet = Number(effectiveFilters.maxWallet);
        if (!Number.isNaN(maxWallet) && (user.walletBalance ?? 0) > maxWallet) return false;
      }

      // Frozen accounts need action whenever the customer joined, so the reporting year
      // doesn't hide them. Filters the admin picks still apply.
      const dateFilters = status === 'frozen' ? filters : effectiveFilters;
      if (!matchesJoinedRange(user.joinedDate, dateFilters)) return false;

      return true;
    });
  }, [resolved.users, status, search, filters, effectiveFilters]);

  const perPage = perPageConfig;
  const totalCount = filteredRows.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / perPage));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = useMemo(
    () => filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage),
    [filteredRows, currentPage, perPage],
  );
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const endItem = Math.min(currentPage * perPage, totalCount);

  return {
    status,
    setStatus,
    search,
    setSearch,
    filters,
    setFilters,
    rows: filteredRows,
    page: currentPage,
    setPage,
    pageCount,
    totalCount,
    visibleRows,
    overview,
    startItem,
    endItem,
    isLoading,
    error,
    /** True when search and filters only cover the first `MAX_COLLECTION_ROWS` customers. */
    isTruncated,
    retry,
    updateUserStatus,
  };
}

export type { StatusFilter };
