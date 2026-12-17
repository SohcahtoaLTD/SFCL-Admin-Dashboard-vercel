'use client';

import { useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { matchesDateRangeFilter } from '@/lib/filters';
import { cn } from '@/lib/utils';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { fetchSupportRequestsClient } from '../actions/support.client';
import type {
  PaginatedSupportRequests,
  SupportRequestCategory,
  SupportRequestDetail,
  SupportRequestItem,
  SupportRequestStatus,
} from '../types/support';
import { SupportDetailSheet } from './SupportDetailSheet';

const STATUS_TABS: { value: SupportRequestStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
];

const CATEGORIES: { value: SupportRequestCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All categories' },
  { value: 'TRANSACTION', label: 'Transaction' },
  { value: 'ACCOUNT', label: 'Account' },
  { value: 'KYC', label: 'KYC' },
  { value: 'LOANS', label: 'Loans' },
  { value: 'INVESTMENTS', label: 'Investments' },
  { value: 'APP', label: 'App' },
  { value: 'OTHER', label: 'Other' },
];

function formatDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function SupportRequestsView({
  initialData,
  initialError = null,
}: {
  initialData: PaginatedSupportRequests;
  initialError?: string | null;
}) {
  const { startDate: yearStartDate, endDate: yearEndDate, hasProvider: hasYearProvider } =
    useReportingYear();
  const [data, setData] = useState<PaginatedSupportRequests>(initialData);
  const [status, setStatus] = useState<SupportRequestStatus | 'all'>('all');
  const [category, setCategory] = useState<SupportRequestCategory | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [selected, setSelected] = useState<SupportRequestItem | null>(null);

  async function loadQueue(next: {
    status: SupportRequestStatus | 'all';
    category: SupportRequestCategory | 'all';
    page: number;
  }) {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchSupportRequestsClient({
        status: next.status,
        category: next.category,
        page: next.page,
        per_page: data.perPage,
      });
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support requests.');
    } finally {
      setLoading(false);
    }
  }

  function handleStatusChange(nextStatus: SupportRequestStatus | 'all') {
    setStatus(nextStatus);
    void loadQueue({ status: nextStatus, category, page: 1 });
  }

  function handleCategoryChange(nextCategory: SupportRequestCategory | 'all') {
    setCategory(nextCategory);
    void loadQueue({ status, category: nextCategory, page: 1 });
  }

  function handleUpdated(detail: SupportRequestDetail) {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === detail.id ? { ...item, ...detail } : item)),
    }));
  }

  const visibleItems = hasYearProvider
    ? data.items.filter((item) =>
        matchesDateRangeFilter(item.createdAt, {
          dateRange: 'custom',
          dateFrom: yearStartDate,
          dateTo: yearEndDate,
        }),
      )
    : data.items;

  const rangeStart = visibleItems.length === 0 ? 0 : (data.page - 1) * data.perPage + 1;
  const rangeEnd = Math.min(data.page * data.perPage, visibleItems.length);

  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="overflow-hidden rounded-xl border border-neutral-25 bg-cream">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-25 p-5">
          <div>
            <h2 className="font-display text-xl font-extrabold text-ink-strong">
              Support requests
            </h2>
            <p className="mt-0.5 font-body text-xs text-neutral-300">
              Customer issues raised from the mobile app and transaction reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter support requests by status"
              className="flex items-center gap-1 rounded-full border border-neutral-25 bg-cream-dark p-1"
            >
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={status === tab.value}
                  onClick={() => handleStatusChange(tab.value)}
                  className={cn(
                    'rounded-full px-3 py-1 font-body text-xs font-bold transition-colors',
                    status === tab.value
                      ? 'bg-ink-strong text-base-white'
                      : 'text-neutral-400 hover:text-ink-strong',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value as SupportRequestCategory | 'all')}
              className="h-9 rounded-full border border-neutral-50 bg-white px-3.5 py-1.5 font-body text-xs leading-normal font-semibold text-ink-strong focus-visible:outline-2 focus-visible:outline-primary-500"
            >
              {CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error ? (
          <ErrorState
            heading="We couldn't load support requests"
            description={error}
            className="min-h-[260px]"
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            illustration={<EmptyStateIllustration variant="transactions" />}
            heading="No support requests found"
            description="No customer support requests match the current filters."
            className="min-h-[260px]"
          />
        ) : (
          <>
            <div className="max-h-[420px] w-full overflow-auto overscroll-x-contain pr-2 pb-3 scrollbar-thin">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="border-b border-neutral-25 text-left">
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Reference
                    </th>
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Customer
                    </th>
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Category
                    </th>
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Subject
                    </th>
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Status
                    </th>
                    <th className="px-4 py-3 font-body text-[13px] font-bold uppercase tracking-wide text-neutral-300">
                      Updated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className="cursor-pointer border-b border-neutral-25/60 hover:bg-neutral-25/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-body text-xs font-bold text-ink-strong">
                        {item.reference}
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <p className="truncate font-body text-[13px] font-semibold text-ink-strong">
                          {item.customer.name}
                        </p>
                        <p className="truncate font-body text-[11px] text-[#9E9791]">
                          {item.customer.email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-body text-xs font-semibold text-[#9E9791]">
                        {item.category}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 font-body text-[13px] text-ink-strong">
                        {item.subject}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge tone={item.status === 'resolved' ? 'success' : 'warning'}>
                          {item.status === 'resolved' ? 'Resolved' : 'In progress'}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-body text-xs text-[#9E9791]">
                        {formatDate(item.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-neutral-25 px-5 py-4">
              <Pagination
                page={data.page}
                pageCount={data.totalPages}
                onPageChange={(nextPage) => void loadQueue({ status, category, page: nextPage })}
                summary={
                  loading
                    ? 'Loading…'
                    : visibleItems.length > 0
                      ? `Showing ${rangeStart}–${rangeEnd} of ${visibleItems.length}`
                      : undefined
                }
              />
            </div>
          </>
        )}
      </div>

      <SupportDetailSheet
        request={selected}
        onClose={() => setSelected(null)}
        onUpdated={handleUpdated}
      />
    </div>
  );
}

export { SupportRequestsView };
