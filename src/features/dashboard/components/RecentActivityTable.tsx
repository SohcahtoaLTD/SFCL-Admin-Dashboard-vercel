'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ListFilter, Search } from 'lucide-react';
import { FilterOptionGroup, FilterPanel, FilterTextField } from '@/components/ui/filter-panel';
import { Pagination } from '@/components/ui/pagination';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import {
  getInvestmentStatusBucket,
  InvestmentDetailSheet,
  INVESTMENT_STATUS_LABEL,
  INVESTMENT_STATUS_TONE,
  type Investment,
} from '@/features/investments';
import {
  LoanDetailSheet,
  LOAN_STATUS_LABEL,
  LOAN_STATUS_TONE,
  type Loan,
  type LoanStatus,
} from '@/features/loans';

const PAGE_SIZE = 10;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "22 Oct 2026" -> UTC timestamp, for sorting the merged feed by recency. */
function parseDisplayDate(value: string): number {
  const [day, month, year] = value.trim().split(/\s+/);
  const monthIndex = MONTHS.indexOf(month ?? '');
  if (monthIndex < 0 || !day || !year) return 0;
  return Date.UTC(Number(year), monthIndex, Number(day));
}

function formatNaira(value: number) {
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parseAmountFilter(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed.replaceAll(',', ''));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

type ActivityRow =
  | { kind: 'investment'; id: string; date: number; data: Investment }
  | { kind: 'loan'; id: string; date: number; data: Loan };

type ActivityTypeFilter = 'all' | 'investment' | 'loan' | 'lease';

const TYPE_FILTERS: { value: ActivityTypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'investment', label: 'Investment' },
  { value: 'loan', label: 'Loans' },
  { value: 'lease', label: 'Lease' },
];

/** Loans tagged `LEASE` are surfaced as their own "Lease" type, distinct from other loan categories. */
function isLeaseLoan(loan: Loan): boolean {
  return loan.category === 'LEASE';
}

function getRowKind(row: ActivityRow): Exclude<ActivityTypeFilter, 'all'> {
  if (row.kind === 'investment') return 'investment';
  return isLeaseLoan(row.data) ? 'lease' : 'loan';
}

function getRowTypeLabel(row: ActivityRow): string {
  const kind = getRowKind(row);
  return kind === 'investment' ? 'Investment' : kind === 'lease' ? 'Lease' : 'Loan';
}

type ActivityStatusFilter = 'all' | 'active' | 'in-review' | 'matured' | 'liquidated' | 'declined';

const STATUS_FILTER_OPTIONS: readonly (readonly [ActivityStatusFilter, string])[] = [
  ['all', 'All'],
  ['active', 'Active'],
  ['in-review', 'In review'],
  ['matured', 'Matured'],
  ['liquidated', 'Liquidated'],
  ['declined', 'Declined'],
];

/** Buckets both investment and loan statuses into the shared vocabulary shown in this merged feed. */
function getStatusBucket(row: ActivityRow): Exclude<ActivityStatusFilter, 'all'> {
  if (row.kind === 'investment') {
    return row.data.status === 'running' ? 'active' : 'liquidated';
  }
  switch (row.data.status) {
    case 'disbursed':
    case 'active':
      return 'active';
    case 'closed':
    case 'repay':
      return 'matured';
    case 'rejected':
    case 'declined':
    case 'defaulted':
    case 'withdrawn':
      return 'declined';
    default:
      return 'in-review';
  }
}

interface RecentActivityFilters {
  status: ActivityStatusFilter;
  minAmount: string;
  maxAmount: string;
}

const DEFAULT_ACTIVITY_FILTERS: RecentActivityFilters = {
  status: 'all',
  minAmount: '',
  maxAmount: '',
};

function RecentActivityFilterPanel({
  filters,
  onApply,
}: {
  filters: RecentActivityFilters;
  onApply: (filters: RecentActivityFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<RecentActivityFilters>(filters);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(filters);
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    setDraft(DEFAULT_ACTIVITY_FILTERS);
    onApply(DEFAULT_ACTIVITY_FILTERS);
    setOpen(false);
  }

  const activeCount =
    (filters.status !== 'all' ? 1 : 0) +
    (filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter transactions"
      open={open}
      onOpenChange={handleOpenChange}
      onReset={handleReset}
      onApply={handleApply}
      trigger={
        <button
          type="button"
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-4 font-body text-sm font-bold text-ink-strong transition-colors focus-visible:outline-3 focus-visible:outline-primary-500',
            open ? 'border-primary-500' : 'border-neutral-50 hover:bg-cream-dark',
          )}
        >
          <ListFilter size={16} aria-hidden="true" />
          Filter
          {activeCount > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary-500 font-body text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
      }
    >
      <FilterOptionGroup
        legend="Status"
        value={draft.status}
        options={STATUS_FILTER_OPTIONS}
        onChange={(status) => setDraft({ ...draft, status })}
      />
      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          placeholder="e.g. 50,000"
          value={draft.minAmount}
          onChange={(minAmount) => setDraft({ ...draft, minAmount })}
        />
        <FilterTextField
          label="Max amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          placeholder="e.g. 2,000,000"
          value={draft.maxAmount}
          onChange={(maxAmount) => setDraft({ ...draft, maxAmount })}
        />
      </div>
    </FilterPanel>
  );
}

const HEAD_CELL =
  'px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]';
const CELL = 'px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]';

function exportActivityToCsv(rows: ActivityRow[]) {
  const columns = ['Customer', 'Email', 'Reference', 'Type', 'Product', 'Amount', 'Rate', 'Maturity', 'Status'];
  const csvEscape = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const lines = rows.map((row) => {
    const isInvestment = row.kind === 'investment';
    const product = isInvestment
      ? (row.data as Investment).product
      : ((row.data as Loan).productName ?? (row.data as Loan).product);
    const rate = isInvestment ? (row.data as Investment).rate : (row.data as Loan).tenor;
    const maturity = isInvestment ? (row.data as Investment).maturity : (row.data as Loan).requested;
    const statusLabel = isInvestment
      ? INVESTMENT_STATUS_LABEL[getInvestmentStatusBucket(row.data as Investment)]
      : LOAN_STATUS_LABEL[row.data.status as LoanStatus];

    return [
      row.data.customerName,
      row.data.customerEmail,
      row.data.reference,
      getRowTypeLabel(row),
      product,
      row.data.amount,
      rate,
      maturity,
      statusLabel,
    ]
      .map(csvEscape)
      .join(',');
  });

  const blob = new Blob([[columns.map(csvEscape).join(','), ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `recent-transactions-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function RecentActivityTable({ investments, loans }: { investments: Investment[]; loans: Loan[] }) {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<ActivityTypeFilter>('all');
  const [filters, setFilters] = useState<RecentActivityFilters>(DEFAULT_ACTIVITY_FILTERS);
  const [search, setSearch] = useState('');
  const [selectedInvestment, setSelectedInvestment] = useState<Investment | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  const allRows = useMemo<ActivityRow[]>(() => {
    const investmentRows: ActivityRow[] = investments.map((investment) => ({
      kind: 'investment',
      id: investment.id,
      date: parseDisplayDate(investment.maturity),
      data: investment,
    }));
    const loanRows: ActivityRow[] = loans.map((loan) => ({
      kind: 'loan',
      id: loan.id,
      date: parseDisplayDate(loan.requested),
      data: loan,
    }));
    return [...investmentRows, ...loanRows].sort((a, b) => b.date - a.date);
  }, [investments, loans]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const minAmount = parseAmountFilter(filters.minAmount);
    const maxAmount = parseAmountFilter(filters.maxAmount);

    return allRows.filter((row) => {
      if (typeFilter !== 'all' && getRowKind(row) !== typeFilter) return false;
      if (filters.status !== 'all' && getStatusBucket(row) !== filters.status) return false;
      if (minAmount !== undefined && row.data.amount < minAmount) return false;
      if (maxAmount !== undefined && row.data.amount > maxAmount) return false;
      if (!query) return true;
      return (
        row.data.customerName.toLowerCase().includes(query) ||
        row.data.customerEmail.toLowerCase().includes(query) ||
        row.data.reference.toLowerCase().includes(query)
      );
    });
  }, [allRows, typeFilter, filters, search]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = rows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, rows.length);

  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Transaction type" className="flex flex-wrap gap-2.5">
          {TYPE_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => {
                setTypeFilter(filter.value);
                setPage(1);
              }}
              aria-pressed={typeFilter === filter.value}
              className={cn(
                'h-[30px] shrink-0 rounded-full border px-5 py-1 font-body text-[11px] font-bold leading-[140%]',
                typeFilter === filter.value
                  ? 'border-ink-strong bg-ink-strong text-base-white'
                  : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex h-10 w-full min-w-0 sm:w-[20rem] sm:flex-1 items-center gap-[10px] rounded-full border border-neutral-25 bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200">
            <span className="sr-only">Search recent transactions</span>
            <Search size={18} className="text-neutral-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search"
              className="min-w-0 flex-1 bg-transparent font-body text-sm outline-none placeholder:text-neutral-300"
            />
          </label>
          <RecentActivityFilterPanel
            filters={filters}
            onApply={(next) => {
              setFilters(next);
              setPage(1);
            }}
          />
          <button
            type="button"
            onClick={() => exportActivityToCsv(rows)}
            disabled={rows.length === 0}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-50 bg-white px-4 font-body text-sm font-bold text-ink-strong hover:bg-cream-dark disabled:pointer-events-none disabled:opacity-50"
          >
            <Image src="/export-csv.svg" alt="" width={16} height={16} />
            Export CSV
          </button>
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <EmptyState
          heading="No recent activity"
          description="Recent loan and investment activity will appear here."
          className="py-10"
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] table-fixed border-collapse">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[12%]" />
                <col className="w-[10%]" />
                <col className="w-[16%]" />
                <col className="w-[14%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-neutral-25 text-left">
                  <th className={HEAD_CELL}>Customer</th>
                  <th className={HEAD_CELL}>Reference</th>
                  <th className={HEAD_CELL}>Product</th>
                  <th className={HEAD_CELL}>Type</th>
                  <th className={HEAD_CELL}>Amount</th>
                  <th className={HEAD_CELL}>Rate</th>
                  <th className={HEAD_CELL}>Maturity</th>
                  <th className={HEAD_CELL}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const isInvestment = row.kind === 'investment';
                  const customerName = row.data.customerName;
                  const customerEmail = row.data.customerEmail;
                  const product = isInvestment
                    ? (row.data as Investment).product
                    : ((row.data as Loan).productName ?? (row.data as Loan).product);
                  const rate = isInvestment ? (row.data as Investment).rate : (row.data as Loan).tenor;
                  const maturity = isInvestment ? (row.data as Investment).maturity : (row.data as Loan).requested;
                  const investmentBucket = isInvestment
                    ? getInvestmentStatusBucket(row.data as Investment)
                    : null;

                  return (
                    <tr
                      key={`${row.kind}-${row.id}`}
                      onClick={() =>
                        isInvestment
                          ? setSelectedInvestment(row.data as Investment)
                          : setSelectedLoan(row.data as Loan)
                      }
                      className="cursor-pointer hover:bg-neutral-25/60"
                    >
                      <td className="min-w-0 px-5 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <AvatarInitials name={customerName} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
                              {customerName}
                            </p>
                            <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
                              {customerEmail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={CELL}>{row.data.reference}</td>
                      <td className={cn(CELL, 'truncate font-semibold')}>{product}</td>
                      <td className={cn(CELL, 'font-semibold')}>{getRowTypeLabel(row)}</td>
                      <td className="px-5 py-2.5 font-numeric text-[13px] leading-[140%] font-bold text-[#0D0B09] tabular-nums">
                        {formatNaira(row.data.amount)}
                      </td>
                      <td className={CELL}>{rate}</td>
                      <td className={CELL}>{maturity}</td>
                      <td className="px-5 py-2.5">
                        <StatusBadge
                          tone={
                            investmentBucket
                              ? INVESTMENT_STATUS_TONE[investmentBucket]
                              : LOAN_STATUS_TONE[row.data.status as LoanStatus]
                          }
                        >
                          {investmentBucket
                            ? INVESTMENT_STATUS_LABEL[investmentBucket]
                            : LOAN_STATUS_LABEL[row.data.status as LoanStatus]}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={currentPage}
            pageCount={pageCount}
            onPageChange={setPage}
            className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1"
            summary={rows.length > 0 ? `Showing ${rangeStart}–${rangeEnd} of ${rows.length}` : undefined}
          />
        </>
      )}
      <InvestmentDetailSheet investment={selectedInvestment} onOpenChange={(open) => !open && setSelectedInvestment(null)} />
      <LoanDetailSheet loan={selectedLoan} onOpenChange={(open) => !open && setSelectedLoan(null)} />
    </>
  );
}

export { RecentActivityTable };
