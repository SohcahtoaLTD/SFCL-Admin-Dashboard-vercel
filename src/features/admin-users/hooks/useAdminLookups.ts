'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  fetchAdminRolesClient,
  fetchBusinessUnitsClient,
  fetchOfficeBranchesClient,
} from '../actions/admin-users.client';
import type {
  AdminBusinessUnitOption,
  AdminOfficeBranchOption,
  AdminRoleOption,
} from '../types/admin-user';

interface LookupsState {
  loaded: boolean;
  error: string | null;
  roles: AdminRoleOption[];
  businessUnits: AdminBusinessUnitOption[];
  officeBranches: AdminOfficeBranchOption[];
}

const INITIAL_LOOKUPS: LookupsState = {
  loaded: false,
  error: null,
  roles: [],
  businessUnits: [],
  officeBranches: [],
};

/** Roles, business units and branches for the admin forms. Loads each time `enabled` turns on. */
export function useAdminLookups(enabled: boolean) {
  const [lookups, setLookups] = useState<LookupsState>(INITIAL_LOOKUPS);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();

    void Promise.all([
      fetchAdminRolesClient(controller.signal),
      fetchBusinessUnitsClient(controller.signal),
      fetchOfficeBranchesClient(controller.signal),
    ])
      .then(([roles, businessUnits, officeBranches]) => {
        if (controller.signal.aborted) return;
        setLookups({ loaded: true, error: null, roles, businessUnits, officeBranches });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLookups({
          ...INITIAL_LOOKUPS,
          loaded: true,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to load roles, business units, or branches.',
        });
      });

    return () => controller.abort();
  }, [enabled, reloadCount]);

  const retry = useCallback(() => {
    setLookups(INITIAL_LOOKUPS);
    setReloadCount((count) => count + 1);
  }, []);

  return { ...lookups, retry };
}
