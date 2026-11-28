'use client';

import { useState } from 'react';
import { ListFilter } from 'lucide-react';
import {
  FilterDateRangeFields,
  FilterOptionGroup,
  FilterPanel,
  FilterTextField,
} from '@/components/ui/filter-panel';
import {
  DEFAULT_USER_FILTERS,
  type UserDateRangePreset,
  type UserFilters,
  type UserTierFilter,
} from '../hooks/useUsersTable';

const DATE_PRESETS: readonly (readonly [UserDateRangePreset, string])[] = [
  ['all', 'All time'],
  ['today', 'Today'],
  ['seven_days', 'Last 7 days'],
  ['thirty_days', 'Last 30 days'],
  ['custom', 'Custom'],
];

const TIER_OPTIONS: readonly (readonly [UserTierFilter, string])[] = [
  ['all', 'All'],
  ['Tier 1', 'Tier 1'],
  ['Tier 2', 'Tier 2'],
  ['Tier 3', 'Tier 3'],
  ['No tier', 'No tier'],
];

function sanitizeNumericInput(value: string): string {
  return value.replace(/\D/g, '');
}

interface UsersFilterPanelProps {
  filters: UserFilters;
  onApply: (filters: UserFilters) => void;
}

function UsersFilterPanel({ filters, onApply }: UsersFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<UserFilters>(filters);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(filters);
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    setDraft(DEFAULT_USER_FILTERS);
    onApply(DEFAULT_USER_FILTERS);
    setOpen(false);
  }

  const activeCount =
    (filters.dateRange !== 'all' ? 1 : 0) +
    (filters.minWallet.trim() || filters.maxWallet.trim() ? 1 : 0) +
    (filters.tier !== 'all' ? 1 : 0);

  return (
    <FilterPanel
      title="Filter customers"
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
      <FilterOptionGroup
        legend="Joined"
        value={draft.dateRange}
        options={DATE_PRESETS}
        onChange={(dateRange) => setDraft({ ...draft, dateRange })}
      />

      {draft.dateRange === 'custom' && (
        <FilterDateRangeFields
          from={draft.dateFrom}
          to={draft.dateTo}
          onChange={({ from, to }) =>
            setDraft({
              ...draft,
              ...(from !== undefined ? { dateFrom: from } : {}),
              ...(to !== undefined ? { dateTo: to } : {}),
            })
          }
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min balance (₦)"
          type="text"
          inputMode="numeric"
          placeholder="0"
          value={draft.minWallet}
          onChange={(minWallet) => setDraft({ ...draft, minWallet: sanitizeNumericInput(minWallet) })}
        />
        <FilterTextField
          label="Max balance (₦)"
          type="text"
          inputMode="numeric"
          placeholder="No limit"
          value={draft.maxWallet}
          onChange={(maxWallet) => setDraft({ ...draft, maxWallet: sanitizeNumericInput(maxWallet) })}
        />
      </div>

      <FilterOptionGroup
        legend="Tier"
        value={draft.tier}
        options={TIER_OPTIONS}
        onChange={(tier) => setDraft({ ...draft, tier })}
      />
    </FilterPanel>
  );
}

export { UsersFilterPanel };
