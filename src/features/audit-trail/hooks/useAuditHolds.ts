'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAuditHoldsClient } from '../actions/audit-trail.client';
import type {
  AuditHoldRecord,
  AuditHoldStatus,
  AuditHoldStatusFilter,
} from '../types/audit-trail';

interface UseAuditHoldsOptions {
  initialHolds?: AuditHoldRecord[] | null;
  initialError?: string | null;
  enabled?: boolean;
}

export function useAuditHolds({
  initialHolds,
  initialError = null,
  enabled = true,
}: UseAuditHoldsOptions) {
  const [statusFilter, setStatusFilter] = useState<AuditHoldStatusFilter>('ALL');
  const [holds, setHolds] = useState<AuditHoldRecord[]>(initialHolds ?? []);
  const [knownAllHolds, setKnownAllHolds] = useState<AuditHoldRecord[]>(initialHolds ?? []);
  const [isLoading, setIsLoading] = useState<boolean>(
    enabled && initialHolds === undefined && !initialError,
  );
  const [error, setError] = useState<string | null>(initialError);
  const [selectedHold, setSelectedHold] = useState<AuditHoldRecord | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const initialSkipRef = useRef<boolean>(Boolean(initialHolds !== undefined || initialError));

  useEffect(() => {
    if (!enabled) return;

    if (initialSkipRef.current && reloadNonce === 0 && statusFilter === 'ALL') {
      initialSkipRef.current = false;
      return;
    }
    initialSkipRef.current = false;

    const controller = new AbortController();
    let active = true;
    setIsLoading(true);
    setError(null);

    const apiStatus = statusFilter === 'ALL' ? undefined : statusFilter;
    void fetchAuditHoldsClient(apiStatus, controller.signal)
      .then((list) => {
        if (!active) return;
        setHolds(list);
        if (!apiStatus) {
          setKnownAllHolds(list);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load legal holds. Please try again.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [enabled, reloadNonce, statusFilter]);

  const reload = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  const upsertHold = useCallback((updated: AuditHoldRecord) => {
    const merge = (prev: AuditHoldRecord[]) => {
      const exists = prev.some((item) => item.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((item) => (item.id === updated.id ? updated : item));
    };
    setHolds(merge);
    setKnownAllHolds(merge);
    setSelectedHold((curr) => (curr?.id === updated.id ? updated : curr));
  }, []);

  const statusCounts = useMemo<Record<AuditHoldStatusFilter, number>>(() => {
    const counts: Record<AuditHoldStatusFilter, number> = {
      ALL: knownAllHolds.length,
      REQUESTED: 0,
      ACTIVE: 0,
      RELEASED: 0,
      REJECTED: 0,
    };
    for (const hold of knownAllHolds) {
      const key = hold.status as AuditHoldStatus;
      if (key in counts) counts[key] += 1;
    }
    return counts;
  }, [knownAllHolds]);

  const requestedCount = statusCounts.REQUESTED;

  const visibleHolds = useMemo(() => {
    if (statusFilter === 'ALL') return holds;
    return holds.filter((hold) => hold.status === statusFilter);
  }, [holds, statusFilter]);

  return {
    statusFilter,
    setStatusFilter,
    holds: visibleHolds,
    statusCounts,
    requestedCount,
    isLoading,
    error,
    reload,
    upsertHold,
    selectedHold,
    setSelectedHold,
  };
}
