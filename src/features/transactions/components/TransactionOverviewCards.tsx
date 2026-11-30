import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import type { Transaction } from '../types/transaction';
import { formatCompactNaira, summarizeTransactions, type TransactionSummary } from '../utils';

function SummaryCard({
  label,
  value,
  caption,
  iconSrc,
}: {
  label: string;
  value: string;
  caption: string;
  iconSrc: string;
}) {
  return (
    <div className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4">
      <div className="flex items-center justify-between">
        <span className="font-body text-[15px] leading-[165%] font-medium text-[#0D0B09]">{label}</span>
        <Image src={iconSrc} alt="" width={35} height={35} className="size-[35px] shrink-0" />
      </div>
      <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-[#0D0B09] tabular-nums">
        {value}
      </span>
      <span className="font-body text-[13px] leading-[150%] font-normal text-[#8C847C]">{caption}</span>
    </div>
  );
}

/**
 * The 4-card "Total inflows / Total outflows / Failed / Pending transactions" overview
 * row. Shared between the Transactions page and the Users page (the Users page's
 * design reuses this same overview banner above its own customer table).
 */
function TransactionOverviewCards({
  summary,
  transactions,
}: {
  summary?: TransactionSummary;
  transactions?: Transaction[];
}) {
  const resolvedSummary = summary ?? summarizeTransactions(transactions ?? []);

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard
        label="Total inflows"
        value={String(resolvedSummary.inflowCount)}
        caption={`${formatCompactNaira(resolvedSummary.totalInflow)} received`}
        iconSrc="/total-inflows-transactions.svg"
      />
      <SummaryCard
        label="Total outflows"
        value={String(resolvedSummary.outflowCount)}
        caption={`${formatCompactNaira(resolvedSummary.totalOutflow)} sent`}
        iconSrc="/total-outflows-transactions.svg"
      />
      <SummaryCard
        label="Failed transactions"
        value={String(resolvedSummary.failedCount)}
        caption={`${formatCompactNaira(resolvedSummary.failedAmount)} not completed`}
        iconSrc="/failed-transaction.svg"
      />
      <SummaryCard
        label="Pending transactions"
        value={String(resolvedSummary.pendingCount)}
        caption={`${formatCompactNaira(resolvedSummary.pendingAmount)} awaiting confirmation`}
        iconSrc="/pending-transaction.svg"
      />
    </div>
  );
}

function TransactionOverviewCardsSkeleton() {
  return (
    <div aria-label="Loading transaction overview" className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="size-[35px] shrink-0 rounded-full" />
          </div>
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      ))}
    </div>
  );
}

export { TransactionOverviewCards, TransactionOverviewCardsSkeleton };
