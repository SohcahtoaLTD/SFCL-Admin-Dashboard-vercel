'use client';

import { useCallback, useMemo, useState } from 'react';
import { fetchAdminUsersClient } from '../actions/admin-users.client';
import { fetchPermissionsClient, fetchRolesClient } from '../actions/roles.client';
import { buildPermissionRows, buildRoleRows, countAdminsWithRole } from '../role-mappers';
import type { PermissionRow, RoleRow } from '../types/role';
import { useAdminResource } from './useAdminResource';

const PAGE_SIZE = 10;

export type RolesTab = 'roles' | 'permissions';

function matches(query: string, ...fields: string[]): boolean {
  return fields.some((field) => field.toLowerCase().includes(query));
}

/**
 * Data and table state for the Roles and permissions page. Roles, permissions and admins load
 * separately, so one failing leaves the rest usable.
 */
export function useRolesAndPermissions() {
  const roles = useAdminResource(fetchRolesClient);
  const permissions = useAdminResource(fetchPermissionsClient);
  const admins = useAdminResource(fetchAdminUsersClient);

  const [tab, setTabState] = useState<RolesTab>('roles');
  const [search, setSearchState] = useState('');
  const [page, setPage] = useState(1);
  const [openRole, setOpenRole] = useState<RoleRow | null>(null);
  const [openPermission, setOpenPermission] = useState<PermissionRow | null>(null);

  const roleRows = useMemo(
    () => (roles.data ? buildRoleRows(roles.data, admins.data) : null),
    [roles.data, admins.data],
  );
  const permissionRows = useMemo(
    () => (permissions.data ? buildPermissionRows(permissions.data, roleRows) : null),
    [permissions.data, roleRows],
  );

  // The API's own role search also matches part of the name. Every role is already loaded for
  // the counts and the permissions tab, so filter here rather than ask again.
  const query = search.trim().toLowerCase();
  const matchingRoles = useMemo(
    () => (roleRows ?? []).filter((role) => matches(query, role.name)),
    [roleRows, query],
  );
  const matchingPermissions = useMemo(
    () => (permissionRows ?? []).filter((item) => matches(query, item.label, item.code)),
    [permissionRows, query],
  );

  const totalCount = tab === 'roles' ? matchingRoles.length : matchingPermissions.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const endIndex = startIndex + PAGE_SIZE;

  const setTab = useCallback((next: RolesTab) => {
    setTabState(next);
    setSearchState('');
    setPage(1);
  }, []);

  const setSearch = useCallback((next: string) => {
    setSearchState(next);
    setPage(1);
  }, []);

  return {
    roles,
    permissions,
    admins,
    roleRows,
    permissionRows,
    adminsWithRole: admins.data ? countAdminsWithRole(admins.data) : null,
    tab,
    setTab,
    search,
    setSearch,
    page: safePage,
    setPage,
    pageCount,
    totalCount,
    startItem: startIndex + 1,
    endItem: Math.min(endIndex, totalCount),
    visibleRoles: matchingRoles.slice(startIndex, endIndex),
    visiblePermissions: matchingPermissions.slice(startIndex, endIndex),
    // Follow the reloaded record, but keep the panel open if a reload fails.
    selectedRole: openRole && (roleRows?.find((role) => role.id === openRole.id) ?? openRole),
    setSelectedRole: setOpenRole,
    selectedPermission:
      openPermission &&
      (permissionRows?.find((item) => item.id === openPermission.id) ?? openPermission),
    setSelectedPermission: setOpenPermission,
  };
}
