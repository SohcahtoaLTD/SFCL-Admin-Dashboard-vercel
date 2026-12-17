'use client';

import { useRef, useState, type ReactNode } from 'react';
import {
  Profile2User,
  SearchNormal1,
  SecurityUser,
  UserAdd,
  UserRemove,
  UserTick,
} from 'iconsax-reactjs';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import { useAdminUsersTable } from '../hooks/useAdminUsersTable';
import { formatAdminUserType } from '../mappers';
import { ADMIN_STATUS_LABEL, ADMIN_STATUS_TONE } from '../status';
import type { AdminStatusFilter, AdminUsersSummary } from '../types/admin-user';
import { AdminUserDetailSheet } from './AdminUserDetailSheet';
import { CreateAdminModal } from './CreateAdminModal';
import { OverviewCard } from './OverviewCard';

const STATUS_TABS: Array<{ value: AdminStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'inactive', label: 'Inactive' },
];

function AdminOverviewCards({
  summary,
  loading,
  failed,
}: {
  summary: AdminUsersSummary;
  loading: boolean;
  /** The list could not be loaded, so the counts are not known. */
  failed: boolean;
}) {
  const adminLabel = summary.adminCount === 1 ? 'Admin' : 'Admins';
  const superAdminLabel = summary.superAdminCount === 1 ? 'Super Admin' : 'Super Admins';

  const cards: Array<{
    label: string;
    value: number;
    caption: string;
    icon: ReactNode;
    chipClass: string;
  }> = [
    {
      label: 'Admin users',
      value: summary.total,
      caption: 'With access to this dashboard',
      icon: <SecurityUser size={18} variant="Linear" aria-hidden="true" />,
      chipClass: 'border-success-200 bg-success-25 text-success-500',
    },
    {
      label: 'Active',
      value: summary.active,
      caption: 'Can sign in',
      icon: <UserTick size={18} variant="Linear" aria-hidden="true" />,
      chipClass: 'border-warning-200 bg-warning-25 text-warning-500',
    },
    {
      label: 'Inactive',
      value: summary.inactive,
      caption: 'Access turned off',
      icon: <UserRemove size={18} variant="Linear" aria-hidden="true" />,
      chipClass: 'border-teal-200 bg-teal-25 text-teal-700',
    },
    {
      label: 'Staff',
      value: summary.staffCount,
      // Non-breaking space: keeps the line's height without showing false zeros.
      caption:
        loading || failed
          ? '\u00A0'
          : `${summary.adminCount} ${adminLabel} · ${summary.superAdminCount} ${superAdminLabel}`,
      icon: <Profile2User size={18} variant="Linear" aria-hidden="true" />,
      chipClass: 'border-coffee-200 bg-coffee-50 text-coffee-500',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <OverviewCard
          key={card.label}
          {...card}
          value={failed ? null : card.value}
          loading={loading}
        />
      ))}
    </div>
  );
}

interface AdminUsersViewProps {
  /** Only a Super Admin can add, edit, deactivate or delete admins. The API enforces this too. */
  canManageAdmins: boolean;
  currentStaffId: string;
}

export function AdminUsersView({ canManageAdmins, currentStaffId }: AdminUsersViewProps) {
  const {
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
    page,
    setPage,
    pageCount,
    totalCount,
    visibleRows,
    startItem,
    endItem,
    selected,
    setSelected,
  } = useAdminUsersTable();

  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  /** Back to the row that opened the panel, or to search if that row was deleted or filtered out. */
  function returnFocus(event: Event) {
    event.preventDefault();
    const opener = openerRef.current;
    (opener?.isConnected ? opener : searchRef.current)?.focus();
  }

  return (
    <div className="flex flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <AdminOverviewCards summary={summary} loading={loading} failed={Boolean(error)} />

      <div className="overflow-hidden rounded-lg border border-neutral-25 bg-cream">
        {/* Toolbar: status filter pills on the left, search + Add admin user on the right */}
        <div className="flex flex-col gap-3 border-b border-neutral-25 p-5 xl:flex-row xl:items-center xl:justify-between">
          <div
            role="group"
            aria-label="Filter admin users by status"
            className="-m-1 flex min-w-0 items-center gap-2.5 overflow-x-auto p-1"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(tab.value)}
                  className={cn(
                    'h-9.5 shrink-0 cursor-pointer rounded-full border px-5.5 font-body text-[13px] font-bold whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500',
                    isActive
                      ? 'border-neutral-900 bg-neutral-900 text-base-white'
                      : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
            <label className="relative flex h-10 min-w-[200px] flex-1 items-center sm:w-66 sm:flex-initial">
              <span className="sr-only">Search admin users</span>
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
                placeholder="Search"
                className="h-10 w-full rounded-full border border-neutral-25 bg-base-white pr-4 pl-11 font-body text-[15px] font-medium text-ink-strong placeholder:text-neutral-100 focus-visible:outline-2 focus-visible:outline-primary-500"
              />
            </label>

            {canManageAdmins && (
              <Button
                type="button"
                variant="primary"
                onClick={() => setCreateOpen(true)}
                className="h-10 w-full shrink-0 gap-1.5 px-6 font-bold sm:w-auto"
              >
                <UserAdd size={18} variant="Linear" aria-hidden="true" />
                <span>Add admin user</span>
              </Button>
            )}
          </div>
        </div>

        {/* Table / Loading / Error / Empty states */}
        {loading ? (
          <div className="flex flex-col gap-3 p-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="px-5 py-10">
            <ErrorState
              heading={forbidden ? 'Access restricted' : 'Could not load admin users'}
              description={error}
              onRetry={forbidden ? undefined : retry}
            />
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="px-5 py-12">
            <EmptyState
              illustration={<EmptyStateIllustration />}
              heading={hasLocalFilters ? 'No matching admin users' : 'No admin users yet'}
              description={
                hasLocalFilters
                  ? 'Try adjusting your search or status filter.'
                  : 'Admin users with access to this dashboard will appear here.'
              }
              actions={
                hasLocalFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={emptyStateActionVariants()}
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse">
              <thead>
                <tr className="border-b border-neutral-25 text-left">
                  <th
                    scope="col"
                    className="px-5 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Admin
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Role
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Business unit
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Branch
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase"
                  >
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((admin) => (
                  <tr
                    key={admin.staffId}
                    // Also catches the name button's click, so mouse users can press anywhere on the row.
                    onClick={(event) => {
                      openerRef.current = event.currentTarget.querySelector('button');
                      setSelected(admin);
                    }}
                    className="cursor-pointer transition-colors hover:bg-cream-dark/60 has-focus-visible:bg-cream-dark/60 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-primary-500"
                  >
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-3">
                        <AvatarInitials name={admin.fullName} size="default" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            className="block max-w-full cursor-pointer truncate text-left font-body text-sm font-semibold text-ink-strong outline-none"
                          >
                            {admin.fullName}
                          </button>
                          <p className="truncate font-body text-xs font-normal text-neutral-300">
                            {admin.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] font-medium whitespace-nowrap text-neutral-300">
                      {formatAdminUserType(admin.userType)}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] font-medium whitespace-nowrap text-neutral-300">
                      {admin.roleName ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] font-medium whitespace-nowrap text-neutral-300">
                      {admin.businessUnitName ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] font-medium whitespace-nowrap text-neutral-300">
                      {admin.branchName ?? '—'}
                    </td>
                    <td className="px-5 py-2.5">
                      <StatusBadge tone={ADMIN_STATUS_TONE[admin.displayStatus]}>
                        {ADMIN_STATUS_LABEL[admin.displayStatus]}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && totalCount > 0 && (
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

      <AdminUserDetailSheet
        admin={selected}
        onClose={() => setSelected(null)}
        canManage={canManageAdmins}
        isSelf={Boolean(currentStaffId) && selected?.staffId === currentStaffId}
        onUpdated={updateAdmin}
        onDeleted={removeAdmin}
        onOutcomeUnknown={refresh}
        onCloseAutoFocus={returnFocus}
      />
      <CreateAdminModal open={createOpen} onOpenChange={setCreateOpen} onCreated={prependAdmin} />
    </div>
  );
}
