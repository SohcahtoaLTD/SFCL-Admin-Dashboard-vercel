'use client';

import { useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { CategoryTabs } from '@/components/ui/category-tabs';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { useInvestmentsTable } from '../hooks/useInvestmentsTable';
import {
  DEFAULT_INVESTMENT_FILTERS,
  type Investment,
  type InvestmentProductSummary,
} from '../types/investment';
import {
  EMPTY_INVESTMENT_PRODUCT_SUMMARIES,
  formatCompactNaira,
  formatInvestmentCurrency,
  getInvestmentStatusBucket,
  type InvestmentStatusBucket,
} from '../utils';
import { exportInvestmentsToCsv } from '../export';
import { InvestmentDetailSheet } from './InvestmentDetailSheet';
import { InvestmentsFilterPanel } from './InvestmentsFilterPanel';

const STATUS_OPTIONS: readonly { label: string; value: InvestmentStatusBucket }[] = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Matured', value: 'matured' },
  { label: 'Liquidated', value: 'liquidated' },
];

type InvestmentStatusKey = Exclude<InvestmentStatusBucket, 'all'>;

export const INVESTMENT_STATUS_TONE: Record<InvestmentStatusKey, StatusTone> = {
  active: 'success',
  matured: 'info',
  liquidated: 'error',
};

export const INVESTMENT_STATUS_LABEL: Record<InvestmentStatusKey, string> = {
  active: 'Active',
  matured: 'Matured',
  liquidated: 'Liquidated',
};

export function getProductIconSrc(product: string): string {
  const normalized = product.toLowerCase();
  if (normalized.includes('save wise')) return '/Save Wise.svg';
  if (normalized.includes('rent')) return '/Save My Rent.svg';
  if (normalized.includes('piggy') || normalized.includes('kid')) return '/Kids Piggy Save.svg';
  return '/Fixed deposit.svg';
}

function InvestmentRow({
  investment,
  onSelect,
}: {
  investment: Investment;
  onSelect: (investment: Investment) => void;
}) {
  const bucket = getInvestmentStatusBucket(investment);
  return (
    <tr onClick={() => onSelect(investment)} className="cursor-pointer hover:bg-neutral-25/60">
      <td className="min-w-0 px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <AvatarInitials name={investment.customerName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
              {investment.customerName}
            </p>
            <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
              {investment.customerEmail}
            </p>
          </div>
        </div>
      </td>
      <td className="truncate px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {investment.reference}
      </td>
      <td className="truncate px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-[#9E9791]">
        {investment.product}
      </td>
      <td className="px-5 py-3 font-numeric text-[13px] leading-[140%] font-bold text-[#0D0B09] tabular-nums">
        {formatInvestmentCurrency(investment.amount)}
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-semibold text-[#9E9791]">
        {investment.rate}
      </td>
      <td className="px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
        {investment.maturity}
      </td>
      <td className="px-5 py-3">
        <StatusBadge tone={INVESTMENT_STATUS_TONE[bucket]}>{INVESTMENT_STATUS_LABEL[bucket]}</StatusBadge>
      </td>
    </tr>
  );
}

interface InvestmentsViewProps {
  investments: Investment[];
  productSummaries?: InvestmentProductSummary[];
  initialError?: string | null;
}

function InvestmentsView({
  investments,
  productSummaries = [],
  initialError = null,
}: InvestmentsViewProps) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  const {
    statusBucket,
    setStatusBucket,
    product,
    setProduct,
    search,
    setSearch,
    filters,
    setFilters,
    page,
    setPage,
    pageCount,
    totalCount,
    filteredRows,
    visibleRows,
    startItem,
    endItem,
    selected,
    setSelected,
  } = useInvestmentsTable({ investments });

  const productTabs = [
    { value: 'all', label: 'All', count: investments.length },
    ...productSummaries.map((summary) => ({
      value: summary.product,
      label: summary.product,
      count: summary.count,
    })),
  ];

  const hasActiveFilters =
    search.trim() !== '' ||
    statusBucket !== 'all' ||
    product !== 'all' ||
    filters.dateRange !== 'all' ||
    filters.product !== 'all' ||
    filters.tenor !== 'all' ||
    filters.subscriptionAmount !== '' ||
    filters.accruedInterest !== '';
  const isUnfilteredEmpty = !initialError && visibleRows.length === 0 && !hasActiveFilters;

  const availableProducts = Array.from(
    new Set(
      [
        ...productSummaries.map((summary) => summary.product),
        ...investments.map((inv) => inv.product),
      ].filter((name) => Boolean(name && name !== '—')),
    ),
  );

  const displayedSummaries =
    productSummaries.length > 0 ? productSummaries : EMPTY_INVESTMENT_PRODUCT_SUMMARIES;

  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {displayedSummaries.map((card) => (
            <div key={card.product} className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-[15px] leading-[165%] font-medium text-[#0D0B09]">
                  {card.product}
                </span>
                <span className="grid size-[35px] shrink-0 place-items-center rounded-full border border-[#E0DDD9] bg-[#F6F3F0] text-[#0D0B09]">
                  <Image
                    src={getProductIconSrc(card.product)}
                    alt=""
                    width={18}
                    height={18}
                    className="size-[18px] object-contain"
                  />
                </span>
              </div>
              <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-[#0D0B09] tabular-nums">
                {formatCompactNaira(card.totalAmount)}
              </span>
              <span className="font-body text-[13px] leading-[150%] font-normal text-[#8C847C]">
                {card.count} {card.count === 1 ? 'subscription' : 'subscriptions'}
              </span>
            </div>
          ))}
        </div>

      <div className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream">
        {productTabs.length > 1 && (
          <CategoryTabs label="Investment product" tabs={productTabs} value={product} onChange={setProduct} />
        )}
        {!isUnfilteredEmpty && (
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
            <div role="group" aria-label="Investment status" className="flex flex-wrap gap-2.5">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setStatusBucket(option.value)}
                  aria-pressed={statusBucket === option.value}
                  className={cn(
                    'h-[30px] shrink-0 rounded-[999px] border px-4 py-1 font-body text-[11px] font-bold leading-[140%]',
                    statusBucket === option.value
                      ? 'border-ink-strong bg-ink-strong text-base-white'
                      : 'border-[#E0DDD9] bg-white text-ink-strong hover:bg-white',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:flex-nowrap">
              <label className="flex h-10 w-full min-w-0 items-center gap-[10px] rounded-full border border-neutral-25 bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-56 xl:w-60">
                <span className="sr-only">Search investments</span>
                <Search size={18} className="text-neutral-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                  className="min-w-0 flex-1 bg-transparent font-body text-sm outline-none placeholder:text-neutral-300"
                />
              </label>
              <InvestmentsFilterPanel
                filters={{ ...filters, product }}
                products={availableProducts}
                onApply={(next) => {
                  setProduct(next.product);
                  setFilters(next);
                }}
              />
              <button
                type="button"
                onClick={() => exportInvestmentsToCsv(filteredRows)}
                disabled={filteredRows.length === 0}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-50 bg-white px-4 font-body text-sm font-bold text-ink-strong hover:bg-cream-dark disabled:pointer-events-none disabled:opacity-50"
              >
                <Image src="/export-csv.svg" alt="" width={16} height={16} />
                Export CSV
              </button>
            </div>
          </div>
        )}

        {initialError ? (
          <ErrorState
            heading="We couldn't load investments"
            description={initialError}
            onRetry={() => startRetry(() => router.refresh())}
            isRetrying={isRetrying}
            className="min-h-[360px] px-6 py-14"
          />
        ) : visibleRows.length === 0 ? (
          hasActiveFilters ? (
            <EmptyState
              illustration={<EmptyStateIllustration variant="search" />}
              heading="No matching investments"
              description="Try adjusting your search or clearing your active filters."
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusBucket('all');
                    setProduct('all');
                    setFilters(DEFAULT_INVESTMENT_FILTERS);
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
              illustration={<EmptyStateIllustration variant="investments" />}
              heading="No investments yet"
              description="Customer investment subscriptions will appear here."
              className="min-h-[360px] px-6 py-14"
            />
          )
        ) : (
          <>
            <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin">
              <table className="w-full min-w-[1100px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-[26%]" />
                  <col className="w-[14%]" />
                  <col className="w-[15%]" />
                  <col className="w-[16%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
                  <col className="w-[9%]" />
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
                      Product
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Amount
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Rate
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Maturity
                    </th>
                    <th className="px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((investment) => (
                    <InvestmentRow key={investment.id} investment={investment} onSelect={setSelected} />
                  ))}
                </tbody>
              </table>
            </div>

            <div className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1">
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={setPage}
                summary={totalCount > 0 ? `Showing ${startItem}–${endItem} of ${totalCount}` : undefined}
              />
            </div>
          </>
        )}
      </div>

      <InvestmentDetailSheet investment={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}

export { InvestmentsView };
