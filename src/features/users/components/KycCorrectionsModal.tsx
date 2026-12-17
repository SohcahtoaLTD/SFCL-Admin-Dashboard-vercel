'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  approveKycCorrectionClient,
  fetchPendingKycCorrectionsClient,
  rejectKycCorrectionClient,
} from '../actions/users.client';
import { formatKycCorrectionFieldLabel } from '../mappers';
import type { KycCorrectionRecord } from '../types/user';

export interface KycCorrectionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialCorrections?: KycCorrectionRecord[];
  currentStaffId?: string;
  currentStaffEmail?: string;
  canApprove?: boolean;
  onCountChange?: (pendingCount: number) => void;
  onActionComplete?: () => void;
}

function formatCorrectionTimestamp(iso: string): string {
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

function isOwnCorrectionRequest(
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

/**
 * The list endpoint returns no customer names; the dashboard looks them up on the server.
 * Keep those names when the queue is refetched in the browser.
 */
export function keepKnownCustomerNames(
  fetched: KycCorrectionRecord[],
  known: KycCorrectionRecord[],
): KycCorrectionRecord[] {
  const names = new Map<string, string>();
  for (const item of known) {
    if (item.customerName) names.set(item.userId, item.customerName);
  }
  return fetched.map((item) =>
    item.customerName || !names.has(item.userId)
      ? item
      : { ...item, customerName: names.get(item.userId) },
  );
}

function getCorrectionChangedFields(
  record: KycCorrectionRecord,
): Array<{ field: string; label: string; oldValue: string; newValue: string }> {
  const keys = Array.from(
    new Set([...Object.keys(record.newValues), ...Object.keys(record.previousValues)]),
  );
  return keys.map((field) => ({
    field,
    label: formatKycCorrectionFieldLabel(field),
    oldValue: record.previousValues[field]?.trim() || '—',
    newValue: record.newValues[field]?.trim() || '—',
  }));
}

export function KycCorrectionsModal({
  open,
  onOpenChange,
  initialCorrections,
  currentStaffId,
  currentStaffEmail,
  canApprove = false,
  onCountChange,
  onActionComplete,
}: KycCorrectionsModalProps) {
  const [items, setItems] = useState<KycCorrectionRecord[]>(initialCorrections ?? []);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeNoteTarget, setActiveNoteTarget] = useState<{
    id: string;
    mode: 'approve' | 'reject' | 'withdraw';
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const loadQueue = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const fetched = await fetchPendingKycCorrectionsClient(signal);
        setItems((prev) => keepKnownCustomerNames(fetched, prev));
        onCountChange?.(fetched.length);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load pending KYC corrections.',
        );
      } finally {
        setLoading(false);
      }
    },
    [onCountChange],
  );

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let active = true;
    void fetchPendingKycCorrectionsClient(controller.signal)
      .then((fetched) => {
        if (!active) return;
        setItems((prev) => keepKnownCustomerNames(fetched, prev));
        setLoadError(null);
        onCountChange?.(fetched.length);
      })
      .catch((error) => {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load pending KYC corrections.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, onCountChange]);

  async function handleApprove(record: KycCorrectionRecord, note?: string) {
    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      await approveKycCorrectionClient(record.id, note);
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== record.id);
        onCountChange?.(next.length);
        return next;
      });
      setActiveNoteTarget(null);
      setNoteInput('');
      setActionSuccess('Correction approved and applied to the customer profile.');
      onActionComplete?.();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to approve this correction.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectOrWithdraw(
    record: KycCorrectionRecord,
    mode: 'reject' | 'withdraw',
  ) {
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setActionError(
        mode === 'withdraw'
          ? 'Enter a short note explaining why you are withdrawing this request.'
          : 'A rejection note is required.',
      );
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      await rejectKycCorrectionClient(record.id, trimmed);
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== record.id);
        onCountChange?.(next.length);
        return next;
      });
      setActiveNoteTarget(null);
      setNoteInput('');
      setActionSuccess(
        mode === 'withdraw'
          ? 'Correction request withdrawn.'
          : 'Correction request rejected.',
      );
      onActionComplete?.();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to update this correction request.',
      );
    } finally {
      setBusyId(null);
    }
  }

  const waitingCount = items.length;
  const subtitle =
    waitingCount > 0
      ? `${waitingCount} waiting for you. Check each one against the customer's documents before you approve.`
      : 'No pending KYC corrections right now.';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!busyId) {
          if (!nextOpen) {
            setActionError(null);
            setActionSuccess(null);
            setActiveNoteTarget(null);
            setNoteInput('');
          }
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent
        size="details"
        showCloseButton={!busyId}
        className="flex flex-col gap-0 bg-cream sm:max-w-[647px]"
      >
        <div className="shrink-0 px-5 pt-5 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pb-4">
          <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
            KYC corrections to approve
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
            {subtitle}
          </DialogDescription>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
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

          {loading ? (
            <div className="flex flex-col gap-5 py-2" aria-label="Loading pending KYC corrections">
              {Array.from({ length: 2 }, (_, idx) => (
                <div key={idx} className="flex flex-col gap-3">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3.5 w-64" />
                  <Skeleton className="h-14 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <ErrorState
              size="sm"
              heading="Unable to load KYC corrections"
              description={loadError}
              onRetry={() => void loadQueue()}
              className="min-h-[180px] px-5 py-8"
            />
          ) : items.length === 0 ? (
            <EmptyState
              size="sm"
              illustration={<EmptyStateIllustration variant="transactions" className="max-w-44" />}
              heading="All caught up"
              description="New customer detail correction requests will appear here for review."
              className="min-h-[180px] px-5 py-8"
            />
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-50">
              {items.map((item) => {
                const isOwn = isOwnCorrectionRequest(item, currentStaffId, currentStaffEmail);
                const fields = getCorrectionChangedFields(item);
                const isBusy = busyId === item.id;
                const isNoteOpen = activeNoteTarget?.id === item.id;
                const requesterLabel =
                  item.requestedByName || item.requestedByEmail || item.requestedBy || 'Admin';
                const displayCustomer =
                  item.customerName || `Customer · ${item.userId.slice(0, 8)}`;

                return (
                  <li key={item.id} className="py-5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-body text-base font-bold text-ink-strong">
                          {displayCustomer}
                        </p>
                        <p className="mt-0.5 font-body text-xs text-neutral-400">
                          Requested by {requesterLabel} · {formatCorrectionTimestamp(item.createdAt)}
                        </p>
                      </div>
                      <Link
                        href={`/customers/${encodeURIComponent(item.userId)}`}
                        onClick={() => onOpenChange(false)}
                        className="shrink-0 font-body text-xs font-bold text-ink-strong underline-offset-4 hover:text-brand-primary hover:underline"
                      >
                        View customer
                      </Link>
                    </div>

                    <div className="mt-3 flex flex-col gap-2 rounded-xl border border-neutral-50 bg-base-white px-4 py-3">
                      {fields.map((diff) => (
                        <div
                          key={diff.field}
                          className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                        >
                          <span className="shrink-0 font-body text-xs font-medium text-neutral-400">
                            {diff.label}
                          </span>
                          <span className="flex min-w-0 flex-wrap items-center gap-1.5 break-words font-body text-xs sm:justify-end">
                            <span className="break-words text-neutral-400 line-through decoration-neutral-200">
                              {diff.oldValue}
                            </span>
                            <ArrowRight
                              size={14}
                              variant="Linear"
                              className="shrink-0 text-neutral-300"
                              aria-hidden="true"
                            />
                            <span className="break-words font-bold text-ink-strong">
                              {diff.newValue}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2.5 flex flex-col gap-1 break-words font-body text-xs text-neutral-500">
                      {item.reason && (
                        <p>
                          <span className="font-semibold text-neutral-700">Reason:</span>{' '}
                          {item.reason}
                        </p>
                      )}
                      {item.evidenceRef && (
                        <p>
                          <span className="font-semibold text-neutral-700">Evidence:</span>{' '}
                          {item.evidenceRef}
                        </p>
                      )}
                    </div>

                    {isNoteOpen && activeNoteTarget && (
                      <div className="mt-3 rounded-xl border border-neutral-50 bg-base-white p-3.5">
                        <label
                          htmlFor={`kyc-note-${item.id}`}
                          className="block font-body text-xs font-bold text-ink-strong"
                        >
                          {activeNoteTarget.mode === 'reject'
                            ? 'Rejection note (required)'
                            : activeNoteTarget.mode === 'withdraw'
                              ? 'Withdrawal note (required)'
                              : 'Approval note (optional)'}
                        </label>
                        <textarea
                          id={`kyc-note-${item.id}`}
                          rows={2}
                          value={noteInput}
                          onChange={(event) => setNoteInput(event.target.value)}
                          disabled={isBusy}
                          placeholder={
                            activeNoteTarget.mode === 'approve'
                              ? 'Optional note for the audit trail…'
                              : 'Explain why this correction is being rejected or withdrawn…'
                          }
                          className="mt-1.5 w-full resize-none rounded-lg border border-neutral-50 bg-cream/60 px-3 py-2 font-body text-xs text-ink-strong placeholder:text-neutral-300 focus-visible:border-brand-primary focus-visible:ring-2 focus-visible:ring-brand-primary/20 focus-visible:outline-none"
                        />
                        <div className="mt-2.5 flex flex-wrap justify-end gap-2">
                          <Button
                            type="button"
                            variant="white"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => {
                              setActiveNoteTarget(null);
                              setNoteInput('');
                              setActionError(null);
                            }}
                            className="rounded-full px-4"
                          >
                            Cancel
                          </Button>
                          {activeNoteTarget.mode === 'approve' ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={isBusy}
                              onClick={() => void handleApprove(item, noteInput)}
                              className="rounded-full px-4 font-bold"
                            >
                              Confirm approve
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              loading={isBusy}
                              onClick={() =>
                                void handleRejectOrWithdraw(
                                  item,
                                  activeNoteTarget.mode === 'withdraw' ? 'withdraw' : 'reject',
                                )
                              }
                              className="rounded-full px-4 font-bold"
                            >
                              {activeNoteTarget.mode === 'withdraw'
                                ? 'Confirm withdraw'
                                : 'Confirm reject'}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {!isNoteOpen && (
                      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                        {isOwn ? (
                          <>
                            <span className="mr-auto font-body text-xs font-medium text-neutral-400">
                              Requested by you — another admin must approve
                            </span>
                            <Button
                              type="button"
                              variant="white"
                              size="sm"
                              disabled={Boolean(busyId)}
                              onClick={() => {
                                setActionError(null);
                                setNoteInput('');
                                setActiveNoteTarget({ id: item.id, mode: 'withdraw' });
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
                                setNoteInput('');
                                setActiveNoteTarget({ id: item.id, mode: 'reject' });
                              }}
                              className="h-9 rounded-full px-5 font-bold"
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={isBusy}
                              disabled={Boolean(busyId) && !isBusy}
                              onClick={() => void handleApprove(item)}
                              className="h-9 rounded-full px-5 font-bold"
                            >
                              Approve and apply
                            </Button>
                          </>
                        ) : (
                          <span className="font-body text-xs font-medium text-neutral-400">
                            Approval requires KYC approver permission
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
      </DialogContent>
    </Dialog>
  );
}
