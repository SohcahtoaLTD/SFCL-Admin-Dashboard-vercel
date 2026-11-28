'use client';

import { useState } from 'react';
import { ListFilter } from 'lucide-react';
import { FilterPanel } from '@/components/ui/filter-panel';
import { Input } from '@/components/ui/input';
import {
  DEFAULT_INVESTMENT_FILTERS,
  type InvestmentFilters,
} from '../types/investment';
import { parseOptionalFilterNumber } from '../utils';

export { DEFAULT_INVESTMENT_FILTERS, type InvestmentFilters };

interface InvestmentsFilterPanelProps {
  filters: InvestmentFilters;
  onApply: (filters: InvestmentFilters) => void;
}

function InvestmentsFilterPanel({ filters, onApply }: InvestmentsFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<InvestmentFilters>(filters);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(filters);
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    setDraft(DEFAULT_INVESTMENT_FILTERS);
    onApply(DEFAULT_INVESTMENT_FILTERS);
    setOpen(false);
  }

  const activeCount =
    (parseOptionalFilterNumber(filters.subscriptionAmount) !== undefined ? 1 : 0) +
    (parseOptionalFilterNumber(filters.accruedInterest) !== undefined ? 1 : 0);

  return (
    <FilterPanel
      title="Filter investments"
      open={open}
      onOpenChange={handleOpenChange}
      onReset={handleReset}
      onApply={handleApply}
      trigger={
        <button
          type="button"
          className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3.5 font-body text-sm font-bold text-ink-strong transition-colors focus-visible:outline-3 focus-visible:outline-primary-500 ${open ? 'border-primary-500' : 'border-neutral-50 hover:bg-cream-dark'}`}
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
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-xs font-semibold text-[#7A7168]">
            Subscription amount (₦)
          </span>
          <Input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="Exact amount, e.g. 500000"
            value={draft.subscriptionAmount}
            onChange={(event) =>
              setDraft({ ...draft, subscriptionAmount: event.target.value })
            }
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-xs font-semibold text-[#7A7168]">
            Accrued interest (₦)
          </span>
          <Input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="Exact interest, e.g. 3150.68"
            value={draft.accruedInterest}
            onChange={(event) =>
              setDraft({ ...draft, accruedInterest: event.target.value })
            }
          />
        </label>
      </div>
    </FilterPanel>
  );
}

export { InvestmentsFilterPanel };
