'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminUsersApiError, fetchAdminUsersClient } from '../actions/admin-users.client';
import { computeAdminUsersSummary, formatAdminUserType } from '../mappers';
import type { AdminStatusFilter, AdminUser } from '../types/admin-user';

const PAGE_SIZE = 10;

export function useAdminUsersTable() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  const [statusFilter, setStatusFilterState] = useState<AdminStatusFilter>('all');
  const [search, setSearchState] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void fetchAdminUsersClient(controller.signal)
      .then((data) => {
        if (!active) return;
        setAdmins(data);
        setSelected((prev) => data.find((item) => item.staffId === prev?.staffId) ?? prev);
        setError(null);
        setForbidden(false);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setForbidden(err instanceof AdminUsersApiError && err.status === 403);
        setError(
          err instanceof Error ? err.message : 'Unable to load admin users. Please try again.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadCount]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    setReloadCount((count) => count + 1);
  }, []);

  /** Reloads in the background, keeping the current rows on screen. */
  const refresh = useCallback(() => setReloadCount((count) => count + 1), []);

  const setStatusFilter = useCallback((next: AdminStatusFilter) => {
    setStatusFilterState(next);
    setPage(1);
  }, []);

  const setSearch = useCallback((next: string) => {
    setSearchState(next);
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setStatusFilterState('all');
    setSearchState('');
    setPage(1);
  }, []);

  const summary = useMemo(() => computeAdminUsersSummary(admins), [admins]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return admins.filter((admin) => {
      if (statusFilter !== 'all' && admin.displayStatus !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        admin.fullName,
        admin.email,
        admin.staffId,
        formatAdminUserType(admin.userType),
        admin.roleName ?? '',
        admin.businessUnitName ?? '',
        admin.branchName ?? '',
        admin.branchCode ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [admins, search, statusFilter]);

  const totalCount = filteredRows.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleRows = useMemo(
    () => filteredRows.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredRows, startIndex],
  );
  const startItem = totalCount === 0 ? 0 : startIndex + 1;
  const endItem = Math.min(startIndex + PAGE_SIZE, totalCount);
  const hasLocalFilters = statusFilter !== 'all' || search.trim().length > 0;

  const prependAdmin = useCallback((created: AdminUser | null) => {
    // Without a readable record, reload the list rather than show a half-empty row.
    if (!created || created.displayStatus === 'unknown') {
      setReloadCount((count) => count + 1);
      return;
    }
    setAdmins((prev) => [created, ...prev.filter((item) => item.staffId !== created.staffId)]);
    setPage(1);
  }, []);

  const updateAdmin = useCallback((updated: AdminUser) => {
    setAdmins((prev) => prev.map((item) => (item.staffId === updated.staffId ? updated : item)));
    setSelected((prev) => (prev && prev.staffId === updated.staffId ? updated : prev));
  }, []);

  const removeAdmin = useCallback((staffId: string) => {
    setAdmins((prev) => prev.filter((item) => item.staffId !== staffId));
    setSelected((prev) => (prev?.staffId === staffId ? null : prev));
  }, []);

  return {
    admins,
    loading,
    error,
    forbidden,
    retry,
    refresh,
    prependAdmin,
    updateAdmin,
    removeAdmin,
    summary,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    clearFilters,
    hasLocalFilters,
    page: safePage,
    setPage,
    pageCount,
    totalCount,
    visibleRows,
    startItem,
    endItem,
    selected,
    setSelected,
  };
}
