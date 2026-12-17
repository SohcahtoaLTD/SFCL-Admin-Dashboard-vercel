'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { Refresh, ShieldSecurity } from 'iconsax-reactjs';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  approveAuditHoldClient,
  fetchAuditHoldByIdClient,
  rejectAuditHoldClient,
  releaseAuditHoldClient,
} from '../actions/audit-trail.client';
import {
  formatAuditTimestamp,
  formatHoldStatusLabel,
  getHoldStatusTone,
  isOwnAuditHoldRequest,
} from '../mappers';
import type { AuditHoldFilterCriteria, AuditHoldRecord } from '../types/audit-trail';

interface AuditHoldDetailSheetProps {
  hold: AuditHoldRecord | null;
  onClose: () => void;
  currentStaffId?: string;
  currentStaffEmail?: string;
  canApproveHold?: boolean;
  onHoldUpdated?: (hold: AuditHoldRecord) => void;
}

const MAX_COPY_POLLS = 8;
const COPY_POLL_INTERVAL_MS = 8000;

export function summarizeHoldFilters(filters: AuditHoldFilterCriteria): string {
  const parts: string[] = [];
  if (filters.service) parts.push(`service=${filters.service}`);
  if (filters.action) parts.push(`action=${filters.action}`);
  if (filters.route) parts.push(`route=${filters.route}`);
  if (filters.actor_id) parts.push(`actor=${filters.actor_id.slice(0, 8)}…`);
  if (filters.target_id) parts.push(`target=${filters.target_id.slice(0, 8)}…`);
  if (filters.correlation_id) parts.push(`corr=${filters.correlation_id.slice(0, 8)}…`);
  if (filters.status_code !== undefined) parts.push(`HTTP ${filters.status_code}`);
  if (filters.owner_mismatch) parts.push('owner_mismatch=true');
  return parts.length > 0 ? parts.join(' · ') : 'Entire date range (all matching records)';
}

export function AuditHoldDetailSheet({
  hold,
  onClose,
  currentStaffId,
  currentStaffEmail,
  canApproveHold = false,
  onHoldUpdated,
}: AuditHoldDetailSheetProps) {
  const shown = useRetainedValue(hold);
  const noteTextareaId = useId();

  const [actionMode, setActionMode] = useState<'approve' | 'reject' | 'release' | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshingCopy, setRefreshingCopy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const holdIdentity = hold ? `${hold.id}:${hold.status}` : '';
  const [trackedHoldIdentity, setTrackedHoldIdentity] = useState(holdIdentity);

  if (holdIdentity !== trackedHoldIdentity) {
    setTrackedHoldIdentity(holdIdentity);
    setActionMode(null);
    setNoteInput('');
    setActionError(null);
  }

  const refreshHold = useCallback(
    async (holdId: string, signal?: AbortSignal) => {
      setRefreshingCopy(true);
      try {
        const latest = await fetchAuditHoldByIdClient(holdId, signal);
        if (!signal?.aborted) {
          onHoldUpdated?.(latest);
        }
      } catch {
        // Silent during background copy status checks; manual error actions stay visible.
      } finally {
        if (!signal?.aborted) setRefreshingCopy(false);
      }
    },
    [onHoldUpdated],
  );

  // Conservative polling while an ACTIVE hold's archive copy job is still running.
  useEffect(() => {
    if (!hold || hold.status !== 'ACTIVE' || hold.copiedAt !== null) return;

    let attempts = 0;
    const controller = new AbortController();
    const interval = window.setInterval(() => {
      attempts += 1;
      if (attempts > MAX_COPY_POLLS) {
        window.clearInterval(interval);
        return;
      }
      void refreshHold(hold.id, controller.signal);
    }, COPY_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      controller.abort();
    };
  }, [hold, refreshHold]);

  async function submitDecision() {
    if (!shown || !actionMode) return;
    const trimmed = noteInput.trim();
    if ((actionMode === 'reject' || actionMode === 'release') && !trimmed) {
      setActionError(
        actionMode === 'reject'
          ? 'A rejection note is required.'
          : 'A release note is required before closing this hold.',
      );
      return;
    }

    setBusy(true);
    setActionError(null);
    try {
      let updated: AuditHoldRecord;
      if (actionMode === 'approve') {
        updated = await approveAuditHoldClient(shown.id, trimmed || undefined);
        toast.success(`Legal hold ${updated.caseId} is now active. Archive copy job started.`);
      } else if (actionMode === 'reject') {
        updated = await rejectAuditHoldClient(shown.id, trimmed);
        toast.success(`Legal hold ${updated.caseId} rejected.`);
      } else {
        updated = await releaseAuditHoldClient(shown.id, trimmed);
        toast.success(`Legal hold ${updated.caseId} released.`);
      }
      setActionMode(null);
      setNoteInput('');
      onHoldUpdated?.(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update legal hold.');
    } finally {
      setBusy(false);
    }
  }

  const isOwn = shown
    ? isOwnAuditHoldRequest(shown, currentStaffId, currentStaffEmail)
    : false;
  const filterEntries = shown ? Object.entries(shown.filters) : [];

  return (
    <DetailSheet
      open={Boolean(hold)}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      {shown && (
        <>
          <DetailSheetHeader
            title={shown.caseId}
            subtitle={`Hold ID · ${shown.id.slice(0, 8)}`}
            icon={<ShieldSecurity variant="Linear" className="size-5 shrink-0" />}
            badge={
              <StatusBadge tone={getHoldStatusTone(shown.status)}>
                {formatHoldStatusLabel(shown.status)}
              </StatusBadge>
            }
            closeLabel="Close legal hold details"
          />

          <DetailSheetBody>
            <div className="rounded-xl border border-neutral-25 bg-cream p-4">
              <p className="font-body text-xs font-bold tracking-wider text-neutral-400 uppercase">
                Investigation reason
              </p>
              <p className="mt-1.5 font-body text-sm leading-relaxed font-medium text-ink-strong">
                {shown.reason || '—'}
              </p>
            </div>

            {actionError ? (
              <p
                role="alert"
                className="rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
              >
                {actionError}
              </p>
            ) : null}

            {/* Maker-checker review / release controls */}
            {shown.status === 'REQUESTED' ? (
              <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                {isOwn ? (
                  <p className="font-body text-xs leading-relaxed font-medium text-neutral-500">
                    Requested by you — another admin with legal hold approval permission must review
                    and approve this request.
                  </p>
                ) : canApproveHold ? (
                  actionMode === 'approve' || actionMode === 'reject' ? (
                    <div className="space-y-3">
                      <label
                        htmlFor={noteTextareaId}
                        className="block font-body text-xs font-bold text-ink-strong"
                      >
                        {actionMode === 'approve'
                          ? 'Approval note (optional)'
                          : 'Rejection reason (required)'}
                      </label>
                      <textarea
                        id={noteTextareaId}
                        rows={2}
                        disabled={busy}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder={
                          actionMode === 'approve'
                            ? 'e.g. Scope checked with Legal'
                            : 'e.g. Range too broad; narrow to the affected customer'
                        }
                        className="w-full rounded-xl border border-neutral-50 bg-base-white px-3.5 py-2.5 font-body text-xs font-medium text-ink-strong outline-none focus:border-primary-500"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="white"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            setActionMode(null);
                            setNoteInput('');
                            setActionError(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant={actionMode === 'reject' ? 'destructive' : 'primary'}
                          size="sm"
                          loading={busy}
                          disabled={busy}
                          onClick={() => void submitDecision()}
                        >
                          {actionMode === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-body text-xs font-medium text-neutral-500">
                        Verify date scope and filters before activating archive preservation.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="white"
                          size="sm"
                          onClick={() => {
                            setActionError(null);
                            setActionMode('reject');
                          }}
                        >
                          Reject
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setActionError(null);
                            setActionMode('approve');
                          }}
                        >
                          Approve hold
                        </Button>
                      </div>
                    </div>
                  )
                ) : (
                  <p className="font-body text-xs font-medium text-neutral-500">
                    Awaiting review by an admin with legal hold approval permission.
                  </p>
                )}
              </div>
            ) : null}

            {shown.status === 'ACTIVE' && canApproveHold ? (
              <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                {actionMode === 'release' ? (
                  <div className="space-y-3">
                    <label
                      htmlFor={noteTextareaId}
                      className="block font-body text-xs font-bold text-ink-strong"
                    >
                      Release note (required)
                    </label>
                    <p className="font-body text-xs text-neutral-400">
                      Releasing ends active retention protection. Archive copies created when this
                      hold was approved remain preserved in the hold folder.
                    </p>
                    <textarea
                      id={noteTextareaId}
                      rows={2}
                      disabled={busy}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="e.g. Investigation closed; case file archived by Legal"
                      className="w-full rounded-xl border border-neutral-50 bg-base-white px-3.5 py-2.5 font-body text-xs font-medium text-ink-strong outline-none focus:border-primary-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="white"
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setActionMode(null);
                          setNoteInput('');
                          setActionError(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={busy}
                        disabled={busy}
                        onClick={() => void submitDecision()}
                      >
                        Confirm release
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-body text-xs font-medium text-neutral-500">
                      This hold is actively preventing matching records from expiring.
                    </p>
                    <Button
                      type="button"
                      variant="white"
                      size="sm"
                      onClick={() => {
                        setActionError(null);
                        setActionMode('release');
                      }}
                    >
                      Release hold
                    </Button>
                  </div>
                )}
              </div>
            ) : null}

            {/* Archive copy job status for ACTIVE / RELEASED holds */}
            {shown.status === 'ACTIVE' || shown.copiedAt !== null || shown.copyJobId !== null ? (
              <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-body text-xs font-bold tracking-wider text-neutral-400 uppercase">
                      Archive preservation copy
                    </p>
                    <p className="mt-0.5 font-body text-xs text-neutral-500">
                      {shown.copiedAt
                        ? `Completed ${formatAuditTimestamp(shown.copiedAt)}`
                        : 'Copying matching archive batches to dedicated hold folder…'}
                    </p>
                  </div>
                  {shown.status === 'ACTIVE' && !shown.copiedAt ? (
                    <Button
                      type="button"
                      variant="white"
                      disabled={refreshingCopy}
                      onClick={() => void refreshHold(shown.id)}
                      className="h-8 gap-1.5 rounded-full px-3 py-0 font-body text-xs leading-none font-bold"
                    >
                      <Refresh variant="Linear" aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>{refreshingCopy ? 'Checking…' : 'Refresh'}</span>
                    </Button>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-neutral-25 bg-base-white px-3 py-2">
                    <p className="font-body text-[11px] text-neutral-400">Job ID</p>
                    <p className="mt-0.5 font-numeric text-xs font-bold text-ink-strong tabular-nums">
                      {shown.copyJobId ?? 'Pending'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-25 bg-base-white px-3 py-2">
                    <p className="font-body text-[11px] text-neutral-400">Copied</p>
                    <p className="mt-0.5 font-numeric text-xs font-bold text-ink-strong tabular-nums">
                      {shown.copiedObjects !== null
                        ? shown.copiedObjects.toLocaleString('en-NG')
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-25 bg-base-white px-3 py-2">
                    <p className="font-body text-[11px] text-neutral-400">Missing</p>
                    <p className="mt-0.5 font-numeric text-xs font-bold text-ink-strong tabular-nums">
                      {shown.missingObjects !== null
                        ? shown.missingObjects.toLocaleString('en-NG')
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <DetailCard>
              <DetailRow label="Hold ID" value={shown.id} copyValue={shown.id} />
              <DetailRow label="Case ID" value={shown.caseId} copyValue={shown.caseId} />
              <DetailRow label="From (UTC)" value={formatAuditTimestamp(shown.fromAt)} />
              <DetailRow label="To (UTC, excluded)" value={formatAuditTimestamp(shown.toAt)} />
              <DetailRow
                label="Requested by"
                value={shown.requestedByEmail || shown.requestedBy || '—'}
              />
              <DetailRow label="Requested at" value={formatAuditTimestamp(shown.createdAt)} />
              {shown.reviewedByEmail ? (
                <DetailRow label="Reviewed by" value={shown.reviewedByEmail} />
              ) : null}
              {shown.approvedAt ? (
                <DetailRow label="Approved at" value={formatAuditTimestamp(shown.approvedAt)} />
              ) : null}
              {shown.releasedAt ? (
                <DetailRow label="Released at" value={formatAuditTimestamp(shown.releasedAt)} />
              ) : null}
              {shown.reviewNote ? (
                <DetailRow label="Review / release note" value={shown.reviewNote} />
              ) : null}
            </DetailCard>

            <DetailCard>
              {filterEntries.length === 0 ? (
                <DetailRow
                  label="Filter scope"
                  value="Entire date range (no filter narrowing)"
                />
              ) : (
                filterEntries.map(([key, val]) => (
                  <DetailRow
                    key={key}
                    label={`Filter · ${key}`}
                    value={String(val)}
                    copyValue={typeof val === 'string' ? val : undefined}
                  />
                ))
              )}
            </DetailCard>
          </DetailSheetBody>
        </>
      )}
    </DetailSheet>
  );
}
