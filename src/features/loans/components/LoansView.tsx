'use client';

import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { SearchNormal1 } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Button } from '@/components/ui/button';
import { CategoryTabs, type CategoryTab } from '@/components/ui/category-tabs';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { CollectionLimitNotice } from '@/components/ui/collection-limit-notice';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { SummaryCard } from '@/components/ui/summary-card';
import { fetchLoanByIdClient } from '../actions/loans.client';
import { exportLoansToCsv } from '../export';
import { useStatementRequests } from '../hooks/useStatementRequests';
import {
  DEFAULT_LOAN_ADVANCED_FILTERS,
  useLoansTable,
  type LoanCategoryFilter,
  type LoanStatusFilter,
} from '../hooks/useLoansTable';
import { normalizeLoanStatus } from '../mappers';
import type {
  ApiLoanCategory,
  Loan,
  LoanStatementRequest,
  LoanStatus,
  LoanSummary,
  PaginatedLoans,
  StatementRequestStatus,
} from '../types/loan';
import { LoanDetailSheet } from './LoanDetailSheet';
import { LoansFilterPanel } from './LoansFilterPanel';

const CATEGORY_ORDER: readonly ApiLoanCategory[] = [
  'BUSINESS',
  'PERSONAL',
  'LEASE',
  'PUBLIC_SECTOR',
];

const TAB_CATEGORY_ORDER: readonly ApiLoanCategory[] = [
  'BUSINESS',
  'PERSONAL',
  'LEASE',
  'PUBLIC_SECTOR',
];

const CATEGORY_DISPLAY_LABEL: Record<ApiLoanCategory, string> = {
  BUSINESS: 'SMEs/Businesses',
  PERSONAL: 'Personal',
  LEASE: 'Lease',
  PUBLIC_SECTOR: 'Public sector loans',
};

export const CATEGORY_ICON: Record<ApiLoanCategory, string> = {
  BUSINESS: '/SMEs:Businesses.svg',
  PERSONAL: '/Personal.svg',
  PUBLIC_SECTOR: '/Public sector loans.svg',
  LEASE: '/Lease.svg',
};

const STATUS_OPTIONS: readonly { label: string; value: LoanStatusFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'In review', value: 'UNDER_REVIEW' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Active', value: 'DISBURSED' },
  { label: 'Declined', value: 'REJECTED' },
  { label: 'Withdrawn', value: 'WITHDRAWN' },
  { label: 'Matured', value: 'CLOSED' },
];

export const LOAN_STATUS_TONE: Record<LoanStatus, StatusTone> = {
  initialized: 'neutral',
  pending: 'warning',
  'under-review': 'warning',
  'in-review': 'warning',
  approved: 'info',
  disbursed: 'success',
  active: 'success',
  rejected: 'error',
  declined: 'error',
  defaulted: 'error',
  closed: 'info',
  withdrawn: 'neutral',
  repay: 'info',
};

export const LOAN_STATUS_LABEL: Record<LoanStatus, string> = {
  initialized: 'Initialized',
  pending: 'Pending',
  'under-review': 'In review',
  'in-review': 'In review',
  approved: 'Approved',
  disbursed: 'Active',
  active: 'Active',
  rejected: 'Declined',
  declined: 'Declined',
  defaulted: 'Defaulted',
  closed: 'Matured',
  withdrawn: 'Withdrawn',
  repay: 'Matured',
};

const STATEMENT_STATUS_OPTIONS: readonly { label: string; value: StatementRequestStatus }[] = [
  { label: 'Requested', value: 'REQUESTED' },
  { label: 'Fulfilled', value: 'FULFILLED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const STATEMENT_STATUS_TONE: Record<StatementRequestStatus, StatusTone> = {
  REQUESTED: 'warning',
  FULFILLED: 'success',
  CANCELLED: 'neutral',
};

const STATEMENT_STATUS_LABEL: Record<StatementRequestStatus, string> = {
  REQUESTED: 'Requested',
  FULFILLED: 'Fulfilled',
  CANCELLED: 'Cancelled',
};

const TABLE_HEAD_CELL_CLASS =
  'px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-neutral-300';

function formatCurrency(value: number) {
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function LoanRow({ loan, onSelect }: { loan: Loan; onSelect: (loan: Loan) => void }) {
  return (
    <tr
      tabIndex={0}
      onClick={() => onSelect(loan)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(loan);
        }
      }}
      className="cursor-pointer outline-none hover:bg-neutral-25/60 focus-visible:bg-neutral-25/60"
    >
      <td className="min-w-0 px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <AvatarInitials name={loan.customerName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-ink-strong">
              {loan.customerName}
            </p>
            <p className="truncate font-body text-[11px] leading-[140%] font-normal text-neutral-300">
              {loan.customerEmail}
            </p>
          </div>
        </div>
      </td>
      <td className="truncate px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-neutral-300">
        {loan.reference}
      </td>
      <td className="truncate px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-neutral-300">
        {loan.productName ?? loan.product}
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-numeric text-[13px] leading-[140%] font-bold text-ink-strong tabular-nums">
        {formatCurrency(loan.amount)}
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-neutral-300">
        {loan.tenor}
      </td>
      <td className="px-5 py-3">
        <StatusBadge tone={LOAN_STATUS_TONE[loan.status]}>{LOAN_STATUS_LABEL[loan.status]}</StatusBadge>
      </td>
      <td className="whitespace-nowrap px-5 py-3 text-right font-body text-[11px] leading-[140%] font-normal text-neutral-300">
        {loan.requested}
      </td>
    </tr>
  );
}

function LoanTableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, index) => (
        <tr key={index} className="border-b border-neutral-25 last:border-b-0">
          <td className="px-5 py-3">
            <div className="flex items-center gap-3">
              <div className="size-9 shrink-0 animate-pulse rounded-full bg-neutral-25" />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded bg-neutral-25" />
                <div className="h-2.5 w-40 animate-pulse rounded bg-neutral-25" />
              </div>
            </div>
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-24 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-28 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-3.5 w-24 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-16 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-5 w-16 animate-pulse rounded-full bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="ml-auto h-3 w-20 animate-pulse rounded bg-neutral-25" />
          </td>
        </tr>
      ))}
    </>
  );
}

function StatementRequestRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, index) => (
        <tr key={index} className="border-b border-neutral-25 last:border-b-0">
          <td className="px-5 py-3">
            <div className="flex items-center gap-3">
              <div className="size-9 shrink-0 animate-pulse rounded-full bg-neutral-25" />
              <div className="h-3.5 w-32 animate-pulse rounded bg-neutral-25" />
            </div>
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-20 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-36 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-5 w-20 animate-pulse rounded-full bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="h-3 w-20 animate-pulse rounded bg-neutral-25" />
          </td>
          <td className="px-5 py-3">
            <div className="ml-auto h-8 w-28 animate-pulse rounded-full bg-neutral-25" />
          </td>
        </tr>
      ))}
    </>
  );
}

export interface LoansViewProps {
  initialData: PaginatedLoans;
  initialSummary: LoanSummary;
  hasInitialSummary?: boolean;
  initialError?: string | null;
  mockLoans?: Loan[];
  isLiveApi?: boolean;
  initialViewMode?: 'applications' | 'statement-requests';
  initialStatus?: LoanStatusFilter;
}

function LoansView({
  initialData,
  initialSummary,
  hasInitialSummary,
  initialError = null,
  mockLoans,
  isLiveApi = false,
  initialViewMode = 'applications',
  initialStatus = 'all',
}: LoansViewProps) {
  const {
    category,
    setCategory,
    status,
    setStatus,
    advancedFilters,
    setAdvancedFilters,
    search,
    setSearch,
    page,
    setPage,
    perPage,
    pageCount,
    visibleRows,
    totalCount,
    summary,
    isLoading,
    isUpdatingStatus,
    error,
    isTruncated,
    retry,
    selected,
    setSelected,
    updateLoanStatus,
  } = useLoansTable({
    initialData,
    initialSummary,
    hasInitialSummary,
    initialError,
    mockLoans: isLiveApi ? undefined : mockLoans,
    isLiveApi,
    initialStatus,
  });

  const [viewMode, setViewMode] = useState<'applications' | 'statement-requests'>(initialViewMode);
  const [activeStatementRequest, setActiveStatementRequest] = useState<LoanStatementRequest | null>(null);
  const [openingRequestId, setOpeningRequestId] = useState<string | null>(null);

  const statementQueue = useStatementRequests({ isLiveApi });

  const summaryByCategory = new Map(summary.categories.map((item) => [item.category, item]));

  const tabs: CategoryTab[] = [
    { value: 'all', label: 'All', count: summary.totalApplications },
    ...TAB_CATEGORY_ORDER.map((cat) => {
      const item = summaryByCategory.get(cat);
      return {
        value: cat,
        label: CATEGORY_DISPLAY_LABEL[cat],
        count: item?.totalApplications ?? 0,
      };
    }),
  ];

  const categoryCards = CATEGORY_ORDER.map((cat) => {
    const item = summaryByCategory.get(cat);
    const productCount = item?.productCount ?? 0;
    const inReviewCount = item?.inReviewCount ?? 0;

    return {
      category: cat,
      label: CATEGORY_DISPLAY_LABEL[cat],
      value: String(item?.totalApplications ?? 0),
      caption: `${productCount} ${productCount === 1 ? 'product' : 'products'} • ${inReviewCount} in review`,
      iconSrc: CATEGORY_ICON[cat],
    };
  });

  const filteredStatementRows = statementQueue.rows;

  const startItem = totalCount === 0 ? 0 : (page - 1) * perPage + 1;
  const endItem = Math.min((page - 1) * perPage + visibleRows.length, totalCount);

  const queueStartItem =
    statementQueue.totalCount === 0
      ? 0
      : (statementQueue.page - 1) * statementQueue.perPage + 1;
  const queueEndItem = Math.min(
    (statementQueue.page - 1) * statementQueue.perPage + statementQueue.rows.length,
    statementQueue.totalCount,
  );

  function handleTabChange(nextValue: string) {
    setViewMode('applications');
    setCategory(nextValue as LoanCategoryFilter);
  }

  async function openLoanFromStatementRequest(request: LoanStatementRequest) {
    setActiveStatementRequest(request);
    const existing = visibleRows.find((item) => item.id === request.loanApplicationId);
    if (existing) {
      setSelected(existing);
      return;
    }

    setOpeningRequestId(request.id);
    try {
      const loan = await fetchLoanByIdClient(request.loanApplicationId);
      setSelected(loan);
    } catch (err: unknown) {
      setActiveStatementRequest(null);
      toast.error(err instanceof Error ? err.message : 'Unable to load loan details.');
    } finally {
      setOpeningRequestId(null);
    }
  }

  const hasActiveFilters =
    search.trim() !== '' ||
    category !== 'all' ||
    status !== 'all' ||
    advancedFilters.dateRange !== 'all' ||
    advancedFilters.minAmount.trim() !== '' ||
    advancedFilters.maxAmount.trim() !== '';
  const isUnfilteredEmpty = !isLoading && !error && visibleRows.length === 0 && !hasActiveFilters;
  // No category tab is selected while statement requests are shown: that list is not
  // filtered by category, so highlighting one would mislead.
  const activeTabValue = viewMode === 'statement-requests' ? '' : category;
  const hasStatementSearch = statementQueue.search.trim() !== '';
  // Pending requests waiting on staff, the count the old "Statement requests" tab showed.
  const pendingStatementCount =
    statementQueue.status === 'REQUESTED' ? statementQueue.totalCount : statementQueue.pendingTotal;
  // Keep the toolbar (and so the Loan statements pill) reachable when there are statement
  // requests to handle, even if there are no loan applications yet.
  const showToolbar =
    viewMode === 'statement-requests' || !isUnfilteredEmpty || pendingStatementCount > 0;

  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {categoryCards.map((card) => (
          <SummaryCard
            key={card.category}
            label={card.label}
            value={card.value}
            caption={card.caption}
            iconSrc={card.iconSrc}
          />
        ))}
      </div>

      <div className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream">
        <CategoryTabs
          label="Loan category"
          tabs={tabs}
          value={activeTabValue}
          onChange={handleTabChange}
        />

        {showToolbar && (
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
            <div role="group" aria-label="Loan status" className="flex flex-wrap items-center gap-2">
              {STATUS_OPTIONS.map((option) => {
                const isActive = viewMode === 'applications' && status === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setViewMode('applications');
                      setStatus(option.value);
                    }}
                    aria-pressed={isActive}
                    className={cn(
                      'h-[30px] shrink-0 rounded-full border px-3.5 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                      isActive
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setViewMode('statement-requests')}
                aria-pressed={viewMode === 'statement-requests'}
                className={cn(
                  'inline-flex h-[30px] shrink-0 items-center rounded-full border px-3.5 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                  viewMode === 'statement-requests'
                    ? 'border-ink-strong bg-ink-strong text-base-white'
                    : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                )}
              >
                Loan statements
                <span
                  aria-hidden="true"
                  className={cn(
                    'ml-1.5 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 font-body text-[8.8px] leading-normal font-bold',
                    viewMode === 'statement-requests'
                      ? 'bg-base-white text-ink-strong'
                      : 'bg-neutral-50 text-neutral-800',
                  )}
                >
                  {pendingStatementCount}
                </span>
                <span className="sr-only">, {pendingStatementCount} pending</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:flex-nowrap">
              <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-neutral-25 bg-base-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-48 2xl:w-56">
                <span className="sr-only">
                  {viewMode === 'statement-requests' ? 'Search statement requests' : 'Search loans'}
                </span>
                <SearchNormal1 size={18} variant="Linear" className="shrink-0 text-neutral-400" aria-hidden="true" />
                <input
                  type="search"
                  value={viewMode === 'statement-requests' ? statementQueue.search : search}
                  onChange={(event) =>
                    viewMode === 'statement-requests'
                      ? statementQueue.setSearch(event.target.value)
                      : setSearch(event.target.value)
                  }
                  placeholder="Search"
                  className="min-w-0 flex-1 bg-transparent font-body text-sm text-ink-strong outline-none placeholder:text-neutral-300"
                />
              </label>
              {viewMode === 'applications' && (
                <>
                  <LoansFilterPanel
                    filters={{
                      ...advancedFilters,
                      category,
                      status,
                    }}
                    onApply={(next) => {
                      setCategory(next.category);
                      setStatus(next.status);
                      setAdvancedFilters({
                        dateRange: next.dateRange,
                        dateFrom: next.dateFrom,
                        dateTo: next.dateTo,
                        minAmount: next.minAmount,
                        maxAmount: next.maxAmount,
                      });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => exportLoansToCsv(visibleRows)}
                    disabled={visibleRows.length === 0}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-50 bg-base-white px-4 font-body text-sm font-bold text-ink-strong hover:bg-cream-dark disabled:pointer-events-none disabled:opacity-50"
                  >
                    <Image src="/export-csv.svg" alt="" width={16} height={16} />
                    Export CSV
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {viewMode === 'applications' ? (
          <>

            {error && !isLoading ? (
              <ErrorState
                heading="We couldn't load loans"
                description={error}
                onRetry={retry}
                isRetrying={isLoading}
                className="min-h-[360px] px-6 py-14"
              />
            ) : !isLoading && visibleRows.length === 0 ? (
              hasActiveFilters ? (
                <EmptyState
                  illustration={<EmptyStateIllustration variant="search" />}
                  heading="No matching loans"
                  description="Try adjusting your search or clearing your category and status filters."
                  actions={
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setCategory('all');
                        setStatus('all');
                        setAdvancedFilters(DEFAULT_LOAN_ADVANCED_FILTERS);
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
                  illustration={<EmptyStateIllustration variant="loans" />}
                  heading="No loan applications yet"
                  description="New customer loan applications will appear here once submitted."
                  className="min-h-[360px] px-6 py-14"
                />
              )
            ) : (
              <>
                <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin">
                  <table className="w-full min-w-[1040px] table-fixed border-collapse">
                    <colgroup>
                      <col className="w-[25%]" />
                      <col className="w-[13%]" />
                      <col className="w-[17%]" />
                      <col className="w-[14%]" />
                      <col className="w-[10%]" />
                      <col className="w-[10%]" />
                      <col className="w-[11%]" />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-neutral-25 text-left">
                        <th className={TABLE_HEAD_CELL_CLASS}>Customer</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Reference</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Product</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Amount</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Tenor</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Status</th>
                        <th className={cn(TABLE_HEAD_CELL_CLASS, 'text-right')}>Requested</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoading ? (
                        <LoanTableRowsSkeleton />
                      ) : (
                        visibleRows.map((loan) => (
                          <LoanRow
                            key={loan.id}
                            loan={loan}
                            onSelect={(item) => {
                              setActiveStatementRequest(null);
                              setSelected(item);
                            }}
                          />
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-neutral-25 px-5 py-4">
                  {isTruncated ? <CollectionLimitNotice noun="loans" className="mb-4" /> : null}
                  <Pagination
                    page={page}
                    pageCount={pageCount}
                    onPageChange={setPage}
                    summary={totalCount > 0 ? `Showing ${startItem}–${endItem} of ${totalCount}` : undefined}
                  />
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2.5 border-b border-neutral-25 bg-cream-dark/40 px-5 py-2.5">
              <div role="group" aria-label="Statement request status" className="flex flex-wrap items-center gap-2">
                {STATEMENT_STATUS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => statementQueue.setStatus(option.value)}
                    aria-pressed={statementQueue.status === option.value}
                    className={cn(
                      'h-[28px] shrink-0 rounded-full border px-4 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                      statementQueue.status === option.value
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {statementQueue.error && !statementQueue.isLoading ? (
              <ErrorState
                heading="We couldn't load statement requests"
                description={statementQueue.error}
                onRetry={statementQueue.retry}
                isRetrying={statementQueue.isLoading}
                className="min-h-[360px] px-6 py-14"
              />
            ) : !statementQueue.isLoading && filteredStatementRows.length === 0 ? (
              hasStatementSearch ? (
                <EmptyState
                  illustration={<EmptyStateIllustration variant="search" />}
                  heading="No matching statement requests"
                  description="Try adjusting your search or clearing the search box."
                  actions={
                    <button
                      type="button"
                      onClick={() => statementQueue.setSearch('')}
                      className={emptyStateActionVariants({ size: 'sm' })}
                    >
                      Clear search
                    </button>
                  }
                  className="min-h-[360px] px-6 py-14"
                />
              ) : (
                <EmptyState
                  illustration={<EmptyStateIllustration variant="loans" />}
                  heading={`No ${STATEMENT_STATUS_LABEL[statementQueue.status].toLowerCase()} statement requests`}
                  description="Switch status tabs to view other statement requests."
                  className="min-h-[360px] px-6 py-14"
                />
              )
            ) : (
              <>
                <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin">
                  <table className="w-full min-w-[780px] table-fixed border-collapse">
                    <colgroup>
                      <col className="w-[24%]" />
                      <col className="w-[15%]" />
                      <col className="w-[26%]" />
                      <col className="w-[11%]" />
                      <col className="w-[11%]" />
                      <col className="w-[13%]" />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-neutral-25 text-left">
                        <th className={TABLE_HEAD_CELL_CLASS}>Customer</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Loan ID</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Note</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Status</th>
                        <th className={TABLE_HEAD_CELL_CLASS}>Requested</th>
                        <th className={cn(TABLE_HEAD_CELL_CLASS, 'text-right')}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statementQueue.isLoading ? (
                        <StatementRequestRowsSkeleton />
                      ) : (
                        filteredStatementRows.map((req) => (
                          <tr
                            key={req.id}
                            tabIndex={0}
                            onClick={() => openLoanFromStatementRequest(req)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openLoanFromStatementRequest(req);
                              }
                            }}
                            className="cursor-pointer outline-none hover:bg-neutral-25/60 focus-visible:bg-neutral-25/60"
                          >
                            <td className="min-w-0 px-5 py-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <AvatarInitials name={req.requestedByName} size="sm" />
                                <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-ink-strong">
                                  {req.requestedByName}
                                </p>
                              </div>
                            </td>
                            <td className="truncate px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-neutral-300">
                              {req.loanApplicationId.slice(0, 8)}…
                            </td>
                            <td className="px-5 py-3 font-body text-[12px] leading-[140%] text-ink-strong">
                              <p className="truncate">{req.note ?? '—'}</p>
                            </td>
                            <td className="px-5 py-3">
                              <StatusBadge tone={STATEMENT_STATUS_TONE[req.status]}>
                                {STATEMENT_STATUS_LABEL[req.status]}
                              </StatusBadge>
                            </td>
                            <td className="whitespace-nowrap px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-neutral-300">
                              {req.requestedOn}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <Button
                                type="button"
                                variant="white"
                                disabled={openingRequestId === req.id}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openLoanFromStatementRequest(req);
                                }}
                                className="h-8 rounded-full border border-neutral-50 px-3.5 font-body text-xs font-bold"
                              >
                                {openingRequestId === req.id
                                  ? 'Loading...'
                                  : req.status === 'REQUESTED'
                                    ? 'Issue statement'
                                    : 'View loan'}
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-neutral-25 px-5 py-4">
                  {statementQueue.isTruncated ? (
                    <CollectionLimitNotice noun="statement requests" className="mb-4" />
                  ) : null}
                  <Pagination
                    page={statementQueue.page}
                    pageCount={statementQueue.pageCount}
                    onPageChange={statementQueue.setPage}
                    summary={
                      statementQueue.totalCount > 0
                        ? `Showing ${queueStartItem}–${queueEndItem} of ${statementQueue.totalCount}`
                        : undefined
                    }
                  />
                </div>
              </>
            )}
          </>
        )}
      </div>

      <LoanDetailSheet
        loan={selected}
        isSubmitting={isUpdatingStatus}
        isLiveApi={isLiveApi}
        activeStatementRequest={activeStatementRequest}
        onDocumentIssued={statementQueue.refresh}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setActiveStatementRequest(null);
          }
        }}
        onDecision={async (loan, nextStatus, reason) => {
          try {
            await updateLoanStatus(loan, nextStatus, reason);
            setSelected(null);
            toast.success(`Loan status updated to ${LOAN_STATUS_LABEL[normalizeLoanStatus(nextStatus)]}`);
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Unable to update loan status. Please try again.';
            toast.error(message);
          }
        }}
      />
    </div>
  );
}

export { LoansView };
