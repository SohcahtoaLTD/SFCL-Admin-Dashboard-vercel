'use client';

import { Search } from 'lucide-react';
import { Lock1 } from 'iconsax-reactjs';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { CollectionLimitNotice } from '@/components/ui/collection-limit-notice';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { DEFAULT_USER_FILTERS, useUsersTable, type StatusFilter } from '../hooks/useUsersTable';
import type {
  AdminUser,
  CustomerOverviewSummary,
  PaginatedCustomers,
  UserStatus,
} from '../types/user';
import { formatJoinedDate } from '../utils';
import { UsersFilterPanel } from './UsersFilterPanel';
import { exportUsersToCsv } from '../export';

const STATUS_TONE: Record<UserStatus, StatusTone> = {
  active: 'success',
  suspended: 'error',
  pending: 'warning',
};

const STATUS_LABEL: Record<UserStatus, string> = {
  active: 'Active',
  suspended: 'Inactive',
  pending: 'Incomplete',
};

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Incomplete' },
  { value: 'suspended', label: 'Inactive' },
  { value: 'frozen', label: 'Frozen' },
];

function UserOverviewCards({ summary }: { summary: CustomerOverviewSummary }) {
  const totalCustomers =
    summary.totalCustomers ??
    summary.activeCustomers + summary.incompleteRegistrations + summary.inactiveCustomers;
  const frozenAccounts = summary.frozenAccounts ?? 0;
  const activeFrozenAccounts = summary.activeFrozenAccounts ?? 0;

  const cards: {
    label: string;
    value: number;
    caption: string;
    icon?: string;
    customIcon?: 'frozen';
  }[] = [
    {
      label: 'Total customers',
      value: totalCustomers,
      caption: 'All registered customers',
      icon: '/total-inflows-transactions.svg',
    },
    {
      label: 'Active users',
      // Frozen accounts can't be used, so they count under Frozen, as in the Active tab.
      value: Math.max(0, summary.activeCustomers - activeFrozenAccounts),
      caption: 'Completed registration',
      icon: '/pending-transaction.svg',
    },
    {
      label: 'Inactive users',
      value: summary.inactiveCustomers,
      caption: 'Deactivated or dormant',
      icon: '/failed-transaction.svg',
    },
    {
      label: 'Incomplete registrations',
      value: summary.incompleteRegistrations,
      caption: "Started but didn't finish",
      icon: '/total-outflows-transactions.svg',
    },
    {
      label: 'Frozen accounts',
      value: frozenAccounts,
      caption: `${activeFrozenAccounts} active`,
      customIcon: 'frozen',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex min-h-[150px] min-w-0 flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-body text-sm leading-snug font-medium text-ink-strong">
              {card.label}
            </span>
            {card.customIcon === 'frozen' ? (
              <span
                aria-hidden="true"
                className="grid size-[35px] shrink-0 place-items-center rounded-full border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
              >
                <Lock1 size={18} variant="Linear" color="currentColor" />
              </span>
            ) : card.icon ? (
              <Image
                src={card.icon}
                alt=""
                width={35}
                height={35}
                className="size-[35px] shrink-0"
              />
            ) : null}
          </div>
          <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-ink-strong tabular-nums">
            {card.value}
          </span>
          <span className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">
            {card.caption}
          </span>
        </div>
      ))}
    </div>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const router = useRouter();
  const navigateToProfile = () => router.push(`/customers/${user.id}`);

  return (
    <tr
      tabIndex={0}
      onClick={navigateToProfile}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          navigateToProfile();
        }
      }}
      className="cursor-pointer outline-none hover:bg-neutral-25/60 focus-visible:bg-neutral-25/60"
    >
      <td className="min-w-0 px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <AvatarInitials name={user.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
              {user.name}
            </p>
            <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
              {user.email}
            </p>
          </div>
        </div>
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {user.phone}
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-[#9E9791]">
        {user.tier ?? '—'}
      </td>
      <td className="px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={STATUS_TONE[user.status]}>{STATUS_LABEL[user.status]}</StatusBadge>
          {user.isFrozen && <StatusBadge tone="error">Frozen</StatusBadge>}
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-3 text-left font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {formatJoinedDate(user.joinedDate)}
      </td>
    </tr>
  );
}

interface UsersViewProps {
  initialData?: PaginatedCustomers;
  overview?: CustomerOverviewSummary;
  initialError?: string | null;
  initialStatus?: StatusFilter;
  isLiveApi?: boolean;
}

function UsersView({
  initialData,
  overview: initialOverview,
  initialError = null,
  initialStatus = 'all',
  isLiveApi = false,
}: UsersViewProps) {
  const {
    status,
    setStatus,
    search,
    setSearch,
    filters,
    setFilters,
    page,
    setPage,
    pageCount,
    totalCount,
    rows: filteredRows,
    visibleRows,
    overview,
    startItem,
    endItem,
    isLoading,
    error,
    isTruncated,
    retry,
  } = useUsersTable({ initialData, initialOverview, initialError, initialStatus, isLiveApi });

  const hasActiveFilters =
    search.trim() !== '' ||
    status !== 'all' ||
    filters.tier !== 'all' ||
    filters.dateRange !== 'all' ||
    filters.minWallet !== '' ||
    filters.maxWallet !== '';
  const isUnfilteredEmpty = !isLoading && !error && visibleRows.length === 0 && !hasActiveFilters;

  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <UserOverviewCards summary={overview} />

      <div className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream">
        {!isUnfilteredEmpty && (
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
            <div role="group" aria-label="Customer status" className="flex flex-wrap gap-2.5">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => {
                    setStatus(filter.value);
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      if (filter.value === 'all') {
                        url.searchParams.delete('status');
                      } else {
                        url.searchParams.set('status', filter.value);
                      }
                      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
                    }
                  }}
                  aria-pressed={status === filter.value}
                  className={cn(
                    'h-[30px] shrink-0 rounded-full border px-4 py-1 font-body text-[11px] font-bold leading-[140%]',
                    status === filter.value
                      ? 'border-ink-strong bg-ink-strong text-base-white'
                      : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:flex-nowrap">
              <label className="flex h-10 w-full min-w-0 items-center gap-[10px] rounded-full border border-neutral-25 bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-56 xl:w-60">
                <span className="sr-only">Search customers</span>
                <Search size={18} className="text-neutral-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                  className="min-w-0 flex-1 bg-transparent font-body text-sm outline-none placeholder:text-neutral-300"
                />
              </label>
              <UsersFilterPanel filters={filters} onApply={setFilters} />
              <button
                type="button"
                onClick={() => exportUsersToCsv(filteredRows)}
                disabled={filteredRows.length === 0}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-50 bg-white px-4 font-body text-sm font-bold text-ink-strong hover:bg-cream-dark disabled:pointer-events-none disabled:opacity-50"
              >
                <Image src="/export-csv.svg" alt="" width={16} height={16} />
                Export CSV
              </button>
            </div>
          </div>
        )}

        {error && !isLoading ? (
          <ErrorState
            heading="We couldn't load customers"
            description={error}
            onRetry={retry}
            isRetrying={isLoading}
            className="min-h-[360px] px-6 py-14"
          />
        ) : !isLoading && visibleRows.length === 0 ? (
          hasActiveFilters ? (
            <EmptyState
              illustration={<EmptyStateIllustration variant="search" />}
              heading="No matching customers"
              description="Try adjusting your search or clearing your active filters."
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                    setFilters(DEFAULT_USER_FILTERS);
                  }}
                  className={emptyStateActionVariants({ size: 'sm' })}
                >
                  Reset filters
                </button>
              }
              className="min-h-[360px] px-6 py-14"
            />
          ) : (
            <EmptyState
              illustration={<EmptyStateIllustration variant="transactions" />}
              heading="No customers yet"
              description="Registered customer accounts will appear here."
              className="min-h-[360px] px-6 py-14"
            />
          )
        ) : (
          <>
            <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin">
              <table className="w-full min-w-[880px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-[36%]" />
                  <col className="w-[20%]" />
                  <col className="w-[12%]" />
                  <col className="w-[16%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-cream">
                  <tr className="border-b border-neutral-25 text-left">
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Customer
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Phone
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Tier
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Status
                    </th>
                    <th className="whitespace-nowrap px-5 py-3 text-left font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Registered
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading
                    ? Array.from({ length: 6 }).map((_, index) => (
                        <tr key={index} className="border-b border-neutral-25/60">
                          <td colSpan={5} className="px-5 py-3">
                            <Skeleton className="h-9 w-full rounded-md" />
                          </td>
                        </tr>
                      ))
                    : visibleRows.map((user) => <UserRow key={user.id} user={user} />)}
                </tbody>
              </table>
            </div>
            <div className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1">
              {isTruncated ? <CollectionLimitNotice noun="customers" className="mb-4" /> : null}
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={setPage}
                summary={
                  visibleRows.length > 0
                    ? `Showing ${startItem}–${endItem} of ${totalCount}`
                    : undefined
                }
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export { UsersView };
