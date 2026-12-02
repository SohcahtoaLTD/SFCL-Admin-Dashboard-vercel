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
  DEFAULT_USER_FILTERS,
  type UserFilters,
  type UserTierFilter,
} from '../hooks/useUsersTable';

const TIER_OPTIONS: readonly (readonly [UserTierFilter, string])[] = [
  ['all', 'All'],
  ['Tier 1', 'Tier 1'],
  ['Tier 2', 'Tier 2'],
  ['Tier 3', 'Tier 3'],
  ['No tier', 'No tier'],
];

function sanitizeCurrencyInput(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [integerPart, ...decimalParts] = cleaned.split('.');
  return decimalParts.length > 0 ? `${integerPart}.${decimalParts.join('')}` : integerPart;
}

interface UsersFilterPanelProps {
  filters: UserFilters;
  onApply: (filters: UserFilters) => void;
}

function UsersFilterPanel({ filters, onApply }: UsersFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const { draft, error, update, reset, apply } = useFilterDraft({
    applied: filters,
    open,
    defaults: DEFAULT_USER_FILTERS,
    onApply,
    onOpenChange: setOpen,
    validate: validateCustomDateRange,
  });

  const activeCount =
    (filters.dateRange !== 'all' ? 1 : 0) +
    (filters.minWallet.trim() || filters.maxWallet.trim() ? 1 : 0) +
    (filters.tier !== 'all' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter customers"
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
      onApply={apply}
      trigger={<FilterTriggerButton open={open} activeCount={activeCount} />}
    >
      <div className="space-y-4">
        <FilterOptionGroup
          legend="Joined"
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
          label="Min balance (₦)"
          type="text"
          inputMode="decimal"
          prefix="₦"
          placeholder="0.00"
          value={draft.minWallet}
          onChange={(minWallet) => update({ minWallet: sanitizeCurrencyInput(minWallet) })}
        />
        <FilterTextField
          label="Max balance (₦)"
          type="text"
          inputMode="decimal"
          prefix="₦"
          placeholder="0.00"
          value={draft.maxWallet}
          onChange={(maxWallet) => update({ maxWallet: sanitizeCurrencyInput(maxWallet) })}
        />
      </div>

      <FilterOptionGroup
        legend="Tier"
        value={draft.tier}
        options={TIER_OPTIONS}
        onChange={(tier) => update({ tier })}
      />
    </FilterPanel>
  );
}

export { UsersFilterPanel };
