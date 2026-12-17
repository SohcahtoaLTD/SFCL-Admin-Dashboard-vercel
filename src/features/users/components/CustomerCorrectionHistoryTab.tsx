'use client';

import { useState } from 'react';
import { ArrowRight } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import {
  approveKycCorrectionClient,
  rejectKycCorrectionClient,
} from '../actions/users.client';
import { formatKycCorrectionFieldLabel } from '../mappers';
import type { KycCorrectionRecord, KycCorrectionStatus } from '../types/user';

const CORRECTION_STATUS_TONE: Record<KycCorrectionStatus, StatusTone> = {
  PENDING: 'warning',
  APPLIED: 'success',
  REJECTED: 'error',
};

const CORRECTION_STATUS_LABEL: Record<KycCorrectionStatus, string> = {
  PENDING: 'Pending',
  APPLIED: 'Applied',
  REJECTED: 'Rejected',
};

const FILTER_OPTIONS: Array<{ value: 'all' | KycCorrectionStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'REJECTED', label: 'Rejected' },
];

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function isOwnRequest(
  record: KycCorrectionRecord,
  currentStaffId?: string,
  currentStaffEmail?: string,
): boolean {
  const staffId = currentStaffId?.trim().toLowerCase();
  const staffEmail = currentStaffEmail?.trim().toLowerCase();
  if (staffId && record.requestedBy.trim().toLowerCase() === staffId) return true;
  if (staffEmail && record.requestedByEmail.trim().toLowerCase() === staffEmail) return true;
  return false;
}

export interface CustomerCorrectionHistoryTabProps {
  records: KycCorrectionRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  currentStaffId?: string;
  currentStaffEmail?: string;
  canApprove?: boolean;
  onRecordUpdated?: (updated: KycCorrectionRecord) => void;
}

export function CustomerCorrectionHistoryTab({
  records,
  loading = false,
  error = null,
  onRetry,
  currentStaffId,
  currentStaffEmail,
  canApprove = false,
  onRecordUpdated,
}: CustomerCorrectionHistoryTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | KycCorrectionStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [noteTarget, setNoteTarget] = useState<{
    id: string;
    mode: 'reject' | 'withdraw';
  } | null>(null);
  const [noteValue, setNoteValue] = useState('');

  const filtered =
    statusFilter === 'all'
      ? records
      : records.filter((record) => record.status === statusFilter);

  async function handleApprove(record: KycCorrectionRecord) {
    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      const updated = await approveKycCorrectionClient(record.id);
      onRecordUpdated?.(updated);
      setActionSuccess('Correction approved and applied to the customer profile.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to approve correction.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectOrWithdraw(
    record: KycCorrectionRecord,
    mode: 'reject' | 'withdraw',
  ) {
    const trimmed = noteValue.trim();
    if (!trimmed) {
      setActionError(
        mode === 'withdraw'
          ? 'Enter a note explaining why you are withdrawing this request.'
          : 'A rejection note is required.',
      );
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      const updated = await rejectKycCorrectionClient(record.id, trimmed);
      onRecordUpdated?.(updated);
      setNoteTarget(null);
      setNoteValue('');
      setActionSuccess(
        mode === 'withdraw' ? 'Correction request withdrawn.' : 'Correction request rejected.',
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update correction request.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-25 px-5 py-4">
        <div role="group" aria-label="Correction status" className="flex flex-wrap gap-2.5">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatusFilter(option.value)}
              aria-pressed={statusFilter === option.value}
              className={cn(
                'h-[30px] shrink-0 rounded-full border px-5 py-1 font-body text-[11px] font-bold leading-[140%]',
                statusFilter === option.value
                  ? 'border-ink-strong bg-ink-strong text-base-white'
                  : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5">
        {actionSuccess && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-success-200 bg-success-50 px-3.5 py-2.5 font-body text-xs font-medium text-success-700"
          >
            {actionSuccess}
          </p>
        )}
        {actionError && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
          >
            {actionError}
          </p>
        )}

        {loading && records.length === 0 ? (
          <p className="py-10 text-center font-body text-sm text-neutral-400">
            Loading correction history…
          </p>
        ) : error ? (
          <ErrorState
            heading="Unable to load correction history"
            description={error}
            onRetry={onRetry}
            className="min-h-[220px] py-10"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            illustration={
              <EmptyStateIllustration variant={statusFilter === 'all' ? 'transactions' : 'search'} />
            }
            heading="No correction requests found"
            description={
              statusFilter === 'all'
                ? 'Submitted customer detail corrections will appear here with their approval trail.'
                : `No ${statusFilter.toLowerCase()} correction requests for this customer.`
            }
            className="min-h-[220px] py-10"
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {filtered.map((record) => {
              const keys = Array.from(
                new Set([
                  ...Object.keys(record.newValues),
                  ...Object.keys(record.previousValues),
                ]),
              );
              const isOwn = isOwnRequest(record, currentStaffId, currentStaffEmail);
              const isBusy = busyId === record.id;
              const isNoteOpen = noteTarget?.id === record.id;
              const requesterLabel =
                record.requestedByName || record.requestedByEmail || record.requestedBy || 'Admin';

              return (
                <li
                  key={record.id}
                  className="rounded-2xl border border-neutral-50 bg-base-white p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-body text-xs font-semibold text-neutral-400">
                        Requested by{' '}
                        <span className="font-bold text-ink-strong">{requesterLabel}</span> ·{' '}
                        {formatDateTime(record.createdAt)}
                      </p>
                    </div>
                    <StatusBadge tone={CORRECTION_STATUS_TONE[record.status]}>
                      {CORRECTION_STATUS_LABEL[record.status]}
                    </StatusBadge>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 rounded-xl border border-neutral-25 bg-cream/70 px-4 py-3">
                    {keys.map((field) => (
                      <div
                        key={field}
                        className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <span className="shrink-0 font-body text-xs font-medium text-neutral-400">
                          {formatKycCorrectionFieldLabel(field)}
                        </span>
                        <span className="flex min-w-0 flex-wrap items-center gap-1.5 break-words font-body text-xs sm:justify-end">
                          <span className="break-words text-neutral-400 line-through decoration-neutral-200">
                            {record.previousValues[field]?.trim() || '—'}
                          </span>
                          <ArrowRight
                            size={14}
                            variant="Linear"
                            className="shrink-0 text-neutral-300"
                            aria-hidden="true"
                          />
                          <span className="break-words font-bold text-ink-strong">
                            {record.newValues[field]?.trim() || '—'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 break-words font-body text-xs text-neutral-500 sm:grid-cols-2">
                    <p>
                      <span className="font-semibold text-neutral-700">Reason:</span>{' '}
                      {record.reason || '—'}
                    </p>
                    <p>
                      <span className="font-semibold text-neutral-700">Evidence:</span>{' '}
                      {record.evidenceRef || '—'}
                    </p>
                  </div>

                  {record.status !== 'PENDING' && (
                    <div className="mt-3 border-t border-neutral-25 pt-3 font-body text-xs text-neutral-500">
                      <p>
                        <span className="font-semibold text-neutral-700">
                          {record.status === 'APPLIED' ? 'Approved by:' : 'Reviewed by:'}
                        </span>{' '}
                        {record.reviewedByEmail || record.reviewedBy || 'Admin'} ·{' '}
                        {formatDateTime(record.reviewedAt)}
                      </p>
                      {record.reviewNote && (
                        <p className="mt-1">
                          <span className="font-semibold text-neutral-700">Review note:</span>{' '}
                          {record.reviewNote}
                        </p>
                      )}
                    </div>
                  )}

                  {record.status === 'PENDING' && isNoteOpen && noteTarget && (
                    <div className="mt-3 rounded-xl border border-neutral-50 bg-cream/60 p-3.5">
                      <label
                        htmlFor={`history-note-${record.id}`}
                        className="block font-body text-xs font-bold text-ink-strong"
                      >
                        {noteTarget.mode === 'withdraw'
                          ? 'Withdrawal note (required)'
                          : 'Rejection note (required)'}
                      </label>
                      <textarea
                        id={`history-note-${record.id}`}
                        rows={2}
                        value={noteValue}
                        onChange={(event) => setNoteValue(event.target.value)}
                        disabled={isBusy}
                        placeholder="Add a note for the audit trail…"
                        className="mt-1.5 w-full resize-none rounded-lg border border-neutral-50 bg-base-white px-3 py-2 font-body text-xs text-ink-strong placeholder:text-neutral-300 focus-visible:border-brand-primary focus-visible:ring-2 focus-visible:ring-brand-primary/20 focus-visible:outline-none"
                      />
                      <div className="mt-2.5 flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="white"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setNoteTarget(null);
                            setNoteValue('');
                            setActionError(null);
                          }}
                          className="rounded-full px-4"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          loading={isBusy}
                          onClick={() => void handleRejectOrWithdraw(record, noteTarget.mode)}
                          className="rounded-full px-4 font-bold"
                        >
                          {noteTarget.mode === 'withdraw' ? 'Confirm withdraw' : 'Confirm reject'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {record.status === 'PENDING' && !isNoteOpen && (
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-neutral-25 pt-3">
                      {isOwn ? (
                        <>
                          <span className="mr-auto font-body text-xs text-neutral-400">
                            Requested by you — another admin must approve
                          </span>
                          <Button
                            type="button"
                            variant="white"
                            size="sm"
                            disabled={Boolean(busyId)}
                            onClick={() => {
                              setActionError(null);
                              setNoteValue('');
                              setNoteTarget({ id: record.id, mode: 'withdraw' });
                            }}
                            className="h-9 rounded-full px-4 font-bold"
                          >
                            Withdraw
                          </Button>
                        </>
                      ) : canApprove ? (
                        <>
                          <Button
                            type="button"
                            variant="white"
                            size="sm"
                            disabled={Boolean(busyId)}
                            onClick={() => {
                              setActionError(null);
                              setNoteValue('');
                              setNoteTarget({ id: record.id, mode: 'reject' });
                            }}
                            className="h-9 rounded-full px-4 font-bold"
                          >
                            Reject
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            loading={isBusy}
                            disabled={Boolean(busyId) && !isBusy}
                            onClick={() => void handleApprove(record)}
                            className="h-9 rounded-full px-4 font-bold"
                          >
                            Approve and apply
                          </Button>
                        </>
                      ) : (
                        <span className="font-body text-xs text-neutral-400">
                          Awaiting approval from a KYC approver
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
