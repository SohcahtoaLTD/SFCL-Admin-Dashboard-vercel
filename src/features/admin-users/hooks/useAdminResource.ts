'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminUsersApiError } from '../actions/admin-users.client';

type Loader<T> = (signal: AbortSignal) => Promise<T>;

interface ResourceState<T> {
  /** The loader this result came from, so a result is never shown for another record. */
  loader: Loader<T> | null;
  /** The load this result came from. Behind the current one while a refresh is running. */
  version: number;
  data: T | null;
  error: string | null;
  forbidden: boolean;
}

const EMPTY_STATE = { loader: null, version: 0, data: null, error: null, forbidden: false };

/**
 * Loads one read-only API resource. Pass a stable loader (module-level or memoised), or `null`
 * to load nothing.
 */
export function useAdminResource<T>(loader: Loader<T> | null) {
  const [state, setState] = useState<ResourceState<T>>(EMPTY_STATE);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!loader) return;
    const controller = new AbortController();
    loader(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ ...EMPTY_STATE, loader, version: reloadCount, data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const known = error instanceof AdminUsersApiError ? error : null;
        const forbidden = known?.status === 403;
        setState((previous) => ({
          loader,
          version: reloadCount,
          // A failed refresh keeps the last good copy, with the error beside it.
          data: previous.loader === loader && !forbidden ? previous.data : null,
          error: known?.message ?? 'Something went wrong. Please try again.',
          forbidden,
        }));
      });
    return () => controller.abort();
  }, [loader, reloadCount]);

  const retry = useCallback(() => {
    setState(EMPTY_STATE);
    setReloadCount((count) => count + 1);
  }, []);

  /** Reloads in the background, keeping the current data on screen. */
  const refresh = useCallback(() => setReloadCount((count) => count + 1), []);

  const settled = loader !== null && state.loader === loader;
  return {
    data: settled ? state.data : null,
    error: settled ? state.error : null,
    forbidden: settled && state.forbidden,
    loading: loader !== null && !settled,
    /** The data on screen may be out of date. Don't start an edit from it. */
    refreshing: settled && state.version !== reloadCount,
    retry,
    refresh,
  };
}
