'use client';

import { useState } from 'react';
import {
  FilterDateRangeFields,
  FilterOptionGroup,
  FilterPanel,
  FilterTriggerButton,
} from '@/components/ui/filter-panel';
import { useFilterDraft } from '@/hooks/useFilterDraft';
import { DATE_RANGE_PRESET_OPTIONS, validateCustomDateRange } from '@/lib/filters';
import {
  DEFAULT_INVESTMENT_FILTERS,
  type InvestmentFilters,
  type InvestmentTenorFilter,
} from '../types/investment';

export { DEFAULT_INVESTMENT_FILTERS, type InvestmentFilters };

const PRODUCT_OPTIONS: readonly (readonly [string, string])[] = [
  ['all', 'All'],
  ['Save Wise', 'Save Wise'],
  ['Save My Rent', 'Save My Rent'],
  ['Fixed Fund Placement', 'Fixed Fund Placement'],
  ['Kiddies Piggy Save', 'Kiddies Piggy Save'],
];

const TENOR_OPTIONS: readonly (readonly [InvestmentTenorFilter, string])[] = [
  ['all', 'All'],
  ['90', '90 days'],
  ['180', '180 days'],
  ['270', '270 days'],
  ['365', '365 days'],
];

interface InvestmentsFilterPanelProps {
  filters: InvestmentFilters;
  onApply: (filters: InvestmentFilters) => void;
  /** Product names present in the current dataset; falls back to defaults when omitted. */
  products?: readonly string[];
}

function InvestmentsFilterPanel({ filters, onApply, products }: InvestmentsFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const productOptions: readonly (readonly [string, string])[] =
    products && products.length > 0
      ? [['all', 'All'], ...products.map((name) => [name, name] as const)]
      : PRODUCT_OPTIONS;
  const { draft, error, update, reset, apply } = useFilterDraft({
    applied: filters,
    open,
    defaults: DEFAULT_INVESTMENT_FILTERS,
    onApply,
    onOpenChange: setOpen,
    validate: validateCustomDateRange,
  });

  const activeCount =
    (filters.dateRange !== 'all' ? 1 : 0) +
    (filters.product !== 'all' ? 1 : 0) +
    (filters.tenor !== 'all' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter investments"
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

      <FilterOptionGroup
        legend="Product"
        value={draft.product}
        options={productOptions}
        onChange={(product) => update({ product })}
      />

      <FilterOptionGroup
        legend="Tenor"
        value={draft.tenor}
        options={TENOR_OPTIONS}
        onChange={(tenor) => update({ tenor })}
      />
    </FilterPanel>
  );
}

export { InvestmentsFilterPanel };
