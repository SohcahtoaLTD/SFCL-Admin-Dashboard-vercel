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
  activeFilterCount,
  DEFAULT_TRANSACTION_FILTERS,
  type TransactionFilters,
} from '../types/filters';
import { CHANNEL_LABEL, TYPE_LABEL } from '../utils';
import type { TransactionChannel, TransactionStatus, TransactionType } from '../types/transaction';

const TYPE_OPTIONS: readonly (readonly ['all' | TransactionType, string])[] = [
  ['all', 'All'],
  ...(['transfer', 'airtime', 'data', 'electricity', 'cable_tv', 'investment', 'loan'] as const).map(
    (type) => [type, TYPE_LABEL[type]] as const,
  ),
];

const STATUS_OPTIONS: readonly (readonly ['all' | TransactionStatus, string])[] = [
  ['all', 'All'],
  ['successful', 'Success'],
  ['pending', 'Pending'],
  ['failed', 'Failure'],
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
  const { draft, error, update, reset, apply } = useFilterDraft({
    applied: filters,
    open,
    defaults: DEFAULT_TRANSACTION_FILTERS,
    onApply,
    onOpenChange: setOpen,
    validate: validateCustomDateRange,
  });
  const count = activeFilterCount(filters);

  return (
    <FilterPanel
      title="Filter transactions"
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
      onApply={apply}
      trigger={<FilterTriggerButton open={open} activeCount={count} />}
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
        legend="Transaction type"
        value={draft.type}
        options={TYPE_OPTIONS}
        onChange={(type) => update({ type })}
      />

      <FilterOptionGroup
        legend="Status"
        value={draft.status}
        options={STATUS_OPTIONS}
        onChange={(status) => update({ status })}
      />

      <FilterOptionGroup
        legend="Channel"
        value={draft.channel}
        options={CHANNEL_OPTIONS}
        onChange={(channel) => update({ channel })}
      />

      <div className="grid grid-cols-2 gap-3">
        <FilterTextField
          label="Min amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          prefix="₦"
          placeholder="0.00"
          value={draft.amountMin}
          onChange={(amountMin) => update({ amountMin })}
        />
        <FilterTextField
          label="Max amount (₦)"
          type="number"
          inputMode="decimal"
          min={0}
          prefix="₦"
          placeholder="0.00"
          value={draft.amountMax}
          onChange={(amountMax) => update({ amountMax })}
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
          onChange={(riskMin) => update({ riskMin })}
        />
        <FilterTextField
          label="Max risk score"
          type="number"
          min={0}
          max={100}
          placeholder="100"
          value={draft.riskMax}
          onChange={(riskMax) => update({ riskMax })}
        />
      </div>
    </FilterPanel>
  );
}

export { TransactionFilterPanel };
