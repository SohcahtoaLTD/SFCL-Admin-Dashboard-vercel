'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, ListFilter, MoreHorizontal, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { CategoryTabs } from '@/components/ui/category-tabs';
import { DirectionBadge } from '@/components/ui/direction-badge';
import { EmptyState, emptyStateActionVariants } from '@/components/ui/empty-state';
import { FilterPanel, FilterTextField } from '@/components/ui/filter-panel';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { SummaryCard } from '@/components/ui/summary-card';
import {
  getInvestmentStatusBucket,
  INVESTMENT_STATUS_LABEL,
  INVESTMENT_STATUS_TONE,
  type Investment,
} from '@/features/investments';
import {
  isLeaseLoan,
  LOAN_STATUS_LABEL,
  LOAN_STATUS_TONE,
  type Loan,
  type LoanStatus,
} from '@/features/loans';
import {
  formatCompactNaira,
  formatDisplayDate,
  formatSignedAmount,
  TYPE_LABEL,
  type Transaction,
  type TransactionStatus,
} from '@/features/transactions';
import type { CustomerActivityUnavailable, CustomerProfile } from '../types/user';
import { formatJoinedDate } from '../utils';

const PAGE_SIZE = 10;

const USER_STATUS_TONE: Record<CustomerProfile['user']['status'], StatusTone> = {
  active: 'success',
  pending: 'warning',
  suspended: 'error',
};

const USER_STATUS_LABEL: Record<CustomerProfile['user']['status'], string> = {
  active: 'Active',
  pending: 'Incomplete',
  suspended: 'Inactive',
};

const TRANSACTION_STATUS_TONE: Record<TransactionStatus, StatusTone> = {
  successful: 'success',
  failed: 'error',
  pending: 'warning',
};

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatNaira(value: number) {
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatNairaParts(value: number): { whole: string; decimals: string } {
  const [whole, decimals] = value
    .toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split('.');
  return { whole, decimals: decimals ?? '00' };
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${date.getFullYear()}, ${hours}:${minutes}`;
}

interface AmountRangeFilters {
  minAmount: string;
  maxAmount: string;
}

const DEFAULT_AMOUNT_RANGE_FILTERS: AmountRangeFilters = { minAmount: '', maxAmount: '' };

function parseAmountFilter(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed.replaceAll(',', ''));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function AmountRangeFilterPanel({
  filters,
  onApply,
}: {
  filters: AmountRangeFilters;
  onApply: (filters: AmountRangeFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AmountRangeFilters>(filters);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(filters);
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    setDraft(DEFAULT_AMOUNT_RANGE_FILTERS);
    onApply(DEFAULT_AMOUNT_RANGE_FILTERS);
    setOpen(false);
  }

  const activeCount = filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '' ? 1 : 0;

  return (
    <FilterPanel
      title="Filter by amount"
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

function downloadCsv(filename: string, columns: string[], rows: (string | number)[][]) {
  const csvEscape = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns, ...rows].map((row) => row.map(csvEscape).join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

type Tab = 'transactions' | 'investments' | 'loans' | 'lease';

const TAB_ITEM_LABEL: Record<Tab, string> = {
  transactions: 'transactions',
  investments: 'investments',
  loans: 'loans',
  lease: 'lease agreements',
};

function CustomerTableEmptyState({
  itemLabel,
  search,
  onClearSearch,
  failed = false,
}: {
  itemLabel: string;
  search: string;
  onClearSearch: () => void;
  /** The request for this section failed, so an empty list would be misleading. */
  failed?: boolean;
}) {
  const hasSearch = search.trim() !== '';

  if (failed) {
    return (
      <EmptyState
        heading={`Couldn't load ${itemLabel}`}
        description={`We couldn't load this customer's ${itemLabel} right now. Refresh the page to try again.`}
        role="alert"
        className="min-h-[300px] px-6 py-12"
      />
    );
  }

  return (
    <EmptyState
      heading={hasSearch ? `No matching ${itemLabel}` : `No ${itemLabel} yet`}
      description={
        hasSearch
          ? 'Try adjusting your search keywords or clearing your search.'
          : `This customer has no ${itemLabel} recorded yet.`
      }
      actions={
        hasSearch ? (
          <button
            type="button"
            onClick={onClearSearch}
            className={emptyStateActionVariants({ size: 'sm' })}
          >
            Clear search
          </button>
        ) : undefined
      }
      className="min-h-[300px] px-6 py-12"
    />
  );
}

interface CustomerDetailViewProps {
  profile: CustomerProfile;
  transactions: Transaction[];
  investments: Investment[];
  loans: Loan[];
  unavailable?: CustomerActivityUnavailable;
}

const ALL_AVAILABLE: CustomerActivityUnavailable = {
  transactions: false,
  investments: false,
  loans: false,
};

function OverflowMenu({
  isSuspended,
  onToggleStatus,
}: {
  isSuspended: boolean;
  onToggleStatus: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onBlur={(event) => {
          if (!ref.current?.contains(event.relatedTarget as Node)) setOpen(false);
        }}
        className="grid size-9 shrink-0 place-items-center rounded-full border border-neutral-25 bg-base-white text-ink-strong transition-colors hover:bg-neutral-25"
        aria-label="Customer actions"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-2 w-48 rounded-xl border border-neutral-25 bg-cream p-1.5 shadow-md"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onToggleStatus();
            }}
            className={cn(
              'w-full rounded-lg px-3 py-2 text-left font-body text-sm font-semibold transition-colors hover:bg-neutral-25',
              isSuspended ? 'text-success-700' : 'text-error-600',
            )}
          >
            {isSuspended ? 'Activate customer' : 'Deactivate customer'}
          </button>
        </div>
      )}
    </div>
  );
}

function CustomerDetailView({
  profile,
  transactions,
  investments,
  loans,
  unavailable = ALL_AVAILABLE,
}: CustomerDetailViewProps) {
  const [user, setUser] = useState(profile.user);
  const [tab, setTab] = useState<Tab>('transactions');
  const [statusFilter, setStatusFilter] = useState('all');
  const [amountFilters, setAmountFilters] = useState<AmountRangeFilters>(
    DEFAULT_AMOUNT_RANGE_FILTERS,
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const isSuspended = user.status === 'suspended';

  const nonLeaseLoans = useMemo(() => loans.filter((loan) => !isLeaseLoan(loan)), [loans]);
  const leaseLoans = useMemo(() => loans.filter((loan) => isLeaseLoan(loan)), [loans]);

  const tabs = [
    { value: 'transactions' as const, label: 'Transactions', count: transactions.length },
    { value: 'investments' as const, label: 'Investments', count: investments.length },
    { value: 'loans' as const, label: 'Loans', count: nonLeaseLoans.length },
    { value: 'lease' as const, label: 'Lease', count: leaseLoans.length },
  ];

  function changeTab(next: string) {
    setTab(next as Tab);
    setStatusFilter('all');
    setAmountFilters(DEFAULT_AMOUNT_RANGE_FILTERS);
    setSearch('');
    setPage(1);
  }

  const statusOptions = useMemo(() => {
    if (tab === 'transactions') {
      return [
        { value: 'all', label: 'All' },
        { value: 'successful', label: 'Successful' },
        { value: 'pending', label: 'Pending' },
        { value: 'failed', label: 'Failed' },
      ];
    }
    if (tab === 'investments') {
      return [
        { value: 'all', label: 'All' },
        { value: 'active', label: 'Active' },
        { value: 'matured', label: 'Matured' },
        { value: 'liquidated', label: 'Liquidated' },
      ];
    }
    // Shared by 'loans' and 'lease': lease rows are loans tagged with the LEASE category.
    return [
      { value: 'all', label: 'All' },
      { value: 'in-review', label: 'In review' },
      { value: 'approved', label: 'Approved' },
      { value: 'active', label: 'Active' },
      { value: 'declined', label: 'Declined' },
      { value: 'repay', label: 'Matured' },
    ];
  }, [tab]);

  const query = search.trim().toLowerCase();
  const minAmount = parseAmountFilter(amountFilters.minAmount);
  const maxAmount = parseAmountFilter(amountFilters.maxAmount);

  function matchesAmount(amount: number) {
    if (minAmount !== undefined && amount < minAmount) return false;
    if (maxAmount !== undefined && amount > maxAmount) return false;
    return true;
  }

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((txn) => {
        const matchesStatus = statusFilter === 'all' || txn.status === statusFilter;
        const matchesSearch =
          query.length === 0 ||
          txn.reference.toLowerCase().includes(query) ||
          TYPE_LABEL[txn.type].toLowerCase().includes(query);
        return matchesStatus && matchesSearch && matchesAmount(txn.amount);
      }),
    [transactions, statusFilter, query, minAmount, maxAmount],
  );

  const filteredInvestments = useMemo(
    () =>
      investments.filter((inv) => {
        const matchesStatus =
          statusFilter === 'all' || getInvestmentStatusBucket(inv) === statusFilter;
        const matchesSearch =
          query.length === 0 ||
          inv.reference.toLowerCase().includes(query) ||
          inv.product.toLowerCase().includes(query);
        return matchesStatus && matchesSearch && matchesAmount(inv.amount);
      }),
    [investments, statusFilter, query, minAmount, maxAmount],
  );

  const normalizedLoanStatus = (status: LoanStatus) => {
    if (status === 'pending' || status === 'under-review') return 'in-review';
    if (status === 'disbursed') return 'active';
    if (status === 'rejected') return 'declined';
    if (status === 'closed') return 'repay';
    return status;
  };

  const loanSource = tab === 'lease' ? leaseLoans : nonLeaseLoans;

  const filteredLoans = useMemo(
    () =>
      loanSource.filter((loan) => {
        const matchesStatus =
          statusFilter === 'all' || normalizedLoanStatus(loan.status) === statusFilter;
        const matchesSearch =
          query.length === 0 ||
          loan.reference.toLowerCase().includes(query) ||
          String(loan.productName ?? loan.product)
            .toLowerCase()
            .includes(query);
        return matchesStatus && matchesSearch && matchesAmount(loan.amount);
      }),
    [loanSource, statusFilter, query, minAmount, maxAmount],
  );

  const activeRowCount =
    tab === 'transactions'
      ? filteredTransactions.length
      : tab === 'investments'
        ? filteredInvestments.length
        : filteredLoans.length;
  const pageCount = Math.max(1, Math.ceil(activeRowCount / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const rangeStart = activeRowCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, activeRowCount);

  const visibleTransactions = filteredTransactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const visibleInvestments = filteredInvestments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const visibleLoans = filteredLoans.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function exportActiveTabToCsv() {
    const filenamePrefix = `${user.name.toLowerCase().replace(/\s+/g, '-')}-${tab}-${Date.now()}.csv`;
    if (tab === 'transactions') {
      downloadCsv(
        filenamePrefix,
        ['Customer', 'Reference', 'Type', 'Amount', 'Status', 'Date'],
        filteredTransactions.map((txn) => [
          txn.customerName,
          txn.reference,
          TYPE_LABEL[txn.type],
          txn.amount,
          capitalize(txn.status),
          formatDisplayDate(txn.date),
        ]),
      );
      return;
    }
    if (tab === 'investments') {
      downloadCsv(
        filenamePrefix,
        ['Customer', 'Product', 'Reference', 'Amount', 'Rate', 'Maturity', 'Status'],
        filteredInvestments.map((inv) => [
          inv.customerName,
          inv.product,
          inv.reference,
          inv.amount,
          inv.rate,
          inv.maturity,
          INVESTMENT_STATUS_LABEL[getInvestmentStatusBucket(inv)],
        ]),
      );
      return;
    }
    downloadCsv(
      filenamePrefix,
      ['Customer', 'Product', 'Reference', 'Amount', 'Tenor', 'Requested', 'Status'],
      filteredLoans.map((loan) => [
        loan.customerName,
        loan.productName ?? loan.product,
        loan.reference,
        loan.amount,
        loan.tenor,
        loan.requested,
        LOAN_STATUS_LABEL[loan.status],
      ]),
    );
  }

  const infoFields = [
    { label: 'Account number', value: profile.accountNumber },
    { label: 'Phone', value: user.phone },
    { label: 'Tier', value: user.tier ?? '—' },
    { label: 'BVN', value: profile.bvnVerified ? 'Verified' : 'Unverified' },
    { label: 'Registered', value: formatJoinedDate(user.joinedDate) },
    { label: 'Last login', value: formatDateTime(profile.lastLogin) },
  ];

  const headCellClass =
    'px-5 py-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-wide text-[#9E9791]';
  const cellClass = 'px-5 py-3 font-body text-[11px] leading-[140%] font-normal text-[#9E9791]';

  return (
    <div className="flex flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <Link
        href="/customers"
        className="flex w-fit items-center gap-3 font-body text-sm font-semibold text-neutral-400 transition-colors hover:text-ink-strong"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-neutral-25 bg-base-white text-ink-strong">
          <ArrowLeft size={16} aria-hidden="true" />
        </span>
        All customers
      </Link>

      <div className="flex flex-col gap-5 rounded-[20px] border border-neutral-25 bg-cream p-5">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <AvatarInitials
              name={user.name}
              className="border-[#C1D5F6] bg-[#DDE8FC] text-[#2A4B8D]"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-xl font-extrabold text-ink-strong">
                  {user.name}
                </h1>
                <StatusBadge tone={USER_STATUS_TONE[user.status]}>
                  {USER_STATUS_LABEL[user.status]}
                </StatusBadge>
              </div>
              <p className="mt-0.5 truncate font-body text-[13px] text-neutral-300">
                {user.email} · {user.phone} · Customer ID {profile.customerRef}
              </p>
            </div>
          </div>
          <div className="flex min-w-[280px] flex-1 items-start gap-3 sm:max-w-[460px]">
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 rounded-lg border border-neutral-25 bg-cream-dark p-4.5">
              <p className="font-body text-[13px] leading-[150%] font-bold text-ink-strong">
                Account balance
              </p>
              <p className="font-numeric text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-ink-strong">
                ₦ {formatNairaParts(profile.accountBalance).whole}
                <span className="text-2xl leading-[120%] tracking-[-0.36px] text-[#7A7168]">
                  .{formatNairaParts(profile.accountBalance).decimals}
                </span>
              </p>
              <p className="font-body text-[11px] leading-[140%] font-medium text-[#7A7168]">
                Available to spend
              </p>
            </div>
            <OverflowMenu
              isSuspended={isSuspended}
              onToggleStatus={() => {
                setUser((prev) => ({ ...prev, status: isSuspended ? 'active' : 'suspended' }));
                toast.success(isSuspended ? 'Customer activated' : 'Customer deactivated');
              }}
            />
          </div>
        </div>

        <div className="grid w-full grid-cols-1 overflow-hidden rounded-[20px] border border-neutral-25 bg-cream-dark sm:grid-cols-2 lg:grid-cols-6">
          {infoFields.map((field, index) => (
            <div
              key={field.label}
              className={cn(
                'min-w-0 px-4 py-5 sm:px-5 lg:px-6',
                index > 0 && 'border-t border-neutral-25 sm:border-t-0',
                index % 2 === 1 && 'sm:border-l sm:border-neutral-25',
                index > 0 && 'lg:border-l lg:border-neutral-25',
              )}
            >
              <p className="font-body text-[11px] leading-[140%] font-semibold text-neutral-300">
                {field.label}
              </p>
              <p
                className="mt-2 truncate font-body text-sm font-bold text-ink-strong"
                title={String(field.value)}
              >
                {field.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Investment portfolio"
          value={formatCompactNaira(profile.investmentPortfolio.total)}
          caption={`${profile.investmentPortfolio.activeCount} active of ${profile.investmentPortfolio.totalCount}`}
          iconSrc="/investment portfolio - loans.svg"
          iconBorderColor="#2A4646"
        />
        <SummaryCard
          label="Loans"
          value={formatCompactNaira(profile.loans.total)}
          caption={`${profile.loans.activeCount} active of ${profile.loans.totalCount}`}
          iconSrc="/loans-loan.svg"
          iconBorderColor="#DC2626"
        />
        <SummaryCard
          label="Lease"
          value={formatCompactNaira(profile.lease.total)}
          caption={`${profile.lease.activeCount} active of ${profile.lease.totalCount}`}
          iconSrc="/Lease-customer.svg"
        />
        <SummaryCard
          label="Transactions"
          value={String(profile.transactionsCount)}
          caption={`${formatCompactNaira(profile.transactionsVolume)} total volume`}
          iconSrc="/arrow-loans.svg"
          iconBorderColor="#F59E0B"
        />
      </div>

      <div className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream">
        <CategoryTabs label="Customer activity" tabs={tabs} value={tab} onChange={changeTab} />

        <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div role="group" aria-label="Status" className="flex flex-wrap gap-2.5">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setStatusFilter(option.value);
                  setPage(1);
                }}
                aria-pressed={statusFilter === option.value}
                className={cn(
                  'h-[30px] shrink-0 rounded-[999px] border px-5 py-1 font-body text-[11px] font-bold leading-[140%]',
                  statusFilter === option.value
                    ? 'border-ink-strong bg-ink-strong text-base-white'
                    : 'border-[#E0DDD9] bg-white text-ink-strong hover:bg-white',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="flex h-10 w-full min-w-0 items-center gap-[10px] rounded-full border border-neutral-25 bg-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-[264px]">
              <span className="sr-only">Search</span>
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
            <AmountRangeFilterPanel
              filters={amountFilters}
              onApply={(next) => {
                setAmountFilters(next);
                setPage(1);
              }}
            />
            <button
              type="button"
              onClick={exportActiveTabToCsv}
              disabled={activeRowCount === 0}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-50 bg-white px-4 font-body text-sm font-bold text-ink-strong hover:bg-cream-dark disabled:pointer-events-none disabled:opacity-50"
            >
              <Image src="/export-csv.svg" alt="" width={16} height={16} />
              Export CSV
            </button>
          </div>
        </div>

        {activeRowCount === 0 ? (
          <CustomerTableEmptyState
            itemLabel={TAB_ITEM_LABEL[tab]}
            failed={tab === 'lease' ? unavailable.loans : unavailable[tab]}
            search={search}
            onClearSearch={() => {
              setSearch('');
              setPage(1);
            }}
          />
        ) : (
          <>
            <div className="max-h-[420px] overflow-auto scrollbar-thin">
              {tab === 'transactions' && (
                <table className="w-full min-w-[900px] table-fixed border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-25 text-left">
                      <th className={headCellClass}>Customer</th>
                      <th className={headCellClass}>Reference</th>
                      <th className={headCellClass}>Type</th>
                      <th className={headCellClass}>Amount</th>
                      <th className={headCellClass}>Status</th>
                      <th className={headCellClass}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTransactions.map((txn) => (
                      <tr key={txn.id} className="hover:bg-neutral-25/60">
                        <td className="min-w-0 px-5 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <DirectionBadge
                              direction={txn.direction === 'debit' ? 'debit' : 'credit'}
                              iconSize={16}
                              className="size-9"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
                                {txn.customerName}
                              </p>
                              <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
                                {txn.customerEmail}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={cn(cellClass, 'truncate')} title={txn.reference}>
                          {txn.reference}
                        </td>
                        <td className={cn(cellClass, 'font-semibold')}>{TYPE_LABEL[txn.type]}</td>
                        <td
                          className={cn(
                            'px-5 py-3 font-numeric text-[13px] leading-[140%] font-bold tabular-nums',
                            txn.direction === 'debit' ? 'text-[#AD2520]' : 'text-[#1f8d5f]',
                          )}
                        >
                          {formatSignedAmount(txn)}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge tone={TRANSACTION_STATUS_TONE[txn.status]}>
                            {capitalize(txn.status)}
                          </StatusBadge>
                        </td>
                        <td className={cellClass}>{formatDisplayDate(txn.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'investments' && (
                <table className="w-full min-w-[900px] table-fixed border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-25 text-left">
                      <th className={headCellClass}>Customer</th>
                      <th className={headCellClass}>Product</th>
                      <th className={headCellClass}>Reference</th>
                      <th className={headCellClass}>Amount</th>
                      <th className={headCellClass}>Rate</th>
                      <th className={headCellClass}>Maturity</th>
                      <th className={headCellClass}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleInvestments.map((inv) => (
                      <tr key={inv.id} className="hover:bg-neutral-25/60">
                        <td className="min-w-0 px-5 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <AvatarInitials name={inv.customerName} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
                                {inv.customerName}
                              </p>
                              <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
                                {inv.customerEmail}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={cn(cellClass, 'truncate font-semibold')} title={inv.product}>
                          {inv.product}
                        </td>
                        <td className={cn(cellClass, 'truncate')} title={inv.reference}>
                          {inv.reference}
                        </td>
                        <td className="px-5 py-3 font-numeric text-[13px] leading-[140%] font-bold text-[#0D0B09] tabular-nums">
                          {formatNaira(inv.amount)}
                        </td>
                        <td className={cellClass}>{inv.rate}</td>
                        <td className={cellClass}>{inv.maturity}</td>
                        <td className="px-5 py-3">
                          <StatusBadge
                            tone={INVESTMENT_STATUS_TONE[getInvestmentStatusBucket(inv)]}
                          >
                            {INVESTMENT_STATUS_LABEL[getInvestmentStatusBucket(inv)]}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {(tab === 'loans' || tab === 'lease') && (
                <table className="w-full min-w-[900px] table-fixed border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-25 text-left">
                      <th className={headCellClass}>Customer</th>
                      <th className={headCellClass}>Product</th>
                      <th className={headCellClass}>Reference</th>
                      <th className={headCellClass}>Amount</th>
                      <th className={headCellClass}>Tenor</th>
                      <th className={headCellClass}>Requested</th>
                      <th className={headCellClass}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLoans.map((loan) => (
                      <tr key={loan.id} className="hover:bg-neutral-25/60">
                        <td className="min-w-0 px-5 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <AvatarInitials name={loan.customerName} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-body text-[13px] leading-[150%] font-semibold text-[#0D0B09]">
                                {loan.customerName}
                              </p>
                              <p className="truncate font-body text-[11px] leading-[140%] font-normal text-[#9E9791]">
                                {loan.customerEmail}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td
                          className={cn(cellClass, 'truncate font-semibold')}
                          title={String(loan.productName ?? loan.product)}
                        >
                          {loan.productName ?? loan.product}
                        </td>
                        <td className={cn(cellClass, 'truncate')} title={loan.reference}>
                          {loan.reference}
                        </td>
                        <td className="px-5 py-3 font-numeric text-[13px] leading-[140%] font-bold text-[#0D0B09] tabular-nums">
                          {formatNaira(loan.amount)}
                        </td>
                        <td className={cellClass}>{loan.tenor}</td>
                        <td className={cellClass}>{loan.requested}</td>
                        <td className="px-5 py-3">
                          <StatusBadge tone={LOAN_STATUS_TONE[loan.status]}>
                            {LOAN_STATUS_LABEL[loan.status]}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="border-t border-neutral-25 px-5 py-4">
              <Pagination
                page={currentPage}
                pageCount={pageCount}
                onPageChange={setPage}
                summary={
                  activeRowCount > 0
                    ? `Showing ${rangeStart}–${rangeEnd} of ${activeRowCount}`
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

export { CustomerDetailView };
