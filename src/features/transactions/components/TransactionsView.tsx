'use client';

import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DirectionBadge } from '@/components/ui/direction-badge';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { CollectionLimitNotice } from '@/components/ui/collection-limit-notice';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { useTransactionsTable, type StatusFilter } from '../hooks/useTransactionsTable';
import { DEFAULT_TRANSACTION_FILTERS, isFiltersActive } from '../types/filters';
import type { PaginatedTransactions, Transaction, TransactionStatus } from '../types/transaction';
import {
  TYPE_LABEL,
  formatDisplayDate,
  formatSignedAmount,
  getTransactionCustomerDisplay,
  summarizeTransactions,
  type TransactionSummary,
} from '../utils';
import { TransactionDetailSheet } from './TransactionDetailSheet';
import { TransactionFilterPanel } from './TransactionFilterPanel';
import { TransactionOverviewCards } from './TransactionOverviewCards';
import { TransactionTableRowsSkeleton } from './TransactionsSkeleton';

const STATUS_TONE: Record<TransactionStatus, StatusTone> = {
  successful: 'success',
  pending: 'warning',
  failed: 'error',
};

const STATUS_LABEL: Record<TransactionStatus, string> = {
  successful: 'Successful',
  pending: 'Pending',
  failed: 'Failed',
};

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'successful', label: 'Successful' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
];

function TransactionRow({
  transaction,
  onSelect,
}: {
  transaction: Transaction;
  onSelect: (transaction: Transaction) => void;
}) {
  const customer = getTransactionCustomerDisplay(transaction);

  return (
    <tr onClick={() => onSelect(transaction)} className="cursor-pointer hover:bg-neutral-25/60">
      <td className="min-w-0 px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <DirectionBadge direction={transaction.direction} iconSize={16} className="size-8" />
          <div className="min-w-0">
            <p
              className={cn(
                'truncate font-body text-[13px] leading-[150%] font-semibold',
                customer.hasName ? 'text-[#0D0B09]' : 'text-[#8a817b]',
              )}
            >
              {customer.name}
            </p>
            {customer.subtitle ? (
              <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
                {customer.subtitle}
              </p>
            ) : null}
          </div>
        </div>
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {transaction.reference}
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-[#9E9791]">
        {TYPE_LABEL[transaction.type]}
      </td>
      <td
        className={cn(
          'px-5 py-3 text-left font-numeric text-[13px] font-bold tabular-nums',
          transaction.direction === 'debit' ? 'text-[#AD2520]' : 'text-success-700',
        )}
      >
        {formatSignedAmount(transaction)}
      </td>
      <td className="px-5 py-3">
        <StatusBadge tone={STATUS_TONE[transaction.status]}>{STATUS_LABEL[transaction.status]}</StatusBadge>
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {formatDisplayDate(transaction.date)}
      </td>
    </tr>
  );
}

interface TransactionsViewProps {
  initialData: PaginatedTransactions;
  initialSummary?: TransactionSummary;
  initialError?: string | null;
  overviewTransactions?: Transaction[];
  isLiveApi?: boolean;
}

function TransactionsView({
  initialData,
  initialSummary,
  initialError = null,
  overviewTransactions,
  isLiveApi = false,
}: TransactionsViewProps) {
  const {
    category,
    setCategory,
    status,
    setStatus,
    search,
    setSearch,
    filters,
    setFilters,
    categoryCounts,
    page,
    setPage,
    perPage,
    pageCount,
    visibleRows,
    totalCount,
    isLoading,
    error,
    isTruncated,
    retry,
    selected,
    setSelected,
  } = useTransactionsTable({
    initialData,
    initialError,
    mockTransactions: isLiveApi ? undefined : overviewTransactions,
    isLiveApi,
  });

  const summary = initialSummary ?? summarizeTransactions(overviewTransactions ?? initialData.data);
  const hasActiveFilters =
    search.trim() !== '' || category !== 'all' || status !== 'all' || isFiltersActive(filters);
  const isUnfilteredEmpty = !isLoading && !error && visibleRows.length === 0 && !hasActiveFilters;

  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <TransactionOverviewCards summary={summary} />

      <div className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream">
        {!isUnfilteredEmpty && (
          <>
            <div className="flex flex-col border-b border-neutral-25 px-5 md:flex-row md:items-center md:justify-between">
              <div role="group" aria-label="Transaction direction" className="flex gap-5">
                {(
                  [
                    ['all', 'All', categoryCounts.all],
                    ['credit', 'Inflows', categoryCounts.credit],
                    ['debit', 'Outflows', categoryCounts.debit],
                  ] as const
                ).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setCategory(value)}
                    aria-pressed={category === value}
                    className={cn(
                      'inline-flex h-11 w-[5.75rem] items-center justify-center gap-2 border-b pb-px font-body text-xs leading-normal font-semibold text-[#7A7168] transition-colors',
                      category === value
                        ? 'border-primary-500 text-[#0D0B09]'
                        : 'border-transparent hover:border-primary-500',
                    )}
                  >
                    <span>{label}</span>
                    {count !== null && (
                      <span className="inline-flex items-center justify-center rounded-full bg-neutral-50 px-1.5 py-0.5 font-body text-[8.8px] leading-normal font-bold text-neutral-800">
                        {count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 md:flex-row md:items-center md:justify-between">
              <div role="group" aria-label="Transaction status" className="flex flex-wrap gap-4">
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
                  <span className="sr-only">Search transactions</span>
                  <Search size={18} className="text-neutral-400" aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search"
                    className="min-w-0 flex-1 bg-transparent font-body text-sm outline-none placeholder:text-neutral-300"
                  />
                </label>
                <TransactionFilterPanel
                  filters={{ ...filters, status }}
                  onApply={(next) => {
                    setStatus(next.status);
                    setFilters(next);
                  }}
                />
              </div>
            </div>
          </>
        )}

        <div className="sr-only" aria-live="polite">
          {isLoading ? 'Loading transactions...' : `Showing ${visibleRows.length} transactions on page ${page}.`}
        </div>

        {error && !isLoading ? (
          <ErrorState
            heading="We couldn't load transactions"
            description={error}
            onRetry={retry}
            isRetrying={isLoading}
            className="min-h-[360px] px-6 py-14"
          />
        ) : !isLoading && visibleRows.length === 0 ? (
          hasActiveFilters ? (
            <EmptyState
              illustration={<EmptyStateIllustration variant="search" />}
              heading="No matching transactions"
              description="Try adjusting your search keywords or clearing your filters."
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('all');
                    setStatus('all');
                    setFilters(DEFAULT_TRANSACTION_FILTERS);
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
              heading="No transactions yet"
              description="Customer transactions will appear here once recorded."
              className="min-h-[360px] px-6 py-14"
            />
          )
        ) : (
          <>
            <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin" aria-busy={isLoading}>
              <table className="w-full min-w-[1000px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[18%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-cream">
                  <tr className="border-b border-neutral-25 text-left">
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Customer
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Reference
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Type
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Amount
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <TransactionTableRowsSkeleton rows={8} />
                  ) : (
                    visibleRows.map((transaction) => (
                      <TransactionRow key={transaction.id} transaction={transaction} onSelect={setSelected} />
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1">
              {isTruncated ? <CollectionLimitNotice noun="transactions" className="mb-4" /> : null}
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={setPage}
                summary={
                  visibleRows.length > 0 && totalCount > 0
                    ? `Showing ${(page - 1) * perPage + 1}–${Math.min((page - 1) * perPage + visibleRows.length, totalCount)} of ${totalCount}`
                    : undefined
                }
              />
            </div>
          </>
        )}
      </div>

      <TransactionDetailSheet transaction={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}

export { TransactionsView };
