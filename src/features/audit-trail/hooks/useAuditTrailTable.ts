'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { fetchAuditEventsClient } from '../actions/audit-trail.client';
import {
  DEFAULT_AUDIT_EVENTS_PER_PAGE,
  countActiveAuditEventFilters,
  isUuidString,
  resolveAuditEventsDateWindow,
} from '../mappers';
import {
  DEFAULT_AUDIT_EVENTS_FILTERS,
  type AuditEventSignalTab,
  type AuditEventSummary,
  type AuditEventsQueryParams,
  type AuditEventsUiFilters,
  type PaginatedAuditEvents,
} from '../types/audit-trail';

export type QuickUuidTargetField = 'actor_id' | 'target_id' | 'correlation_id';

interface UseAuditTrailTableOptions {
  initialData?: PaginatedAuditEvents | null;
  initialError?: string | null;
  canReadEvents?: boolean;
  initialService?: string;
}

const EMPTY_EVENTS_PAGE: PaginatedAuditEvents = {
  items: [],
  page: 1,
  perPage: DEFAULT_AUDIT_EVENTS_PER_PAGE,
  total: 0,
  totalPages: 1,
};

export function useAuditTrailTable({
  initialData,
  initialError = null,
  canReadEvents = true,
  initialService = '',
}: UseAuditTrailTableOptions) {
  const { year } = useReportingYear();
  const [signalTab, setSignalTabState] = useState<AuditEventSignalTab>('all');
  const [quickQuery, setQuickQueryState] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [uuidField, setUuidFieldState] = useState<QuickUuidTargetField>('actor_id');
  const [filters, setFiltersState] = useState<AuditEventsUiFilters>(() => ({
    ...DEFAULT_AUDIT_EVENTS_FILTERS,
    ...(initialService.trim() ? { service: initialService.trim() } : {}),
  }));
  const [page, setPage] = useState(initialData?.page ?? 1);
  const [selected, setSelected] = useState<AuditEventSummary | null>(null);

  const [data, setData] = useState<PaginatedAuditEvents>(initialData ?? EMPTY_EVENTS_PAGE);
  const [isLoading, setIsLoading] = useState<boolean>(canReadEvents && !initialData && !initialError);
  const [error, setError] = useState<string | null>(initialError);
  const [reloadNonce, setReloadNonce] = useState(0);

  const initialSkipRef = useRef<boolean>(Boolean(initialData || initialError));
  const initialYearRef = useRef<number>(year);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(quickQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [quickQuery]);

  const setSignalTab = useCallback((next: AuditEventSignalTab) => {
    setSignalTabState(next);
    setPage(1);
  }, []);

  const setQuickQuery = useCallback((next: string) => {
    setQuickQueryState(next);
    setPage(1);
  }, []);

  const setUuidField = useCallback((next: QuickUuidTargetField) => {
    setUuidFieldState(next);
    setPage(1);
  }, []);

  const setFilters = useCallback((next: AuditEventsUiFilters) => {
    setFiltersState(next);
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setSignalTabState('all');
    setQuickQueryState('');
    setDebouncedQuery('');
    setFiltersState(DEFAULT_AUDIT_EVENTS_FILTERS);
    setPage(1);
  }, []);

  const filterByCorrelationId = useCallback((correlationId: string) => {
    setSelected(null);
    setSignalTabState('all');
    setQuickQueryState('');
    setDebouncedQuery('');
    setFiltersState((prev) => ({
      ...prev,
      correlationId,
    }));
    setPage(1);
  }, []);

  const dateWindow = useMemo(
    () =>
      resolveAuditEventsDateWindow({
        dateRange: filters.dateRange,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        reportingYear: year,
      }),
    [filters.dateFrom, filters.dateRange, filters.dateTo, year],
  );

  const queryParams = useMemo<AuditEventsQueryParams>(() => {
    const params: AuditEventsQueryParams = {
      from: dateWindow.fromIso,
      to: dateWindow.toIso,
      page,
      per_page: DEFAULT_AUDIT_EVENTS_PER_PAGE,
    };

    if (filters.service.trim()) params.service = filters.service.trim();
    if (filters.action.trim()) params.action = filters.action.trim();
    if (filters.route.trim()) params.route = filters.route.trim();
    if (filters.actorId.trim()) params.actor_id = filters.actorId.trim();
    if (filters.targetId.trim()) params.target_id = filters.targetId.trim();
    if (filters.correlationId.trim()) params.correlation_id = filters.correlationId.trim();

    const parsedStatus = Number(filters.statusCode.trim());
    if (Number.isInteger(parsedStatus) && parsedStatus >= 100 && parsedStatus <= 599) {
      params.status_code = parsedStatus;
    }

    if (filters.ownerMismatchOnly || signalTab === 'owner_mismatch') {
      params.owner_mismatch = true;
    }
    if (signalTab === 'forbidden' && params.status_code === undefined) {
      params.status_code = 403;
    }

    if (debouncedQuery.length > 0) {
      if (isUuidString(debouncedQuery)) {
        if (uuidField === 'actor_id' && !params.actor_id) params.actor_id = debouncedQuery;
        else if (uuidField === 'target_id' && !params.target_id) params.target_id = debouncedQuery;
        else if (uuidField === 'correlation_id' && !params.correlation_id) {
          params.correlation_id = debouncedQuery;
        }
      } else if (debouncedQuery.startsWith('/')) {
        if (!params.route) params.route = debouncedQuery;
      } else if (/^[1-5]\d{2}$/.test(debouncedQuery)) {
        if (params.status_code === undefined) params.status_code = Number(debouncedQuery);
      } else if (
        debouncedQuery.toLowerCase().endsWith('-service') ||
        debouncedQuery.toLowerCase() === 'api-gateway'
      ) {
        if (!params.service) params.service = debouncedQuery;
      } else if (!params.action) {
        params.action = debouncedQuery;
      }
    }

    return params;
  }, [dateWindow.fromIso, dateWindow.toIso, debouncedQuery, filters, page, signalTab, uuidField]);

  useEffect(() => {
    if (!canReadEvents) return;

    // Avoid firing an extra audit-logged request on initial hydration when SSR data already matches defaults.
    if (
      initialSkipRef.current &&
      reloadNonce === 0 &&
      year === initialYearRef.current &&
      page === (initialData?.page ?? 1) &&
      signalTab === 'all' &&
      debouncedQuery === '' &&
      filters.service === initialService.trim() &&
      countActiveAuditEventFilters({ ...filters, service: '' }) === 0
    ) {
      initialSkipRef.current = false;
      return;
    }
    initialSkipRef.current = false;

    const controller = new AbortController();
    let active = true;
    setIsLoading(true);
    setError(null);

    void fetchAuditEventsClient(queryParams, controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load audit events. Please try again.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    canReadEvents,
    debouncedQuery,
    filters,
    initialData?.page,
    initialService,
    page,
    queryParams,
    reloadNonce,
    signalTab,
    year,
  ]);

  const retry = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  const activeFilterCount = countActiveAuditEventFilters(filters);
  const hasLocalFilters =
    signalTab !== 'all' || quickQuery.trim().length > 0 || activeFilterCount > 0;
  const isQuickQueryUuid = isUuidString(quickQuery.trim());

  const totalCount = data.total;
  const pageCount = Math.max(1, data.totalPages);
  const visibleRows = data.items;
  const startItem = totalCount === 0 ? 0 : (data.page - 1) * data.perPage + 1;
  const endItem = totalCount === 0 ? 0 : Math.min(startItem + visibleRows.length - 1, totalCount);

  return {
    year,
    dateWindow,
    signalTab,
    setSignalTab,
    quickQuery,
    setQuickQuery,
    isQuickQueryUuid,
    uuidField,
    setUuidField,
    filters,
    setFilters,
    activeFilterCount,
    clearFilters,
    filterByCorrelationId,
    hasLocalFilters,
    page: data.page,
    setPage,
    pageCount,
    totalCount,
    visibleRows,
    startItem,
    endItem,
    isLoading,
    error,
    retry,
    selected,
    setSelected,
  };
}
