'use client';

import { useRef, useState } from 'react';
import { Add, Key, Profile2User, SearchNormal1, Task } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { CategoryTabs } from '@/components/ui/category-tabs';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { useRolesAndPermissions, type RolesTab } from '../hooks/useRolesAndPermissions';
import type { AdminUser } from '../types/admin-user';
import type { PermissionRow, RoleRow } from '../types/role';
import { AvatarStack } from './AvatarStack';
import { DirectoryTable } from './DirectoryTable';
import { OverviewCard } from './OverviewCard';
import { PermissionDetailSheet } from './PermissionDetailSheet';
import { RoleDetailSheet } from './RoleDetailSheet';
import { RoleFormModal } from './RoleFormModal';

function formatPermissionCount(role: RoleRow): string {
  if (role.isSuperAdmin) return 'All, by admin type';
  const count = role.permissions.length;
  return `${count} ${count === 1 ? 'permission' : 'permissions'}`;
}

function formatRoleNames(names: string[] | null): string {
  if (!names) return '—';
  return names.length > 0 ? names.join(', ') : 'None';
}

function Holders({ holders, loading }: { holders: AdminUser[] | null; loading: boolean }) {
  if (!holders) return loading ? <Skeleton className="h-7 w-16 rounded-full" /> : '—';
  if (holders.length === 0) return 'None';
  const names = holders.map((admin) => admin.fullName).join(', ');
  return (
    <span title={names} className="inline-flex align-middle">
      <span className="sr-only">{names}</span>
      <AvatarStack admins={holders} />
    </span>
  );
}

interface RolesViewProps {
  /** Only a Super Admin can change roles and permissions. The API enforces this too. */
  canManageRoles: boolean;
}

export function RolesView({ canManageRoles }: RolesViewProps) {
  const {
    roles,
    permissions,
    admins,
    roleRows,
    permissionRows,
    adminsWithRole,
    tab,
    setTab,
    search,
    setSearch,
    page,
    setPage,
    pageCount,
    totalCount,
    startItem,
    endItem,
    visibleRoles,
    visiblePermissions,
    selectedRole,
    setSelectedRole,
    selectedPermission,
    setSelectedPermission,
  } = useRolesAndPermissions();

  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  /** Back to the row that opened the panel, or to search if that row is gone. */
  function returnFocus(event: Event) {
    event.preventDefault();
    const opener = openerRef.current;
    (opener?.isConnected ? opener : searchRef.current)?.focus();
  }

  const customCount = roleRows?.filter((role) => !role.isBuiltIn).length;
  const areaCount = permissionRows && new Set(permissionRows.map((item) => item.area)).size;
  const holdersLoading = roles.loading || admins.loading;
  const searching = search.trim().length > 0;
  const clearSearch = () => {
    setSearch('');
    searchRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <OverviewCard
          label="Roles"
          value={roleRows?.length ?? null}
          caption={`${customCount ?? 0} custom`}
          icon={<Key size={18} variant="Linear" />}
          chipClass="border-coffee-200 bg-coffee-50 text-coffee-500"
          loading={roles.loading}
        />
        <OverviewCard
          label="Permissions"
          value={permissionRows?.length ?? null}
          caption={`Across ${areaCount ?? 0} ${areaCount === 1 ? 'area' : 'areas'}`}
          icon={<Task size={18} variant="Linear" />}
          chipClass="border-warning-200 bg-warning-25 text-warning-500"
          loading={permissions.loading}
        />
        <OverviewCard
          label="Admins with a role"
          value={adminsWithRole}
          caption="Each admin holds one role"
          icon={<Profile2User size={18} variant="Linear" />}
          chipClass="border-teal-200 bg-teal-25 text-teal-700"
          loading={admins.loading}
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-neutral-25 bg-cream">
        <CategoryTabs
          label="Roles and permissions"
          value={tab}
          onChange={(next) => setTab(next as RolesTab)}
          tabs={[
            { value: 'roles', label: 'Roles', count: roleRows?.length },
            { value: 'permissions', label: 'Permissions', count: permissionRows?.length },
          ]}
        />

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-b border-neutral-25 p-5 sm:flex-nowrap">
          <label className="relative flex h-10 min-w-[200px] flex-1 items-center sm:w-66 sm:flex-initial">
            <span className="sr-only">Search {tab} by name</span>
            <SearchNormal1
              size={18}
              variant="Linear"
              aria-hidden="true"
              className="pointer-events-none absolute left-4 text-neutral-500"
            />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name"
              className="h-10 w-full rounded-full border border-neutral-25 bg-base-white pr-4 pl-11 font-body text-[15px] font-medium text-ink-strong placeholder:text-neutral-100 focus-visible:outline-2 focus-visible:outline-primary-500"
            />
          </label>
          {canManageRoles && tab === 'roles' && (
            <Button
              type="button"
              variant="primary"
              onClick={() => setCreateOpen(true)}
              className="h-10 w-full shrink-0 gap-1.5 px-6 font-bold sm:w-auto"
            >
              <Add size={18} variant="Linear" aria-hidden="true" />
              <span>Create role</span>
            </Button>
          )}
        </div>

        {tab === 'roles' ? (
          <DirectoryTable<RoleRow>
            noun="roles"
            rows={visibleRoles}
            status={roles}
            titleHeading="Role"
            titleWidth="w-1/2"
            getTitle={(role) => ({ title: role.name, subtitle: role.description })}
            columns={[
              { heading: 'Permissions', width: 'w-1/4', cell: formatPermissionCount },
              {
                heading: 'Who has it',
                width: 'w-1/4',
                cell: (role) => <Holders holders={role.holders} loading={holdersLoading} />,
              },
            ]}
            onOpen={(role, opener) => {
              openerRef.current = opener;
              setSelectedRole(role);
            }}
            searching={searching}
            onClearSearch={clearSearch}
          />
        ) : (
          <DirectoryTable<PermissionRow>
            noun="permissions"
            rows={visiblePermissions}
            status={permissions}
            titleHeading="Permission"
            titleWidth="w-[42%]"
            getTitle={(permission) => ({
              title: permission.label,
              subtitle: permission.description ? permission.code : null,
            })}
            columns={[
              { heading: 'Area', width: 'w-[17%]', cell: (permission) => permission.area },
              {
                heading: 'Roles that have it',
                width: 'w-[23%]',
                cell: ({ roleNames }) =>
                  roles.loading ? (
                    <Skeleton className="h-4 w-28" />
                  ) : (
                    <span title={roleNames?.join(', ') || undefined}>
                      {formatRoleNames(roleNames)}
                    </span>
                  ),
              },
              {
                heading: 'Who has it',
                width: 'w-[18%]',
                cell: (permission) => (
                  <Holders holders={permission.holders} loading={holdersLoading} />
                ),
              },
            ]}
            onOpen={(permission, opener) => {
              openerRef.current = opener;
              setSelectedPermission(permission);
            }}
            searching={searching}
            onClearSearch={clearSearch}
          />
        )}

        {totalCount > 0 && (
          <div className="border-t border-neutral-25 px-5 py-4">
            <Pagination
              size="compact"
              page={page}
              pageCount={pageCount}
              onPageChange={setPage}
              summary={`Showing ${startItem}–${endItem} of ${totalCount}`}
            />
          </div>
        )}
      </div>

      <RoleDetailSheet
        role={selectedRole}
        onClose={() => setSelectedRole(null)}
        canManage={canManageRoles}
        holdersLoading={admins.loading}
        permissions={permissions}
        onChanged={roles.refresh}
        onDeleted={() => {
          // The deleted row stays on screen until the list reloads, so don't focus it.
          openerRef.current = null;
          setSelectedRole(null);
          roles.refresh();
        }}
        onCloseAutoFocus={returnFocus}
      />
      <PermissionDetailSheet
        permission={selectedPermission}
        onClose={() => setSelectedPermission(null)}
        canManage={canManageRoles}
        onChanged={() => {
          permissions.refresh();
          roles.refresh();
        }}
        onCloseAutoFocus={returnFocus}
      />
      <RoleFormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        role={null}
        permissions={permissions}
        onChanged={roles.refresh}
      />
    </div>
  );
}
