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
  approveAuditHoldClient,
  fetchAuditHoldsClient,
  rejectAuditHoldClient,
} from '../actions/audit-trail.client';
import {
  formatAuditDateOnly,
  formatAuditTimestamp,
  isOwnAuditHoldRequest,
} from '../mappers';
import type { AuditHoldRecord } from '../types/audit-trail';
import { summarizeHoldFilters } from './AuditHoldDetailSheet';

export interface LegalHoldsApprovalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialHolds?: AuditHoldRecord[];
  currentStaffId?: string;
  currentStaffEmail?: string;
  canApprove?: boolean;
  onCountChange?: (pendingCount: number) => void;
  onActionComplete?: () => void;
}

export function LegalHoldsApprovalModal({
  open,
  onOpenChange,
  initialHolds,
  currentStaffId,
  currentStaffEmail,
  canApprove = false,
  onCountChange,
  onActionComplete,
}: LegalHoldsApprovalModalProps) {
  const [items, setItems] = useState<AuditHoldRecord[]>(initialHolds ?? []);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeNoteTarget, setActiveNoteTarget] = useState<{
    id: string;
    mode: 'approve' | 'reject';
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const loadQueue = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const fetched = await fetchAuditHoldsClient('REQUESTED', signal);
        setItems(fetched);
        onCountChange?.(fetched.length);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load pending legal holds.',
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
    void fetchAuditHoldsClient('REQUESTED', controller.signal)
      .then((fetched) => {
        if (!active) return;
        setItems(fetched);
        setLoadError(null);
        onCountChange?.(fetched.length);
      })
      .catch((error) => {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load pending legal holds.',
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

  async function handleApprove(record: AuditHoldRecord, note?: string) {
    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      await approveAuditHoldClient(record.id, note);
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== record.id);
        onCountChange?.(next.length);
        return next;
      });
      setActiveNoteTarget(null);
      setNoteInput('');
      setActionSuccess(`Legal hold ${record.caseId} approved and archive preservation started.`);
      onActionComplete?.();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to approve this legal hold.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(record: AuditHoldRecord) {
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setActionError('A rejection note is required.');
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setBusyId(record.id);
    try {
      await rejectAuditHoldClient(record.id, trimmed);
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== record.id);
        onCountChange?.(next.length);
        return next;
      });
      setActiveNoteTarget(null);
      setNoteInput('');
      setActionSuccess(`Legal hold ${record.caseId} rejected.`);
      onActionComplete?.();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to reject this legal hold.',
      );
    } finally {
      setBusyId(null);
    }
  }

  const waitingCount = items.length;
  const subtitle =
    waitingCount > 0
      ? `${waitingCount} waiting for review. Verify the case ID, date window, and filter scope before activating archive preservation.`
      : 'No pending legal hold requests right now.';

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
            Legal holds to approve
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
            {subtitle}
          </DialogDescription>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          {actionSuccess ? (
            <p
              role="status"
              className="mb-4 rounded-xl border border-success-200 bg-success-50 px-3.5 py-2.5 font-body text-xs font-medium text-success-700"
            >
              {actionSuccess}
            </p>
          ) : null}

          {actionError ? (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
            >
              {actionError}
            </p>
          ) : null}

          {loading ? (
            <div className="flex flex-col gap-5 py-2" aria-label="Loading pending legal holds">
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
              heading="Unable to load legal holds"
              description={loadError}
              onRetry={() => void loadQueue()}
              className="min-h-[180px] px-5 py-8"
            />
          ) : items.length === 0 ? (
            <EmptyState
              size="sm"
              illustration={<EmptyStateIllustration variant="transactions" className="max-w-44" />}
              heading="All caught up"
              description="New audit retention hold requests will appear here for review."
              className="min-h-[180px] px-5 py-8"
            />
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-50">
              {items.map((item) => {
                const isOwn = isOwnAuditHoldRequest(item, currentStaffId, currentStaffEmail);
                const isBusy = busyId === item.id;
                const isNoteOpen = activeNoteTarget?.id === item.id;
                const requesterLabel = item.requestedByEmail || item.requestedBy || 'Admin';

                return (
                  <li key={item.id} className="py-5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-body text-base font-bold text-ink-strong">
                          {item.caseId}
                        </p>
                        <p className="mt-0.5 font-body text-xs text-neutral-400">
                          Requested by {requesterLabel} · {formatAuditTimestamp(item.createdAt)}
                        </p>
                      </div>
                      <Link
                        href="/audit-trail?tab=holds"
                        onClick={() => onOpenChange(false)}
                        className="inline-flex items-center gap-1 font-body text-xs font-bold text-primary-600 transition-colors hover:text-primary-700"
                      >
                        <span>Open in Audit Trail</span>
                        <ArrowRight variant="Linear" aria-hidden="true" className="size-3.5 shrink-0" />
                      </Link>
                    </div>

                    <div className="mt-3 rounded-xl border border-neutral-25 bg-base-white p-3.5">
                      <p className="font-body text-xs leading-relaxed font-medium text-ink-strong">
                        {item.reason}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-neutral-25 pt-2 font-body text-[11px] text-neutral-400">
                        <span>
                          Window: {formatAuditDateOnly(item.fromAt)} →{' '}
                          {formatAuditDateOnly(item.toAt)}
                        </span>
                        <span>Scope: {summarizeHoldFilters(item.filters)}</span>
                      </div>
                    </div>

                    <div className="mt-3.5">
                      {isOwn ? (
                        <p className="font-body text-xs font-medium text-neutral-400">
                          Requested by you — another admin must approve
                        </p>
                      ) : !canApprove ? (
                        <p className="font-body text-xs font-medium text-neutral-400">
                          Approval requires legal hold approver permission
                        </p>
                      ) : isNoteOpen ? (
                        <div className="space-y-2.5 rounded-xl border border-neutral-25 bg-base-white p-3.5">
                          <label
                            htmlFor={`hold-note-${item.id}`}
                            className="block font-body text-xs font-bold text-ink-strong"
                          >
                            {activeNoteTarget.mode === 'approve'
                              ? 'Approval note (optional)'
                              : 'Rejection reason (required)'}
                          </label>
                          <textarea
                            id={`hold-note-${item.id}`}
                            rows={2}
                            disabled={isBusy}
                            value={noteInput}
                            onChange={(e) => setNoteInput(e.target.value)}
                            placeholder={
                              activeNoteTarget.mode === 'approve'
                                ? 'e.g. Scope checked with Legal'
                                : 'e.g. Range too broad; narrow to the affected customer'
                            }
                            className="w-full rounded-lg border border-neutral-50 bg-cream px-3 py-2 font-body text-xs font-medium text-ink-strong outline-none focus:border-primary-500"
                          />
                          <div className="flex items-center justify-end gap-2">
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
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant={
                                activeNoteTarget.mode === 'reject' ? 'destructive' : 'primary'
                              }
                              size="sm"
                              loading={isBusy}
                              disabled={isBusy}
                              onClick={() =>
                                activeNoteTarget.mode === 'approve'
                                  ? void handleApprove(item, noteInput)
                                  : void handleReject(item)
                              }
                            >
                              {activeNoteTarget.mode === 'approve'
                                ? 'Confirm approve'
                                : 'Confirm reject'}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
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
                          >
                            Reject
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={Boolean(busyId)}
                            onClick={() => {
                              setActionError(null);
                              setNoteInput('');
                              setActiveNoteTarget({ id: item.id, mode: 'approve' });
                            }}
                          >
                            Approve hold
                          </Button>
                        </div>
                      )}
                    </div>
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
