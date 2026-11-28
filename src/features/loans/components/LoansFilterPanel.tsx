'use client';

import { useState } from 'react';
import { Sort } from 'iconsax-reactjs';
import {
  FilterOptionGroup,
  FilterPanel,
} from '@/components/ui/filter-panel';
import type { LoanCategoryFilter, LoanStatusFilter } from '../hooks/useLoansTable';

export interface LoanFilters {
  category: LoanCategoryFilter;
  status: LoanStatusFilter;
}

const CATEGORY_FILTER_OPTIONS: readonly (readonly [LoanCategoryFilter, string])[] = [
  ['all', 'All'],
  ['BUSINESS', 'SMEs/Businesses'],
  ['PERSONAL', 'Personal'],
  ['LEASE', 'Lease'],
  ['PUBLIC_SECTOR', 'Public sector loans'],
];

const STATUS_FILTER_OPTIONS: readonly (readonly [LoanStatusFilter, string])[] = [
  ['all', 'All'],
  ['UNDER_REVIEW', 'In review'],
  ['APPROVED', 'Approved'],
  ['DISBURSED', 'Active'],
  ['REJECTED', 'Declined'],
  ['CLOSED', 'Matured'],
];

interface LoansFilterPanelProps {
  category: LoanCategoryFilter;
  status: LoanStatusFilter;
  onApply: (filters: LoanFilters) => void;
}

function LoansFilterPanel({ category, status, onApply }: LoansFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LoanFilters>({ category, status });

  function handleOpenChange(next: boolean) {
    if (next) setDraft({ category, status });
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    const reset: LoanFilters = { category: 'all', status: 'all' };
    setDraft(reset);
    onApply(reset);
    setOpen(false);
  }

  const activeCount = (category !== 'all' ? 1 : 0) + (status !== 'all' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter loans"
      open={open}
      onOpenChange={handleOpenChange}
      onReset={handleReset}
      onApply={handleApply}
      trigger={
        <button
          type="button"
          className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-base-white px-4 font-body text-sm font-bold text-ink-strong transition-colors focus-visible:outline-3 focus-visible:outline-primary-500 ${open ? 'border-primary-500' : 'border-neutral-50 hover:bg-cream-dark'}`}
        >
          <Sort size={18} variant="Broken" aria-hidden="true" />
          Filter
          {activeCount > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary-500 font-body text-[11px] font-bold text-base-white">
              {activeCount}
            </span>
          )}
        </button>
      }
    >
      <FilterOptionGroup
        legend="Loan type"
        value={draft.category}
        options={CATEGORY_FILTER_OPTIONS}
        onChange={(nextCategory) => setDraft({ ...draft, category: nextCategory })}
      />

      <FilterOptionGroup
        legend="Status"
        value={draft.status}
        options={STATUS_FILTER_OPTIONS}
        onChange={(nextStatus) => setDraft({ ...draft, status: nextStatus })}
      />
    </FilterPanel>
  );
}

export { LoansFilterPanel };
