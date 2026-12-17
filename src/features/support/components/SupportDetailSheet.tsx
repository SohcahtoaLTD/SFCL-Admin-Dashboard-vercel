'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LifeBuoy } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { ErrorState } from '@/components/ui/error-state';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  fetchSupportRequestDetailClient,
  updateSupportRequestClient,
} from '../actions/support.client';
import { validateSupportNote } from '../mappers';
import type {
  SupportRequestAction,
  SupportRequestDetail,
  SupportRequestItem,
} from '../types/support';

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SupportDetailSheet({
  request,
  onClose,
  onUpdated,
}: {
  request: SupportRequestItem | null;
  onClose: () => void;
  onUpdated: (detail: SupportRequestDetail) => void;
}) {
  const [detail, setDetail] = useState<SupportRequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [selectedAction, setSelectedAction] = useState<{
    requestId: string;
    action: SupportRequestAction;
  } | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestId = request?.id ?? null;

  useEffect(() => {
    if (!requestId) return;
    let cancelled = false;
    const controller = new AbortController();

    void Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setDetailLoading(true);
          setDetailError(null);
        }
        return fetchSupportRequestDetailClient(requestId, controller.signal);
      })
      .then((loaded) => {
        if (cancelled) return;
        setDetail(loaded);
        setDetailError(null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailError(
          err instanceof Error ? err.message : 'Unable to load support request details.',
        );
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [requestId, retryNonce]);

  const retainedRequest = useRetainedValue(request);
  const resolvedDetail =
    detail && retainedRequest && detail.id === retainedRequest.id ? detail : null;
  const active = resolvedDetail ?? retainedRequest;
  const loading = Boolean(retainedRequest && !resolvedDetail && (detailLoading || (!detailError && !error)));
  const defaultAction: SupportRequestAction =
    active?.status === 'resolved' ? 'REOPEN' : 'RESOLVE';
  const action =
    selectedAction && retainedRequest && selectedAction.requestId === retainedRequest.id
      ? selectedAction.action
      : defaultAction;

  function setAction(nextAction: SupportRequestAction) {
    if (!retainedRequest) return;
    setSelectedAction({ requestId: retainedRequest.id, action: nextAction });
  }

  async function handleSubmit() {
    if (!active) return;
    const trimmed = note.trim();
    const noteError = validateSupportNote(action, trimmed);
    if (noteError) {
      setError(noteError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const updated = await updateSupportRequestClient(active.id, {
        action,
        ...(trimmed ? { note: trimmed } : {}),
      });
      setDetail(updated);
      setNote('');
      setSelectedAction({
        requestId: updated.id,
        action: updated.status === 'resolved' ? 'REOPEN' : 'RESOLVE',
      });
      onUpdated(updated);
      toast.success(
        action === 'RESOLVE'
          ? 'Support request resolved'
          : action === 'REOPEN'
            ? 'Support request reopened'
            : 'Internal note added',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update support request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DetailSheet open={Boolean(request)} onOpenChange={(open) => !open && onClose()}>
      <DetailSheetHeader
        icon={<LifeBuoy size={20} aria-hidden="true" />}
        title={active?.reference ?? 'Support request'}
        badge={
          active ? (
            <StatusBadge tone={active.status === 'resolved' ? 'success' : 'warning'}>
              {active.status === 'resolved' ? 'Resolved' : 'In progress'}
            </StatusBadge>
          ) : undefined
        }
        subtitle={active?.subject}
        closeLabel="Close support request"
      />
      <DetailSheetBody>
        {active && (
          <>
            <DetailCard>
              <DetailRow label="Category" value={active.category} />
              <DetailRow
                label="Customer"
                value={
                  active.customer.id ? (
                    <Link
                      href={`/customers/${active.customer.id}`}
                      className="font-semibold text-primary-500 underline-offset-2 hover:underline"
                    >
                      {active.customer.name}
                    </Link>
                  ) : (
                    active.customer.name
                  )
                }
              />
              <DetailRow label="Email" value={active.customer.email} />
              <DetailRow label="Phone" value={active.customer.phone} />
              <DetailRow label="Created" value={formatTimestamp(active.createdAt)} />
              <DetailRow label="Updated" value={formatTimestamp(active.updatedAt)} />
              {active.closedAt && (
                <DetailRow label="Closed" value={formatTimestamp(active.closedAt)} />
              )}
            </DetailCard>

            <section className="rounded-subcard border border-neutral-25 bg-cream px-5 py-4">
              <h3 className="font-body text-xs leading-[150%] font-bold uppercase tracking-wide text-neutral-400">
                Description
              </h3>
              {detailError && !resolvedDetail ? (
                <ErrorState
                  size="sm"
                  heading="Unable to load request details"
                  description={detailError}
                  onRetry={() => setRetryNonce((n) => n + 1)}
                  className="px-2 py-4"
                />
              ) : (
                <p className="mt-2 whitespace-pre-wrap font-body text-sm leading-[150%] text-ink-strong">
                  {loading ? 'Loading…' : resolvedDetail?.description ?? '—'}
                </p>
              )}
              {resolvedDetail?.resolutionNote && (
                <div className="mt-3.5 border-t border-neutral-25 pt-3.5">
                  <p className="font-body text-xs leading-[150%] font-bold uppercase tracking-wide text-success-700">
                    Resolution note{resolvedDetail.resolvedBy ? ` · ${resolvedDetail.resolvedBy}` : ''}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap font-body text-sm leading-[150%] text-ink-strong">
                    {resolvedDetail.resolutionNote}
                  </p>
                </div>
              )}
            </section>

            <section className="rounded-subcard border border-neutral-25 bg-cream px-5 py-4">
              <h3 className="font-body text-xs leading-[150%] font-bold uppercase tracking-wide text-neutral-400">
                Take action
              </h3>
              <div role="group" aria-label="Support action type" className="mt-3 flex flex-wrap gap-2">
                {active.status !== 'resolved' && (
                  <button
                    type="button"
                    aria-pressed={action === 'RESOLVE'}
                    onClick={() => {
                      setAction('RESOLVE');
                      setError(null);
                    }}
                    className={cn(
                      'h-[30px] shrink-0 rounded-full border px-4 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                      action === 'RESOLVE'
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    Resolve
                  </button>
                )}
                {active.status === 'resolved' && (
                  <button
                    type="button"
                    aria-pressed={action === 'REOPEN'}
                    onClick={() => {
                      setAction('REOPEN');
                      setError(null);
                    }}
                    className={cn(
                      'h-[30px] shrink-0 rounded-full border px-4 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                      action === 'REOPEN'
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    Reopen
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={action === 'NOTE'}
                  onClick={() => {
                    setAction('NOTE');
                    setError(null);
                  }}
                  className={cn(
                    'h-[30px] shrink-0 rounded-full border px-4 py-1 font-body text-[11px] font-bold leading-[140%] transition-colors',
                    action === 'NOTE'
                      ? 'border-ink-strong bg-ink-strong text-base-white'
                      : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                  )}
                >
                  Internal note
                </button>
              </div>

              <div className="mt-3.5 flex flex-col gap-2">
                <Label htmlFor="support-action-note" className="font-body text-sm font-semibold text-ink-strong">
                  {action === 'RESOLVE'
                    ? 'Resolution note (shown & emailed to customer, 5–2000 chars)'
                    : action === 'NOTE'
                      ? 'Internal staff note (hidden from customer, 5–2000 chars)'
                      : 'Reopen note (optional, 5–2000 chars)'}
                </Label>
                <textarea
                  id="support-action-note"
                  rows={3}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={
                    action === 'RESOLVE'
                      ? 'Explain how the issue was resolved…'
                      : action === 'NOTE'
                        ? 'Add an internal note for the team…'
                        : 'Optional reason for reopening…'
                  }
                  className="w-full rounded-control border border-neutral-50 bg-base-white px-3.5 py-2.5 font-body text-sm leading-[150%] text-ink-strong placeholder:text-neutral-300 focus-visible:outline-2 focus-visible:outline-primary-500"
                />
                {error && <p className="font-body text-xs font-medium text-error-600">{error}</p>}
                <Button
                  type="button"
                  className="mt-1 w-full"
                  onClick={handleSubmit}
                  disabled={submitting}
                >
                  {submitting
                    ? 'Saving…'
                    : action === 'RESOLVE'
                      ? 'Resolve request'
                      : action === 'REOPEN'
                        ? 'Reopen request'
                        : 'Save internal note'}
                </Button>
              </div>
            </section>

            {resolvedDetail && resolvedDetail.history.length > 0 && (
              <section className="rounded-subcard border border-neutral-25 bg-cream px-5 py-4">
                <h3 className="font-body text-xs leading-[150%] font-bold uppercase tracking-wide text-neutral-400">
                  History
                </h3>
                <ul className="mt-2 flex flex-col divide-y divide-neutral-25">
                  {resolvedDetail.history.map((entry) => (
                    <li key={entry.id} className="py-3 first:pt-1 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-body text-[13px] leading-[150%] font-bold text-ink-strong">
                          {entry.action}
                        </span>
                        <span className="font-body text-[11px] leading-[140%] text-neutral-400">
                          {formatTimestamp(entry.createdAt)}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1 font-body text-xs leading-[150%] text-ink-strong">{entry.note}</p>
                      )}
                      <p className="mt-0.5 font-body text-[11px] leading-[140%] text-neutral-400">
                        By {entry.actor}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </DetailSheetBody>
    </DetailSheet>
  );
}

export { SupportDetailSheet };
