'use client';

import Image from 'next/image';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DetailAmount,
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Investment } from '../types/investment';
import { formatNaira, getInvestmentStatusBucket, getRepaymentSchedule } from '../utils';
import {
  getProductIconSrc,
  INVESTMENT_STATUS_LABEL,
  INVESTMENT_STATUS_TONE,
} from './InvestmentsView';

interface InvestmentDetailSheetProps {
  investment: Investment | null;
  onOpenChange: (open: boolean) => void;
}

function InvestmentDetailSheet({ investment: selected, onOpenChange }: InvestmentDetailSheetProps) {
  const investment = useRetainedValue(selected);

  if (!investment) return null;

  const interest = investment.interest;
  const schedule = getRepaymentSchedule(investment);

  return (
    <DetailSheet open={selected !== null} onOpenChange={onOpenChange}>
      <DetailSheetHeader
        icon={<Image src={getProductIconSrc(investment.product)} alt="" width={20} height={20} />}
        title={investment.product}
        badge={
          <StatusBadge tone={INVESTMENT_STATUS_TONE[getInvestmentStatusBucket(investment)]}>
            {INVESTMENT_STATUS_LABEL[getInvestmentStatusBucket(investment)]}
          </StatusBadge>
        }
        subtitle={investment.reference}
        closeLabel="Close investment details"
      />

      <DetailSheetBody>
        <DetailAmount label="Subscription amount" amount={investment.amount} />

        <DetailCard>
          <DetailRow label="Customer" value={investment.customerName} />
          <DetailRow label="Email" value={investment.customerEmail} />
          <DetailRow label="Interest rate" value={investment.rate} />
          <DetailRow label="Tenor" value={investment.tenorName} />
          <DetailRow label="Start date" value={investment.startDate} />
          <DetailRow label="Maturity date" value={investment.maturity} />
          {interest && (
            <>
              <DetailRow
                label="Expected interest"
                value={formatNaira(interest.projectedNetInterestAtMaturity)}
              />
              <DetailRow
                label="Payout at maturity"
                value={formatNaira(interest.projectedNetValueAtMaturity)}
              />
            </>
          )}
        </DetailCard>

        {schedule.length > 0 && (
          <section className="flex flex-col gap-3">
            <h3 className="font-body text-xs leading-[150%] font-bold uppercase tracking-wide text-neutral-400">
              Payout schedule
            </h3>
            <ul className="flex flex-col">
              {schedule.map((installment) => (
                <li
                  key={installment.date}
                  className="flex items-center gap-3 border-b border-neutral-25 py-3 last:border-b-0"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full',
                      installment.paid
                        ? 'bg-success-50 text-success-600'
                        : 'border border-neutral-50 bg-transparent',
                    )}
                  >
                    {installment.paid && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="font-body text-sm leading-[150%] text-ink-strong">{installment.date}</span>
                  <span className="flex-1" />
                  <span className="font-body text-sm leading-[150%] text-neutral-400">
                    {installment.paid
                      ? 'Paid'
                      : investment.status === 'ended'
                        ? 'Cancelled'
                        : 'Upcoming'}
                  </span>
                  <span className="font-body text-sm leading-[150%] font-bold text-ink-strong">
                    {formatNaira(installment.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </DetailSheetBody>
    </DetailSheet>
  );
}

export { InvestmentDetailSheet };
