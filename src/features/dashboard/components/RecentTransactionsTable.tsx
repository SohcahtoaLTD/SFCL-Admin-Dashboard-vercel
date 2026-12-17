'use client';

import { useMemo, useState } from 'react';
import { User } from 'lucide-react';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { cn } from '@/lib/utils';
import {
  getTransactionCustomerDisplay,
  TransactionDetailSheet,
  TYPE_LABEL,
  type Transaction,
  type TransactionStatus,
} from '@/features/transactions';

const PAGE_SIZE = 10;
const MAX_TABLE_ROWS = 100;

const STATUS_DOT_CLASSES: Record<TransactionStatus, string> = {
  successful: 'bg-[#1f8d5f]',
  failed: 'bg-[#d94c41]',
  pending: 'bg-[#d9a33d]',
};

const STATUS_LABEL: Record<TransactionStatus, string> = {
  successful: 'Successful',
  failed: 'Failed',
  pending: 'Pending',
};

const STATUS_PILL_CLASSES: Record<TransactionStatus, string> = {
  successful: 'bg-[#e4f5e9] text-[#1d6a40]',
  failed: 'bg-[#fdeaea] text-[#b63a30]',
  pending: 'bg-[#fff1d6] text-[#a26704]',
};

const TABLE_GRID =
  'grid grid-cols-[minmax(0,2.6fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] items-center gap-6';

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2) || 'NA';
}

function formatAmount(transaction: Transaction) {
  const formatted = `₦${Math.abs(transaction.amount).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  return transaction.direction === 'debit' ? `-${formatted}` : formatted;
}

function formatDate(iso: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day}, ${time}`;
}

function RecentTransactionsTable({ transactions }: { transactions: Transaction[] }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const tableTransactions = useMemo(() => transactions.slice(0, MAX_TABLE_ROWS), [transactions]);
  const pageCount = Math.max(1, Math.ceil(tableTransactions.length / PAGE_SIZE));
  const visibleRows = useMemo(
    () => tableTransactions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [tableTransactions, page],
  );

  return (
    <>
      {visibleRows.length === 0 ? (
        <EmptyState
          illustration={<EmptyStateIllustration variant="transactions" />}
          heading="No recent transactions"
          description="Recent customer transactions will appear here."
          className="py-10"
        />
      ) : (
        <>
          <div aria-hidden="true" className={cn('px-0 pb-3 font-body text-[13px] leading-[150%] font-bold uppercase tracking-[0.08em] text-[#9E9791]', TABLE_GRID)}>
            <span>Customer</span>
            <span>Reference</span>
            <span>Type</span>
            <span>Amount</span>
            <span>Status</span>
            <span className="text-left">Date</span>
          </div>
          <ul className="flex flex-col">
            {visibleRows.map((transaction) => {
              const customer = getTransactionCustomerDisplay(transaction);
              return (
                <li
                  key={transaction.id}
                  tabIndex={0}
                  onClick={() => setSelected(transaction)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelected(transaction);
                    }
                  }}
                  className={cn(
                    'cursor-pointer rounded-[12px] px-0 py-3 transition-colors outline-none hover:bg-[#f3f0ed] focus-visible:bg-[#f3f0ed] focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-inset',
                    TABLE_GRID,
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-[#ded7d0] bg-[#f0edea] font-body text-[12px] font-semibold text-[#1b1a1a]">
                      {customer.hasName ? (
                        getInitials(customer.name)
                      ) : (
                        <User size={15} className="text-[#8a817b]" aria-hidden="true" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <p
                        className={cn(
                          'truncate font-body text-[15px] leading-[150%] font-semibold',
                          customer.hasName ? 'text-[#0D0B09]' : 'text-[#8a817b]',
                        )}
                      >
                        {customer.name}
                      </p>
                      {customer.subtitle ? (
                        <p className="truncate font-body text-[12px] leading-[140%] font-normal text-[#9E9791]">
                          {customer.subtitle}
                        </p>
                      ) : null}
                    </div>
                  </div>

                <span className="truncate font-body text-[13px] leading-[140%] font-normal text-[#8a817b]">
                  {transaction.reference}
                </span>

                <span className="truncate font-body text-[13px] leading-[140%] font-semibold text-[#8a817b]">
                  {TYPE_LABEL[transaction.type]}
                </span>

                <span
                  className={cn(
                    'font-numeric text-[15px] leading-[150%] font-bold tabular-nums',
                    transaction.direction === 'debit' ? 'text-[#AD2520]' : 'text-[#1f8d5f]',
                  )}
                >
                  {formatAmount(transaction)}
                </span>

                <span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-[6px] rounded-full px-2.5 py-1 font-body text-[12px] leading-[150%] font-semibold',
                      STATUS_PILL_CLASSES[transaction.status],
                    )}
                  >
                    <span aria-hidden="true" className={cn('size-[6px] rounded-full', STATUS_DOT_CLASSES[transaction.status])} />
                    {STATUS_LABEL[transaction.status]}
                  </span>
                </span>

                <span className="truncate text-left font-body text-[13px] leading-[140%] font-normal text-[#8a817b]">
                  {formatDate(transaction.date)}
                </span>
              </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            className="-mx-5 border-t border-neutral-50 px-10 pt-6 pb-1"
          />
        </>
      )}
      <TransactionDetailSheet transaction={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  );
}

export { RecentTransactionsTable };
