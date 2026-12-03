'use client';

import { useState } from 'react';
import {
  FilterDateRangeFields,
  FilterOptionGroup,
  FilterPanel,
  FilterTextField,
  FilterTriggerButton,
} from '@/components/ui/filter-panel';
import { useFilterDraft } from '@/hooks/useFilterDraft';
import { DATE_RANGE_PRESET_OPTIONS, validateCustomDateRange } from '@/lib/filters';
import {
  DEFAULT_LOAN_ADVANCED_FILTERS,
  type LoanAdvancedFilters,
  type LoanCategoryFilter,
  type LoanStatusFilter,
} from '../hooks/useLoansTable';

export interface LoanFilters extends LoanAdvancedFilters {
  category: LoanCategoryFilter;
  status: LoanStatusFilter;
}

const DEFAULT_LOAN_FILTERS: LoanFilters = {
  ...DEFAULT_LOAN_ADVANCED_FILTERS,
  category: 'all',
  status: 'all',
};

const PRODUCT_FILTER_OPTIONS: readonly (readonly [LoanCategoryFilter, string])[] = [
  ['all', 'All'],
  ['BUSINESS', 'Business loans'],
  ['PERSONAL', 'Individuals & families'],
  ['PUBLIC_SECTOR', 'Public sector loans'],
  ['LEASE', 'Assets & energy'],
];

const STATUS_FILTER_OPTIONS: readonly (readonly [LoanStatusFilter, string])[] = [
  ['all', 'All'],
  ['UNDER_REVIEW', 'In review'],
  ['APPROVED', 'Approved'],
  ['DISBURSED', 'Active'],
  ['REJECTED', 'Declined'],
  ['CLOSED', 'Matured'],
];

function sanitizeCurrencyInput(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [integerPart, ...decimalParts] = cleaned.split('.');
  return decimalParts.length > 0 ? `${integerPart}.${decimalParts.join('')}` : integerPart;
}

interface LoansFilterPanelProps {
  filters: LoanFilters;
  onApply: (filters: LoanFilters) => void;
}

function LoansFilterPanel({ filters, onApply }: LoansFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const { draft, error, update, reset, apply } = useFilterDraft({
    applied: filters,
    open,
    defaults: DEFAULT_LOAN_FILTERS,
    onApply,
    onOpenChange: setOpen,
    validate: validateCustomDateRange,
  });

  const activeCount =
    (filters.dateRange !== 'all' ? 1 : 0) +
    (filters.minAmount.trim() || filters.maxAmount.trim() ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.status !== 'all' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter loans"
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
      onApply={apply}
      trigger={<FilterTriggerButton open={open} activeCount={activeCount} />}
    >
      <div className="space-y-4">
        <FilterOptionGroup
          legend="Date range"
          value={draft.dateRange}
          options={DATE_RANGE_PRESET_OPTIONS}
          onChange={(dateRange) =>
            update({ dateRange, ...(dateRange === 'custom' ? {} : { dateFrom: '', dateTo: '' }) })
          }
        />

        {draft.dateRange === 'custom' && (
          <FilterDateRangeFields
            from={draft.dateFrom}
            to={draft.dateTo}
            error={error}
            onChange={({ from, to }) =>
              update({
                ...(from !== undefined ? { dateFrom: from } : {}),
                ...(to !== undefined ? { dateTo: to } : {}),
              })
            }
          />
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min amount (₦)"
          type="text"
          inputMode="decimal"
          prefix="₦"
          placeholder="0.00"
          value={draft.minAmount}
          onChange={(minAmount) => update({ minAmount: sanitizeCurrencyInput(minAmount) })}
        />
        <FilterTextField
          label="Max amount (₦)"
          type="text"
          inputMode="decimal"
          prefix="₦"
          placeholder="0.00"
          value={draft.maxAmount}
          onChange={(maxAmount) => update({ maxAmount: sanitizeCurrencyInput(maxAmount) })}
        />
      </div>

      <FilterOptionGroup
        legend="Product"
        value={draft.category}
        options={PRODUCT_FILTER_OPTIONS}
        onChange={(category) => update({ category })}
      />

      <FilterOptionGroup
        legend="Status"
        value={draft.status}
        options={STATUS_FILTER_OPTIONS}
        onChange={(status) => update({ status })}
      />
    </FilterPanel>
  );
}

export { LoansFilterPanel };
