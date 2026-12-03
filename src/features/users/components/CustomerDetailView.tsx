'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, MoreHorizontal, Search } from 'lucide-react';
import { collectionLimitMessage } from '@/lib/collect-pages';
import { cn } from '@/lib/utils';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Button } from '@/components/ui/button';
import { CategoryTabs } from '@/components/ui/category-tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DirectionBadge } from '@/components/ui/direction-badge';
import { EmptyState, emptyStateActionVariants } from '@/components/ui/empty-state';
import { FilterPanel, FilterTextField, FilterTriggerButton } from '@/components/ui/filter-panel';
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
import type {
  CustomerActivityUnavailable,
  CustomerFreezeReasonCode,
  CustomerProfile,
  CustomerRestrictionAction,
  CustomerRestrictionActorType,
  CustomerStatusHistoryItem,
  CustomerTabPage,
} from '../types/user';
import {
  CustomerStatusActionError,
  fetchAllCustomerInvestmentsTabClient,
  fetchAllCustomerLoansTabClient,
  fetchAllCustomerTransactionsTabClient,
  fetchCustomerInvestmentsTabClient,
  fetchCustomerLoansTabClient,
  fetchCustomerStatusHistoryClient,
  fetchCustomerTransactionsTabClient,
  freezeCustomerClient,
  unfreezeCustomerClient,
  updateCustomerStatusClient,
} from '../actions/users.client';
import { formatJoinedDate } from '../utils';
import {
  ActivateCustomerModal,
  DeactivateCustomerModal,
  FreezeCustomerModal,
  UnfreezeCustomerModal,
} from './CustomerStatusConfirmModal';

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

const RESTRICTION_ACTION_LABEL: Record<CustomerRestrictionAction, string> = {
  FREEZE: 'Frozen',
  UNFREEZE: 'Unfrozen',
  BLOCK: 'Blocked',
  UNBLOCK: 'Unblocked',
};

const RESTRICTION_ACTOR_LABEL: Record<CustomerRestrictionActorType, string> = {
  CUSTOMER: 'Customer',
  ADMIN: 'Admin',
  SYSTEM: 'System',
};

const FREEZE_REASON_CODE_LABEL: Record<CustomerFreezeReasonCode, string> = {
  LOST_DEVICE: 'Lost or stolen device',
  SUSPECTED_FRAUD: 'Suspected fraud',
  OTHER: 'Other',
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
      trigger={<FilterTriggerButton open={open} activeCount={activeCount} />}
    >
      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          prefix="₦"
          placeholder="0.00"
          value={draft.minAmount}
          onChange={(minAmount) => setDraft({ ...draft, minAmount })}
        />
        <FilterTextField
          label="Max amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          prefix="₦"
          placeholder="0.00"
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
  leaseLoans?: Loan[];
  initialTabPages?: {
    transactions: CustomerTabPage<Transaction>;
    investments: CustomerTabPage<Investment>;
    loans: CustomerTabPage<Loan>;
    lease: CustomerTabPage<Loan>;
  };
  canChangeStatus?: boolean;
  canFreeze?: boolean;
  isSuperAdmin?: boolean;
  initialStatusHistory?: CustomerStatusHistoryItem[];
}

const ALL_AVAILABLE: CustomerActivityUnavailable = {
  transactions: false,
  investments: false,
  loans: false,
};

function OverflowMenu({
  isSuspended,
  canToggleStatus,
  canFreeze,
  canUnfreeze,
  onToggleStatus,
  onFreeze,
  onUnfreeze,
  onViewHistory,
}: {
  isSuspended: boolean;
  canToggleStatus: boolean;
  canFreeze: boolean;
  canUnfreeze: boolean;
  onToggleStatus: () => void;
  onFreeze: () => void;
  onUnfreeze: () => void;
  onViewHistory: () => void;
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
          className="absolute top-full right-0 z-20 mt-2 w-52 rounded-xl border border-neutral-25 bg-cream p-1.5 shadow-md"
        >
          {canFreeze && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onFreeze();
              }}
              className="w-full rounded-lg px-3 py-2 text-left font-body text-sm font-semibold text-error-600 transition-colors hover:bg-neutral-25"
            >
              Freeze customer
            </button>
          )}
          {canUnfreeze && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onUnfreeze();
              }}
              className="w-full rounded-lg px-3 py-2 text-left font-body text-sm font-semibold text-primary-600 transition-colors hover:bg-neutral-25"
            >
              Unfreeze customer
            </button>
          )}
          {canToggleStatus && (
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
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onViewHistory();
            }}
            className="w-full rounded-lg px-3 py-2 text-left font-body text-sm font-semibold text-ink-strong transition-colors hover:bg-neutral-25"
          >
            Status history
          </button>
        </div>
      )}
    </div>
  );
}

function CustomerDetailView({
  profile,
  transactions: initialTransactions,
  investments: initialInvestments,
  loans: initialLoans,
  unavailable = ALL_AVAILABLE,
  leaseLoans: initialLeaseLoans,
  initialTabPages,
  canChangeStatus = false,
  canFreeze = false,
  isSuperAdmin = false,
  initialStatusHistory = [],
}: CustomerDetailViewProps) {
  const router = useRouter();
  const [userOverride, setUserOverride] = useState<{
    source: CustomerProfile['user'];
    value: CustomerProfile['user'];
  } | null>(null);
  const user = userOverride?.source === profile.user ? userOverride.value : profile.user;
  const updateUser = (updater: (prev: CustomerProfile['user']) => CustomerProfile['user']) => {
    setUserOverride((current) => {
      const base = current?.source === profile.user ? current.value : profile.user;
      return { source: profile.user, value: updater(base) };
    });
  };
  const [tab, setTab] = useState<Tab>('transactions');
  const [statusFilter, setStatusFilter] = useState('all');
  const [amountFilters, setAmountFilters] = useState<AmountRangeFilters>(
    DEFAULT_AMOUNT_RANGE_FILTERS,
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [transactionsPage, setTransactionsPage] = useState<CustomerTabPage<Transaction>>(
    initialTabPages?.transactions ?? {
      items: initialTransactions,
      page: 1,
      perPage: PAGE_SIZE,
      total: initialTransactions.length,
      totalPages: Math.max(1, Math.ceil(initialTransactions.length / PAGE_SIZE)),
    },
  );
  const [investmentsPage, setInvestmentsPage] = useState<CustomerTabPage<Investment>>(
    initialTabPages?.investments ?? {
      items: initialInvestments,
      page: 1,
      perPage: PAGE_SIZE,
      total: initialInvestments.length,
      totalPages: Math.max(1, Math.ceil(initialInvestments.length / PAGE_SIZE)),
    },
  );
  const [loansPage, setLoansPage] = useState<CustomerTabPage<Loan>>(
    initialTabPages?.loans ?? {
      items: initialLoans.filter((loan) => loan.category !== 'LEASE'),
      page: 1,
      perPage: PAGE_SIZE,
      total: initialLoans.filter((loan) => loan.category !== 'LEASE').length,
      totalPages: 1,
    },
  );
  const [leasePage, setLeasePage] = useState<CustomerTabPage<Loan>>(
    initialTabPages?.lease ?? {
      items: initialLeaseLoans ?? initialLoans.filter((loan) => loan.category === 'LEASE'),
      page: 1,
      perPage: PAGE_SIZE,
      total: (initialLeaseLoans ?? initialLoans.filter((loan) => loan.category === 'LEASE')).length,
      totalPages: 1,
    },
  );
  const [tabLoading, setTabLoading] = useState(false);
  const [fullTabItems, setFullTabItems] = useState<{
    transactions?: Transaction[];
    investments?: Investment[];
    loans?: Loan[];
    lease?: Loan[];
  }>({});
  const [failedFullTabs, setFailedFullTabs] = useState<Partial<Record<Tab, boolean>>>({});

  const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
  const [activateDialogOpen, setActivateDialogOpen] = useState(false);
  const [freezeDialogOpen, setFreezeDialogOpen] = useState(false);
  const [unfreezeDialogOpen, setUnfreezeDialogOpen] = useState(false);
  const [freezeReasonCode, setFreezeReasonCode] =
    useState<CustomerFreezeReasonCode>('SUSPECTED_FRAUD');
  const [statusReason, setStatusReason] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [statusHistory, setStatusHistory] = useState<CustomerStatusHistoryItem[]>(
    initialStatusHistory,
  );
  const [historyLoading, setHistoryLoading] = useState(false);

  const isSuspended = user.status === 'suspended';
  const rawStatus = user.rawStatus?.toUpperCase() ?? '';
  const isFrozen =
    typeof user.isFrozen === 'boolean' ? user.isFrozen : Boolean(user.frozenByCustomer);
  const canToggleThisCustomer =
    canChangeStatus &&
    rawStatus !== 'INACTIVE' &&
    rawStatus !== 'BANNED' &&
    user.status !== 'pending';
  const canFreezeThisCustomer = canFreeze && !isFrozen;
  const canUnfreezeThisCustomer = isSuperAdmin && isFrozen;

  const transactions = fullTabItems.transactions ?? transactionsPage.items;
  const investments = fullTabItems.investments ?? investmentsPage.items;
  const nonLeaseLoans = fullTabItems.loans ?? loansPage.items;
  const leaseLoans = fullTabItems.lease ?? leasePage.items;

  const tabs = [
    { value: 'transactions' as const, label: 'Transactions', count: transactionsPage.total },
    { value: 'investments' as const, label: 'Investments', count: investmentsPage.total },
    { value: 'loans' as const, label: 'Loans', count: loansPage.total },
    { value: 'lease' as const, label: 'Lease', count: leasePage.total },
  ];

  async function handleServerPageChange(nextPage: number) {
    setPage(nextPage);
    if (!initialTabPages) return;
    setTabLoading(true);
    try {
      const customerSummary = { name: user.name, email: user.email };
      if (tab === 'transactions') {
        const next = await fetchCustomerTransactionsTabClient(user.id, customerSummary, {
          page: nextPage,
          per_page: PAGE_SIZE,
        });
        setTransactionsPage(next);
      } else if (tab === 'investments') {
        const next = await fetchCustomerInvestmentsTabClient(
          user.id,
          { id: user.id, ...customerSummary },
          { page: nextPage, per_page: PAGE_SIZE },
        );
        setInvestmentsPage(next);
      } else if (tab === 'loans') {
        const next = await fetchCustomerLoansTabClient(user.id, 'loan', customerSummary, {
          page: nextPage,
          per_page: PAGE_SIZE,
        });
        setLoansPage(next);
      } else {
        const next = await fetchCustomerLoansTabClient(user.id, 'lease', customerSummary, {
          page: nextPage,
          per_page: PAGE_SIZE,
        });
        setLeasePage(next);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to load page.');
    } finally {
      setTabLoading(false);
    }
  }

  async function handleConfirmStatusChange(action: 'ACTIVATE' | 'DEACTIVATE') {
    const trimmed = statusReason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      setStatusError('Reason must be between 10 and 1000 characters.');
      return;
    }
    setStatusSubmitting(true);
    setStatusError(null);
    try {
      await updateCustomerStatusClient(user.id, { action, reason: trimmed });
      updateUser((prev) => ({
        ...prev,
        status: action === 'ACTIVATE' ? 'active' : 'suspended',
        rawStatus: action === 'ACTIVATE' ? 'ACTIVE' : 'BLOCKED',
      }));
      if (action === 'ACTIVATE') {
        setActivateDialogOpen(false);
      } else {
        setDeactivateDialogOpen(false);
      }
      setStatusReason('');
      toast.success(action === 'ACTIVATE' ? 'Customer activated' : 'Customer deactivated');
      fetchCustomerStatusHistoryClient(user.id)
        .then(setStatusHistory)
        .catch(() => {});
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : 'Unable to update customer status.',
      );
      if (error instanceof CustomerStatusActionError && error.status === 409) {
        router.refresh();
      }
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function handleConfirmFreeze() {
    const trimmed = statusReason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      setStatusError('Reason must be between 10 and 1000 characters.');
      return;
    }
    setStatusSubmitting(true);
    setStatusError(null);
    try {
      const result = await freezeCustomerClient(user.id, {
        reason_code: freezeReasonCode,
        reason: trimmed,
      });
      updateUser((prev) => ({
        ...prev,
        isFrozen: true,
        frozenAt: result?.frozenAt ?? result?.createdAt ?? new Date().toISOString(),
        frozenBy: result?.changedByEmail ?? result?.changedBy ?? prev.frozenBy ?? null,
        frozenReason: trimmed,
      }));
      setFreezeDialogOpen(false);
      setStatusReason('');
      setFreezeReasonCode('SUSPECTED_FRAUD');
      toast.success('Customer account frozen');
      fetchCustomerStatusHistoryClient(user.id)
        .then(setStatusHistory)
        .catch(() => {});
      router.refresh();
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : 'Unable to freeze customer account.',
      );
      if (error instanceof CustomerStatusActionError && error.status === 409) {
        router.refresh();
      }
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function handleConfirmUnfreeze() {
    const trimmed = statusReason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      setStatusError('Reason must be between 10 and 1000 characters.');
      return;
    }
    setStatusSubmitting(true);
    setStatusError(null);
    try {
      await unfreezeCustomerClient(user.id, { reason: trimmed });
      updateUser((prev) => ({
        ...prev,
        isFrozen: false,
        frozenByCustomer: false,
        frozenAt: null,
        frozenBy: null,
        frozenReason: null,
      }));
      setUnfreezeDialogOpen(false);
      setStatusReason('');
      toast.success('Customer account unfrozen');
      fetchCustomerStatusHistoryClient(user.id)
        .then(setStatusHistory)
        .catch(() => {});
      router.refresh();
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : 'Unable to unfreeze customer account.',
      );
      if (error instanceof CustomerStatusActionError && error.status === 409) {
        router.refresh();
      }
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function openHistoryDialog() {
    setHistoryDialogOpen(true);
    setHistoryLoading(true);
    try {
      const latest = await fetchCustomerStatusHistoryClient(user.id);
      setStatusHistory(latest);
    } catch {
      // keep initialStatusHistory if refresh fails
    } finally {
      setHistoryLoading(false);
    }
  }

  function changeTab(next: string) {
    const nextTab = next as Tab;
    setTab(nextTab);
    setStatusFilter('all');
    setAmountFilters(DEFAULT_AMOUNT_RANGE_FILTERS);
    setSearch('');
    const currentServerPage =
      nextTab === 'transactions'
        ? transactionsPage.page
        : nextTab === 'investments'
          ? investmentsPage.page
          : nextTab === 'loans'
            ? loansPage.page
            : leasePage.page;
    setPage(initialTabPages && !fullTabItems[nextTab] ? currentServerPage : 1);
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

  const matchesAmount = useCallback(
    (amount: number) => {
      if (minAmount !== undefined && amount < minAmount) return false;
      if (maxAmount !== undefined && amount > maxAmount) return false;
      return true;
    },
    [minAmount, maxAmount],
  );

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
    [transactions, statusFilter, query, matchesAmount],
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
    [investments, statusFilter, query, matchesAmount],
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
    [loanSource, statusFilter, query, matchesAmount],
  );

  const activeServerPage =
    tab === 'transactions'
      ? transactionsPage
      : tab === 'investments'
        ? investmentsPage
        : tab === 'loans'
          ? loansPage
          : leasePage;

  const isFilteredInTab =
    statusFilter !== 'all' ||
    query.length > 0 ||
    minAmount !== undefined ||
    maxAmount !== undefined;

  const hasFullTabDataset = Boolean(fullTabItems[tab]);
  const needsFullTabFetch =
    Boolean(initialTabPages) &&
    isFilteredInTab &&
    activeServerPage.totalPages > 1 &&
    !hasFullTabDataset &&
    !failedFullTabs[tab];

  useEffect(() => {
    if (!needsFullTabFetch) return;

    const controller = new AbortController();
    const customerSummary = { name: user.name, email: user.email };

    const request =
      tab === 'transactions'
        ? fetchAllCustomerTransactionsTabClient(user.id, customerSummary, controller.signal).then(
            ({ items, truncated }) => {
              setFullTabItems((prev) => ({ ...prev, transactions: items }));
              return truncated;
            },
          )
        : tab === 'investments'
          ? fetchAllCustomerInvestmentsTabClient(
              user.id,
              { id: user.id, ...customerSummary },
              controller.signal,
            ).then(({ items, truncated }) => {
              setFullTabItems((prev) => ({ ...prev, investments: items }));
              return truncated;
            })
          : tab === 'loans'
            ? fetchAllCustomerLoansTabClient(user.id, 'loan', customerSummary, controller.signal).then(
                ({ items, truncated }) => {
                  setFullTabItems((prev) => ({ ...prev, loans: items }));
                  return truncated;
                },
              )
            : fetchAllCustomerLoansTabClient(user.id, 'lease', customerSummary, controller.signal).then(
                ({ items, truncated }) => {
                  setFullTabItems((prev) => ({ ...prev, lease: items }));
                  return truncated;
                },
              );

    request
      .then((truncated) => {
        if (truncated && !controller.signal.aborted) {
          toast.info(collectionLimitMessage('records'));
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFailedFullTabs((prev) => ({ ...prev, [tab]: true }));
        toast.error(error instanceof Error ? error.message : 'Unable to load records.');
      });

    return () => controller.abort();
  }, [needsFullTabFetch, tab, user.id, user.name, user.email]);

  const isTabBusy = tabLoading || needsFullTabFetch;

  const localRowCount =
    tab === 'transactions'
      ? filteredTransactions.length
      : tab === 'investments'
        ? filteredInvestments.length
        : filteredLoans.length;

  const useServerPaging = Boolean(initialTabPages) && !isFilteredInTab && !hasFullTabDataset;
  const activeRowCount = useServerPaging ? activeServerPage.total : localRowCount;
  const pageCount = useServerPaging
    ? activeServerPage.totalPages
    : Math.max(1, Math.ceil(localRowCount / PAGE_SIZE));
  const currentPage = useServerPaging ? activeServerPage.page : Math.min(page, pageCount);
  const rangeStart = activeRowCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, activeRowCount);

  const visibleTransactions = useServerPaging
    ? filteredTransactions
    : filteredTransactions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const visibleInvestments = useServerPaging
    ? filteredInvestments
    : filteredInvestments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const visibleLoans = useServerPaging
    ? filteredLoans
    : filteredLoans.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
                {isFrozen && (
                  <>
                    <StatusBadge tone="error">Frozen</StatusBadge>
                    {user.frozenAt && (
                      <span className="font-body text-xs font-medium text-neutral-400">
                        Frozen {formatDateTime(user.frozenAt)}
                      </span>
                    )}
                  </>
                )}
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
              canToggleStatus={canToggleThisCustomer}
              canFreeze={canFreezeThisCustomer}
              canUnfreeze={canUnfreezeThisCustomer}
              onToggleStatus={() => {
                setStatusReason('');
                setStatusError(null);
                if (isSuspended) {
                  setActivateDialogOpen(true);
                } else {
                  setDeactivateDialogOpen(true);
                }
              }}
              onFreeze={() => {
                setFreezeReasonCode('SUSPECTED_FRAUD');
                setStatusReason('');
                setStatusError(null);
                setFreezeDialogOpen(true);
              }}
              onUnfreeze={() => {
                setStatusReason('');
                setStatusError(null);
                setUnfreezeDialogOpen(true);
              }}
              onViewHistory={openHistoryDialog}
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
                  <thead className="sticky top-0 z-10 bg-cream">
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
                  <thead className="sticky top-0 z-10 bg-cream">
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
                  <thead className="sticky top-0 z-10 bg-cream">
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
                onPageChange={useServerPaging ? handleServerPageChange : setPage}
                summary={
                  isTabBusy
                    ? 'Loading…'
                    : activeRowCount > 0
                      ? `Showing ${rangeStart}–${rangeEnd} of ${activeRowCount}`
                      : undefined
                }
              />
            </div>
          </>
        )}
      </div>

      <DeactivateCustomerModal
        open={deactivateDialogOpen}
        onOpenChange={setDeactivateDialogOpen}
        customerName={user.name}
        reason={statusReason}
        onReasonChange={(value) => {
          setStatusReason(value);
          if (statusError) setStatusError(null);
        }}
        error={statusError}
        submitting={statusSubmitting}
        onConfirm={() => handleConfirmStatusChange('DEACTIVATE')}
      />

      <ActivateCustomerModal
        open={activateDialogOpen}
        onOpenChange={setActivateDialogOpen}
        customerName={user.name}
        reason={statusReason}
        onReasonChange={(value) => {
          setStatusReason(value);
          if (statusError) setStatusError(null);
        }}
        error={statusError}
        submitting={statusSubmitting}
        onConfirm={() => handleConfirmStatusChange('ACTIVATE')}
      />

      <FreezeCustomerModal
        open={freezeDialogOpen}
        onOpenChange={setFreezeDialogOpen}
        customerName={user.name}
        reasonCode={freezeReasonCode}
        onReasonCodeChange={setFreezeReasonCode}
        reason={statusReason}
        onReasonChange={(value) => {
          setStatusReason(value);
          if (statusError) setStatusError(null);
        }}
        error={statusError}
        submitting={statusSubmitting}
        onConfirm={handleConfirmFreeze}
      />

      <UnfreezeCustomerModal
        open={unfreezeDialogOpen}
        onOpenChange={setUnfreezeDialogOpen}
        customerName={user.name}
        reason={statusReason}
        onReasonChange={(value) => {
          setStatusReason(value);
          if (statusError) setStatusError(null);
        }}
        error={statusError}
        submitting={statusSubmitting}
        onConfirm={handleConfirmUnfreeze}
      />

      <Dialog open={historyDialogOpen} onOpenChange={setHistoryDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Customer status history</DialogTitle>
            <DialogDescription>
              Audit log of account freezes, unfreezes, blocks, and unblocks.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[360px] overflow-y-auto py-2">
            {historyLoading && statusHistory.length === 0 ? (
              <p className="py-6 text-center font-body text-sm text-neutral-300">
                Loading status history…
              </p>
            ) : statusHistory.length === 0 ? (
              <p className="py-6 text-center font-body text-sm text-neutral-300">
                No status changes recorded for this customer yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {statusHistory.map((item) => {
                  const actionLabel = item.action
                    ? RESTRICTION_ACTION_LABEL[item.action]
                    : `${item.oldStatus} → ${item.newStatus}`;
                  const actorLabel = item.actorType
                    ? RESTRICTION_ACTOR_LABEL[item.actorType]
                    : null;
                  const reasonCodeLabel = item.reasonCode
                    ? FREEZE_REASON_CODE_LABEL[item.reasonCode]
                    : null;

                  return (
                    <li
                      key={item.id}
                      className="rounded-lg border border-neutral-25 bg-cream-dark p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-body text-xs font-bold text-ink-strong">
                            {actionLabel}
                          </span>
                          {reasonCodeLabel && (
                            <span className="font-body text-[11px] font-medium text-neutral-400">
                              · {reasonCodeLabel}
                            </span>
                          )}
                        </div>
                        <span className="font-body text-[11px] text-neutral-300">
                          {item.changedAt ? formatDateTime(item.changedAt) : '—'}
                        </span>
                      </div>
                      <p className="mt-1 font-body text-xs text-ink-strong">{item.reason}</p>
                      <p className="mt-1 font-body text-[11px] text-neutral-300">
                        Changed by: {item.changedBy}
                        {actorLabel ? ` (${actorLabel})` : ''}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setHistoryDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export { CustomerDetailView };
