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
import { cn } from '@/lib/utils';
import {
  AUDIT_DATE_RANGE_OPTIONS,
  KNOWN_AUDIT_SERVICES,
  MAX_AUDIT_EVENTS_RANGE_DAYS,
  countActiveAuditEventFilters,
  isUuidString,
  validateAuditDateWindow,
} from '../mappers';
import {
  DEFAULT_AUDIT_EVENTS_FILTERS,
  type AuditEventsUiFilters,
} from '../types/audit-trail';

interface AuditTrailFilterPanelProps {
  filters: AuditEventsUiFilters;
  onApply: (filters: AuditEventsUiFilters) => void;
}

const OWNER_MISMATCH_OPTIONS: readonly (readonly ['all' | 'mismatch', string])[] = [
  ['all', 'All responses'],
  ['mismatch', 'Owner mismatch only'],
];

function validateDraft(draft: AuditEventsUiFilters): string | null {
  if (draft.dateRange === 'custom') {
    const dateError = validateAuditDateWindow(
      draft.dateFrom,
      draft.dateTo,
      MAX_AUDIT_EVENTS_RANGE_DAYS,
    );
    if (dateError) return dateError;
  }

  if (draft.actorId.trim() && !isUuidString(draft.actorId)) {
    return 'Actor ID must be a valid UUID.';
  }

  if (draft.statusCode.trim()) {
    const code = Number(draft.statusCode.trim());
    if (!Number.isInteger(code) || code < 100 || code > 599) {
      return 'Status code must be between 100 and 599.';
    }
  }

  return null;
}

export function AuditTrailFilterPanel({ filters, onApply }: AuditTrailFilterPanelProps) {
  const [open, setOpen] = useState(false);

  const { draft, error, update, reset, apply } = useFilterDraft({
    applied: filters,
    open,
    defaults: DEFAULT_AUDIT_EVENTS_FILTERS,
    onApply,
    onOpenChange: setOpen,
    validate: validateDraft,
  });

  const activeCount = countActiveAuditEventFilters(filters);

  return (
    <FilterPanel
      title="Filter audit events"
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
      onApply={apply}
      trigger={
        <FilterTriggerButton
          open={open}
          activeCount={activeCount}
          aria-label={
            activeCount > 0 ? `Filter (${activeCount} active)` : 'Filter'
          }
        />
      }
    >
      <FilterOptionGroup
        legend="Date window (max 31 days)"
        value={draft.dateRange}
        options={AUDIT_DATE_RANGE_OPTIONS}
        onChange={(dateRange) =>
          update({
            dateRange,
            ...(dateRange === 'custom' ? {} : { dateFrom: '', dateTo: '' }),
          })
        }
      />

      {draft.dateRange === 'custom' ? (
        <FilterDateRangeFields
          from={draft.dateFrom}
          to={draft.dateTo}
          error={error || undefined}
          onChange={(range) =>
            update({
              ...(range.from !== undefined ? { dateFrom: range.from } : {}),
              ...(range.to !== undefined ? { dateTo: range.to } : {}),
            })
          }
        />
      ) : null}

      <div className="space-y-2.5">
        <FilterTextField
          label="Service"
          placeholder="e.g. transactions-service"
          value={draft.service}
          onChange={(service) => update({ service })}
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick service suggestions">
          {KNOWN_AUDIT_SERVICES.map((svc) => {
            const active = draft.service.trim().toLowerCase() === svc;
            return (
              <button
                key={svc}
                type="button"
                aria-pressed={active}
                onClick={() => update({ service: active ? '' : svc })}
                className={cn(
                  'inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full border px-3 font-body text-xs leading-none font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary-500',
                  active
                    ? 'border-primary-500 bg-primary-50 text-primary-700'
                    : 'border-neutral-50 bg-base-white text-neutral-600 hover:bg-cream-dark hover:text-ink-strong',
                )}
              >
                {svc}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FilterTextField
          label="Action"
          placeholder="e.g. TransferFunds"
          value={draft.action}
          onChange={(action) => update({ action })}
        />
        <FilterTextField
          label="Status code"
          type="number"
          inputMode="numeric"
          min={100}
          max={599}
          placeholder="100–599"
          value={draft.statusCode}
          onChange={(statusCode) => update({ statusCode })}
        />
      </div>

      <FilterTextField
        label="Route pattern (exact match)"
        placeholder="e.g. /api/accounts/:id"
        value={draft.route}
        onChange={(route) => update({ route })}
      />

      <FilterTextField
        label="Actor ID (UUID)"
        placeholder="e.g. 8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f"
        value={draft.actorId}
        onChange={(actorId) => update({ actorId })}
      />

      <FilterTextField
        label="Target ID"
        placeholder="Record ID acted on"
        value={draft.targetId}
        onChange={(targetId) => update({ targetId })}
      />

      <FilterTextField
        label="Correlation ID"
        placeholder="Links gateway and downstream events"
        value={draft.correlationId}
        onChange={(correlationId) => update({ correlationId })}
      />

      <FilterOptionGroup
        legend="Data-leak signal"
        value={draft.ownerMismatchOnly ? 'mismatch' : 'all'}
        options={OWNER_MISMATCH_OPTIONS}
        onChange={(choice) => update({ ownerMismatchOnly: choice === 'mismatch' })}
      />

      {error && draft.dateRange !== 'custom' ? (
        <p role="alert" className="font-body text-sm font-medium text-error-600">
          {error}
        </p>
      ) : null}
    </FilterPanel>
  );
}
