'use client';

import { useMemo, useState } from 'react';
import { Download, ListFilter, Search } from 'lucide-react';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { EmptyState, emptyStateActionVariants } from '@/components/ui/empty-state';
import { FilterOptionGroup, FilterPanel } from '@/components/ui/filter-panel';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import { csvEscape } from '@/lib/csv';
import {
  InvestmentDetailSheet,
  type Investment,
  type InvestmentStatus,
} from '@/features/investments';
import { isLeaseLoan, LoanDetailSheet, type Loan, type LoanStatus } from '@/features/loans';

type ProductTab = 'investment' | 'loans' | 'lease';

const PRODUCT_TABS: readonly { value: ProductTab; label: string }[] = [
  { value: 'investment', label: 'Investment' },
  { value: 'loans', label: 'Loans' },
  { value: 'lease', label: 'Lease' },
];

const PAGE_SIZE = 10;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "22 Oct 2026" -> UTC timestamp, for sorting activity rows by recency. */
function parseDisplayDate(value: string): number {
  const [day, month, year] = value.trim().split(/\s+/);
  const monthIndex = MONTHS.indexOf(month ?? '');
  if (monthIndex < 0 || !day || !year) return 0;
  return Date.UTC(Number(year), monthIndex, Number(day));
}

/** Loans that have been paid out, so a maturity date means something. */
const MATURING_LOAN_STATUSES = new Set<LoanStatus>(['disbursed', 'active', 'repay', 'closed', 'defaulted']);

/**
 * The loans API has no disbursement or maturity date yet, so this estimates maturity as the
 * request date plus the tenor, and only for loans that were paid out. Month-end dates are
 * clamped (31 Jan + 1 month = 28/29 Feb, not 3 Mar). Anything else shows an em dash.
 */
function formatLoanMaturity(loan: Loan): string {
  const { requested, tenorMonths } = loan;
  if (!MATURING_LOAN_STATUSES.has(loan.status) || !tenorMonths || tenorMonths <= 0) return '—';
  const timestamp = parseDisplayDate(requested);
  if (!timestamp) return '—';
  const start = new Date(timestamp);
  const year = start.getUTCFullYear();
  const targetMonth = start.getUTCMonth() + tenorMonths;
  const lastDayOfTarget = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  const date = new Date(Date.UTC(year, targetMonth, Math.min(start.getUTCDate(), lastDayOfTarget)));
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function formatNaira(value: number) {
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const INVESTMENT_STATUS_TONE: Record<InvestmentStatus, StatusTone> = {
  running: 'success',
  ended: 'neutral',
};

const LOAN_STATUS_TONE: Record<LoanStatus, StatusTone> = {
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
  closed: 'neutral',
  withdrawn: 'neutral',
  repay: 'neutral',
};

const INVESTMENT_STATUS_OPTIONS: readonly (readonly [string, string])[] = [
  ['all', 'All'],
  ['running', 'Running'],
  ['ended', 'Ended'],
];

const LOAN_STATUS_OPTIONS: readonly (readonly [string, string])[] = [
  ['all', 'All'],
  ['in-review', 'In review'],
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['active', 'Active'],
  ['disbursed', 'Disbursed'],
  ['closed', 'Closed'],
  ['rejected', 'Rejected'],
  ['defaulted', 'Defaulted'],
];

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' ');
}

type ActivityRow =
  | { kind: 'investment'; id: string; date: number; data: Investment }
  | { kind: 'loan'; id: string; date: number; data: Loan };

function getActivityRowDisplay(row: ActivityRow) {
  if (row.kind === 'investment') {
    const investment = row.data;
    return {
      productLabel: 'Investment',
      typeLabel: investment.product,
      rate: investment.rate,
      maturity: investment.maturity,
    };
  }
  const loan = row.data;
  return {
    productLabel: isLeaseLoan(loan) ? 'Lease' : 'Loan',
    typeLabel: loan.productName ?? loan.product,
    rate: typeof loan.interestRatePct === 'number' ? `${loan.interestRatePct}% p.a.` : loan.tenor,
    maturity: formatLoanMaturity(loan),
  };
}

function exportActivityRowsToCsv(rows: ActivityRow[], tab: ProductTab) {
  const headers = ['Customer', 'Email', 'Reference', 'Product', 'Type', 'Amount', 'Rate', 'Maturity', 'Status'];
  const csvRows = rows.map((row) => {
    const { productLabel, typeLabel, rate, maturity } = getActivityRowDisplay(row);

    return [
      row.data.customerName,
      row.data.customerEmail,
      row.data.reference,
      productLabel,
      typeLabel,
      row.data.amount,
      rate,
      maturity,
      capitalize(row.data.status),
    ]
      .map(csvEscape)
      .join(',');
  });

  const csvContent = [headers.map(csvEscape).join(','), ...csvRows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `recent-transactions-${tab}-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const HEAD_CELL =
  'px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]';
const CELL = 'px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]';

function RecentActivityTable({ investments, loans }: { investments: Investment[]; loans: Loan[] }) {
  const [activeTab, setActiveTab] = useState<ProductTab>('investment');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [selectedInvestment, setSelectedInvestment] = useState<Investment | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  const tabRows = useMemo<ActivityRow[]>(() => {
    if (activeTab === 'investment') {
      return investments
        .map((investment) => ({
          kind: 'investment' as const,
          id: investment.id,
          date: parseDisplayDate(investment.maturity),
          data: investment,
        }))
        .sort((a, b) => b.date - a.date);
    }
    if (activeTab === 'loans') {
      return loans
        .filter((loan) => !isLeaseLoan(loan))
        .map((loan) => ({
          kind: 'loan' as const,
          id: loan.id,
          date: parseDisplayDate(loan.requested),
          data: loan,
        }))
        .sort((a, b) => b.date - a.date);
    }
    return loans
      .filter((loan) => isLeaseLoan(loan))
      .map((loan) => ({
        kind: 'loan' as const,
        id: loan.id,
        date: parseDisplayDate(loan.requested),
        data: loan,
      }))
      .sort((a, b) => b.date - a.date);
  }, [activeTab, investments, loans]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tabRows.filter((row) => {
      if (statusFilter !== 'all' && row.data.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const isInvestment = row.kind === 'investment';
      const typeLabel = isInvestment
        ? (row.data as Investment).product
        : ((row.data as Loan).productName ?? (row.data as Loan).product);
      const haystack = [
        row.data.customerName,
        row.data.customerEmail,
        row.data.reference,
        typeLabel,
        row.data.status,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [tabRows, statusFilter, search]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  const activeFilterCount = statusFilter === 'all' ? 0 : 1;
  const hasSearchOrFilter = search.trim().length > 0 || statusFilter !== 'all';
  const statusOptions = activeTab === 'investment' ? INVESTMENT_STATUS_OPTIONS : LOAN_STATUS_OPTIONS;

  function handleTabChange(nextTab: ProductTab) {
    setActiveTab(nextTab);
    setStatusFilter('all');
    setDraftStatus('all');
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleFilterOpenChange(nextOpen: boolean) {
    if (nextOpen) setDraftStatus(statusFilter);
    setFilterOpen(nextOpen);
  }

  function handleFilterApply() {
    setStatusFilter(draftStatus);
    setPage(1);
    setFilterOpen(false);
  }

  function handleFilterReset() {
    setDraftStatus('all');
    setStatusFilter('all');
    setPage(1);
    setFilterOpen(false);
  }

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Transaction product" className="flex flex-wrap items-center gap-2.5">
          {PRODUCT_TABS.map((tab) => {
            const isActive = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleTabChange(tab.value)}
                aria-pressed={isActive}
                className={cn(
                  'h-9 shrink-0 rounded-full border px-5 font-body text-[13px] leading-[140%] font-bold transition-colors focus-visible:outline-3 focus-visible:outline-primary-200',
                  isActive
                    ? 'border-ink-strong bg-ink-strong text-base-white'
                    : 'border-[#E0DDD9] bg-white text-ink-strong hover:bg-neutral-25/60',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-[#E0DDD9] bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-[240px]">
            <span className="sr-only">Search recent transactions</span>
            <Search size={16} className="shrink-0 text-neutral-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Search"
              className="min-w-0 flex-1 bg-transparent font-body text-[13px] text-ink-strong outline-none placeholder:text-neutral-300"
            />
          </label>

          <FilterPanel
            title="Filter transactions"
            open={filterOpen}
            onOpenChange={handleFilterOpenChange}
            onReset={handleFilterReset}
            onApply={handleFilterApply}
            trigger={
              <button
                type="button"
                disabled={activeTab === 'lease'}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#E0DDD9] bg-white px-4 font-body text-[13px] font-semibold text-ink-strong transition-colors hover:bg-neutral-25/60 focus-visible:outline-3 focus-visible:outline-primary-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ListFilter size={15} className="text-neutral-500" aria-hidden="true" />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary-500 font-body text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
            }
          >
            <FilterOptionGroup
              legend="Status"
              options={statusOptions}
              value={draftStatus}
              onChange={setDraftStatus}
            />
          </FilterPanel>

          <button
            type="button"
            disabled={filteredRows.length === 0}
            onClick={() => exportActivityRowsToCsv(filteredRows, activeTab)}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#E0DDD9] bg-white px-4 font-body text-[13px] font-semibold text-ink-strong transition-colors hover:bg-neutral-25/60 focus-visible:outline-3 focus-visible:outline-primary-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} className="text-neutral-500" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {`Showing ${visibleRows.length} of ${filteredRows.length} ${activeTab} transactions.`}
      </div>

      {visibleRows.length === 0 ? (
        hasSearchOrFilter ? (
          <EmptyState
            heading="No matching transactions"
            description="Try adjusting your search keywords or clearing your filters."
            actions={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setDraftStatus('all');
                  setPage(1);
                }}
                className={emptyStateActionVariants({ size: 'sm' })}
              >
                Reset filters
              </button>
            }
            className="py-12"
          />
        ) : activeTab === 'lease' ? (
          <EmptyState
            heading="No lease transactions yet"
            description="Lease activity will appear here once lease records are available."
            className="py-12"
          />
        ) : (
          <EmptyState
            heading="No recent activity"
            description={`Recent ${activeTab} activity will appear here.`}
            className="py-12"
          />
        )
      ) : (
        <>
          <div className="max-h-[420px] overflow-auto scrollbar-thin">
            <table className="w-full min-w-[960px] table-fixed border-collapse">
              <colgroup>
                <col className="w-[21%]" />
                <col className="w-[16%]" />
                <col className="w-[10%]" />
                <col className="w-[15%]" />
                <col className="w-[13%]" />
                <col className="w-[8%]" />
                <col className="w-[9%]" />
                <col className="w-[8%]" />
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
                  const { productLabel, typeLabel, rate, maturity } = getActivityRowDisplay(row);
                  const status = row.data.status;

                  const openDetail = () =>
                    isInvestment
                      ? setSelectedInvestment(row.data as Investment)
                      : setSelectedLoan(row.data as Loan);

                  return (
                    <tr
                      key={`${row.kind}-${row.id}`}
                      tabIndex={0}
                      onClick={openDetail}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          openDetail();
                        }
                      }}
                      className="cursor-pointer outline-none hover:bg-neutral-25/60 focus-visible:bg-neutral-25/60 focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-inset"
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
                      <td className={cn(CELL, 'truncate')} title={row.data.reference}>
                        {row.data.reference}
                      </td>
                      <td className={cn(CELL, 'truncate font-semibold')}>{productLabel}</td>
                      <td className={cn(CELL, 'truncate font-semibold')} title={String(typeLabel)}>
                        {typeLabel}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 font-numeric text-[13px] leading-[140%] font-bold text-[#0D0B09] tabular-nums">
                        {formatNaira(row.data.amount)}
                      </td>
                      <td className={cn(CELL, 'truncate')}>{rate}</td>
                      <td className={cn(CELL, 'whitespace-nowrap')}>{maturity}</td>
                      <td className="px-5 py-2.5">
                        <StatusBadge
                          tone={
                            isInvestment
                              ? INVESTMENT_STATUS_TONE[status as InvestmentStatus]
                              : LOAN_STATUS_TONE[status as LoanStatus]
                          }
                        >
                          {capitalize(status)}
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
            summary={filteredRows.length > 0 ? `Showing ${rangeStart}–${rangeEnd} of ${filteredRows.length}` : undefined}
          />
        </>
      )}
      <InvestmentDetailSheet investment={selectedInvestment} onOpenChange={(open) => !open && setSelectedInvestment(null)} />
      <LoanDetailSheet loan={selectedLoan} onOpenChange={(open) => !open && setSelectedLoan(null)} />
    </>
  );
}

export { RecentActivityTable };
