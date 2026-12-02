'use client';

import { Search } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { EmptyState, emptyStateActionVariants } from '@/components/ui/empty-state';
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
];

function UserOverviewCards({ summary }: { summary: CustomerOverviewSummary }) {
  const cards = [
    {
      label: 'Total active customers',
      value: summary.activeCustomers,
      caption: 'Completed registration',
      icon: '/total-inflows-transactions.svg',
    },
    {
      label: 'Incomplete registrations',
      value: summary.incompleteRegistrations,
      caption: "Started but didn't finish",
      icon: '/total-outflows-transactions.svg',
    },
    {
      label: 'Inactive users',
      value: summary.inactiveCustomers,
      caption: 'Deactivated or dormant',
      icon: '/failed-transaction.svg',
    },
    {
      label: 'Admin users',
      value: summary.adminUsers,
      caption: `${summary.activeAdmins} active`,
      icon: '/pending-transaction.svg',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-body text-[15px] leading-[165%] font-medium text-[#0D0B09]">{card.label}</span>
            <Image src={card.icon} alt="" width={35} height={35} className="size-[35px] shrink-0" />
          </div>
          <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-[#0D0B09] tabular-nums">
            {card.value}
          </span>
          <span className="font-body text-[13px] leading-[150%] font-normal text-[#8C847C]">{card.caption}</span>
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
            <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">{user.email}</p>
          </div>
        </div>
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">{user.phone}</td>
      <td className="whitespace-nowrap px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-[#9E9791]">
        {user.tier ?? '—'}
      </td>
      <td className="px-5 py-3">
        <StatusBadge tone={STATUS_TONE[user.status]}>{STATUS_LABEL[user.status]}</StatusBadge>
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
  isLiveApi?: boolean;
}

function UsersView({
  initialData,
  overview: initialOverview,
  initialError = null,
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
  } = useUsersTable({ initialData, initialOverview, initialError, isLiveApi });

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
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div role="group" aria-label="Customer status" className="flex flex-wrap gap-4">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setStatus(filter.value)}
                  aria-pressed={status === filter.value}
                  className={cn(
                    'h-[30px] shrink-0 rounded-[999px] border px-5 py-1 font-body text-[11px] font-bold leading-[140%]',
                    status === filter.value
                      ? 'border-ink-strong bg-ink-strong text-base-white'
                      : 'border-[#E0DDD9] bg-white text-ink-strong hover:bg-white',
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="flex h-10 w-full min-w-0 sm:w-[20rem] sm:flex-1 items-center gap-[10px] rounded-full border border-neutral-25 bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200">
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
              heading="No customers yet"
              description="Registered customer accounts will appear here."
              className="min-h-[360px] px-6 py-14"
            />
          )
        ) : (
          <>
            <div className="max-h-[420px] overflow-auto scrollbar-thin">
              <table className="w-full min-w-[1120px] table-fixed border-collapse">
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
                  {isLoading ? (
                    Array.from({ length: 6 }).map((_, index) => (
                      <tr key={index} className="border-b border-neutral-25/60">
                        <td colSpan={5} className="px-5 py-3">
                          <Skeleton className="h-9 w-full rounded-md" />
                        </td>
                      </tr>
                    ))
                  ) : (
                    visibleRows.map((user) => <UserRow key={user.id} user={user} />)
                  )}
                </tbody>
              </table>
            </div>
            <div className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1">
              {isTruncated ? <CollectionLimitNotice noun="customers" className="mb-4" /> : null}
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={setPage}
                summary={visibleRows.length > 0 ? `Showing ${startItem}–${endItem} of ${totalCount}` : undefined}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export { UsersView };
