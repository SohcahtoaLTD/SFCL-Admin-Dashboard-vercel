'use client';

import { Clock } from 'lucide-react';
import dynamic from 'next/dynamic';
import { DirectionBadge } from '@/components/ui/direction-badge';
import {
  DetailAmount,
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import type { Transaction, TransactionStatus } from '../types/transaction';
import { formatDisplayDate } from '../utils';

// The animation player is large and only needed once a transaction is opened.
const DotLottieReact = dynamic(
  () =>
    import('@lottiefiles/dotlottie-react').then(
      (module) => module.DotLottieReact,
      // The animation is decorative: a failed download must not break the sheet.
      () => () => null,
    ),
  { ssr: false, loading: () => <span aria-hidden="true" className="block size-6" /> },
);

const STATUS_LABEL: Record<TransactionStatus, string> = {
  successful: 'Successful',
  pending: 'Pending',
  failed: 'Failed',
};

const STATUS_LOTTIE: Partial<Record<TransactionStatus, string>> = {
  successful: '/success-status.lottie',
  failed: '/error-status.lottie',
};

function StatusIcon({ status }: { status: TransactionStatus }) {
  const lottieSrc = STATUS_LOTTIE[status];

  if (lottieSrc) {
    return <DotLottieReact src={lottieSrc} autoplay loop className="size-6" />;
  }

  return (
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center rounded-full bg-warning-500 text-white"
    >
      <Clock size={12} strokeWidth={3} />
    </span>
  );
}

interface TransactionDetailSheetProps {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
}

function TransactionDetailSheet({ transaction: selected, onOpenChange }: TransactionDetailSheetProps) {
  const transaction = useRetainedValue(selected);

  if (!transaction) return null;

  const isDebit = transaction.direction === 'debit';

  return (
    <DetailSheet open={selected !== null} onOpenChange={onOpenChange}>
      <DetailSheetHeader title="Transaction details" closeLabel="Close transaction details" />

      <DetailSheetBody className="gap-6">
        <div className="flex items-center gap-3">
          <DirectionBadge direction={transaction.direction} iconSize={24} className="size-[60px]" />
          <div className="min-w-0">
            <p className="font-body text-base leading-[140%] font-bold text-ink-strong [overflow-wrap:anywhere]">
              {transaction.narration}
            </p>
            <p className="mt-0.5 font-body text-[13px] leading-[140%] text-[#8C847C]">{isDebit ? 'Debit' : 'Credit'}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <DetailAmount amount={transaction.amount} />
          <div className="flex items-center gap-2">
            <StatusIcon status={transaction.status} />
            <span className="font-body text-[15px] leading-[150%] font-medium text-ink-strong">
              {STATUS_LABEL[transaction.status]}
            </span>
          </div>
        </div>

        <DetailCard>
          <DetailRow label="Customer" value={transaction.customerName} />
          <DetailRow label="Reference" value={transaction.reference} copyValue={transaction.reference} />
          <DetailRow label="Session ID" value={transaction.id} copyValue={transaction.id} />
          <DetailRow label="Email" value={transaction.customerEmail} />
          <DetailRow label="Direction" value={isDebit ? 'Outflow' : 'Inflow'} />
          <DetailRow label="Date" value={formatDisplayDate(transaction.date)} />
          <DetailRow label="Beneficiary Name" value={transaction.beneficiary?.name ?? '—'} />
          <DetailRow label="Fee" value={`₦${transaction.fee.toLocaleString('en-NG')}`} />
        </DetailCard>
      </DetailSheetBody>
    </DetailSheet>
  );
}

export { TransactionDetailSheet };
