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
  activeFilterCount,
  DEFAULT_TRANSACTION_FILTERS,
  type DateRangePreset,
  type TransactionFilters,
} from '../types/filters';
import { CHANNEL_LABEL, TYPE_LABEL } from '../utils';
import type { TransactionChannel, TransactionType } from '../types/transaction';

const DATE_PRESETS: readonly (readonly [DateRangePreset, string])[] = [
  ['all', 'All time'],
  ['today', 'Today'],
  ['seven_days', 'Last 7 days'],
  ['thirty_days', 'Last 30 days'],
  ['custom', 'Custom'],
];

const TYPE_OPTIONS: readonly (readonly ['all' | TransactionType, string])[] = [
  ['all', 'All'],
  ...(['transfer', 'airtime', 'data', 'electricity', 'cable_tv', 'investment', 'loan'] as const).map(
    (type) => [type, TYPE_LABEL[type]] as const,
  ),
];

const CHANNEL_OPTIONS: readonly (readonly ['all' | TransactionChannel, string])[] = [
  ['all', 'All'],
  ...(['mobile', 'web'] as const).map((channel) => [channel, CHANNEL_LABEL[channel]] as const),
];

interface TransactionFilterPanelProps {
  filters: TransactionFilters;
  onApply: (filters: TransactionFilters) => void;
}

function TransactionFilterPanel({ filters, onApply }: TransactionFilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TransactionFilters>(filters);
  const count = activeFilterCount(filters);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(filters);
    setOpen(next);
  }

  function handleApply() {
    onApply(draft);
    setOpen(false);
  }

  function handleReset() {
    setDraft(DEFAULT_TRANSACTION_FILTERS);
    onApply(DEFAULT_TRANSACTION_FILTERS);
    setOpen(false);
  }

  return (
    <FilterPanel
      title="Filter transaction"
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
          {count > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary-500 font-body text-[11px] font-bold text-white">
              {count}
            </span>
          )}
        </button>
      }
    >
      <FilterOptionGroup
        legend="Date range"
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

      <FilterOptionGroup
        legend="Transaction type"
        value={draft.type}
        options={TYPE_OPTIONS}
        onChange={(type) => setDraft({ ...draft, type })}
      />

      <FilterOptionGroup
        legend="Channel"
        value={draft.channel}
        options={CHANNEL_OPTIONS}
        onChange={(channel) => setDraft({ ...draft, channel })}
      />

      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min amount (₦)"
          type="number"
          min={0}
          placeholder="0"
          value={draft.amountMin}
          onChange={(amountMin) => setDraft({ ...draft, amountMin })}
        />
        <FilterTextField
          label="Max amount (₦)"
          type="number"
          min={0}
          placeholder="No limit"
          value={draft.amountMax}
          onChange={(amountMax) => setDraft({ ...draft, amountMax })}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min risk score"
          type="number"
          min={0}
          max={100}
          placeholder="0"
          value={draft.riskMin}
          onChange={(riskMin) => setDraft({ ...draft, riskMin })}
        />
        <FilterTextField
          label="Max risk score"
          type="number"
          min={0}
          max={100}
          placeholder="100"
          value={draft.riskMax}
          onChange={(riskMax) => setDraft({ ...draft, riskMax })}
        />
      </div>
    </FilterPanel>
  );
}

export { TransactionFilterPanel };
