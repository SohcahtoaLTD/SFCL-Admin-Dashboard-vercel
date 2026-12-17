'use client';

import { useCallback, useEffect, useState } from 'react';
import { ClipboardText, Link1, ShieldSecurity, Warning2 } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import {
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { fetchAuditEventFullClient } from '../actions/audit-trail.client';
import {
  formatAuditTimestampPrecise,
  formatRetentionClassLabel,
  getAuditStatusTone,
} from '../mappers';
import type {
  AuditEventFullLookupResult,
  AuditEventSummary,
  AuditHoldPrefill,
} from '../types/audit-trail';

interface AuditEntryDetailSheetProps {
  entry: AuditEventSummary | null;
  onClose: () => void;
  onFilterCorrelation?: (correlationId: string) => void;
  canRequestHold?: boolean;
  onRequestHold?: (prefill: AuditHoldPrefill) => void;
}

function formatJsonBlock(value: unknown): string {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function hasObjectKeys(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && Object.keys(value).length > 0);
}

export function AuditEntryDetailSheet({
  entry,
  onClose,
  onFilterCorrelation,
  canRequestHold = false,
  onRequestHold,
}: AuditEntryDetailSheetProps) {
  const shown = useRetainedValue(entry);
  const [fullState, setFullState] = useState<{
    eventId: string;
    retrying: boolean;
    result: AuditEventFullLookupResult | null;
    error: string | null;
  }>({
    eventId: '',
    retrying: false,
    result: null,
    error: null,
  });

  const retryFullRecord = useCallback(async (eventId: string) => {
    setFullState({ eventId, retrying: true, result: null, error: null });
    try {
      const result = await fetchAuditEventFullClient(eventId);
      setFullState({ eventId, retrying: false, result, error: null });
    } catch (err) {
      setFullState({
        eventId,
        retrying: false,
        result: null,
        error: err instanceof Error ? err.message : 'Unable to load full audit record.',
      });
    }
  }, []);

  useEffect(() => {
    if (!entry) return;
    const targetId = entry.eventId;
    const controller = new AbortController();
    let active = true;

    void fetchAuditEventFullClient(targetId, controller.signal)
      .then((result) => {
        if (!active) return;
        setFullState({ eventId: targetId, retrying: false, result, error: null });
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setFullState({
          eventId: targetId,
          retrying: false,
          result: null,
          error: err instanceof Error ? err.message : 'Unable to load full audit record.',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [entry]);

  const isMatched = Boolean(shown && fullState.eventId === shown.eventId);
  const isFullLoading =
    Boolean(entry && fullState.eventId !== entry.eventId) || (isMatched && fullState.retrying);
  const activeFull = isMatched ? fullState : null;
  const fullDetail =
    activeFull?.result?.kind === 'found' ? activeFull.result.detail : null;
  const summaryOnlyInfo =
    activeFull?.result?.kind === 'summary_only' ? activeFull.result : null;
  const mergedEvent = fullDetail?.event ?? shown;

  function handlePlaceHold() {
    if (!shown || !onRequestHold) return;
    const createdDate = shown.createdAt ? shown.createdAt.slice(0, 10) : '';
    onRequestHold({
      ...(createdDate ? { fromDate: createdDate, toDate: createdDate } : {}),
      filters: {
        ...(shown.actorId ? { actor_id: shown.actorId } : {}),
        ...(shown.correlationId && !shown.actorId
          ? { correlation_id: shown.correlationId }
          : {}),
      },
    });
  }

  return (
    <DetailSheet open={Boolean(entry)} onOpenChange={(open) => !open && onClose()}>
      {shown && mergedEvent && (
        <>
          <DetailSheetHeader
            title={mergedEvent.actionLabel}
            subtitle={`${mergedEvent.method} ${mergedEvent.route}`}
            icon={<ClipboardText variant="Linear" className="size-5 shrink-0" />}
            badge={
              <StatusBadge
                tone={getAuditStatusTone(mergedEvent.statusCode, mergedEvent.ownerMismatch)}
              >
                HTTP {mergedEvent.statusCode}
              </StatusBadge>
            }
            closeLabel="Close audit event details"
          />

          <DetailSheetBody>
            <div className="flex flex-col gap-1">
              <p className="font-body text-xs leading-[140%] font-medium text-[#8C847C]">
                Actor
              </p>
              <p className="font-display text-[24px] leading-[120%] font-extrabold tracking-[-0.02em] text-ink-strong [overflow-wrap:anywhere] sm:text-[28px]">
                {fullDetail?.record.actorEmail || mergedEvent.actorDisplayLabel}
              </p>
              <p className="font-body text-xs font-medium text-neutral-400">
                {mergedEvent.actorRole} · {mergedEvent.service}
              </p>
            </div>

            {mergedEvent.ownerMismatch ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-error-200 bg-error-50 px-4 py-3 font-body text-[13px] leading-[150%] text-error-700"
              >
                <Warning2
                  variant="Linear"
                  className="mt-0.5 size-4.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold">Owner mismatch detected</p>
                  <p className="mt-0.5 text-xs">
                    The response payload contained another user&apos;s identifier. Review full
                    request/response details and correlated downstream calls.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {mergedEvent.correlationId && onFilterCorrelation ? (
                <Button
                  type="button"
                  variant="white"
                  onClick={() => onFilterCorrelation(mergedEvent.correlationId!)}
                  className="h-9 gap-1.5 rounded-full px-3.5 py-0 font-body text-xs leading-none font-bold"
                >
                  <Link1 variant="Linear" aria-hidden="true" className="size-4 shrink-0" />
                  <span>View correlated events</span>
                </Button>
              ) : null}

              {canRequestHold && onRequestHold ? (
                <Button
                  type="button"
                  variant="white"
                  onClick={handlePlaceHold}
                  className="h-9 gap-1.5 rounded-full px-3.5 py-0 font-body text-xs leading-none font-bold"
                >
                  <ShieldSecurity variant="Linear" aria-hidden="true" className="size-4 shrink-0" />
                  <span>Place legal hold</span>
                </Button>
              ) : null}
            </div>

            <div className="rounded-xl border border-neutral-25 bg-cream px-4 py-3 font-body text-[13px] leading-[150%] text-neutral-400">
              Audit records are immutable and tamper-evident. Viewing this event is also logged and
              retained for 7 years.
            </div>

            <DetailCard>
              <DetailRow
                label="Event ID"
                value={mergedEvent.eventId}
                copyValue={mergedEvent.eventId}
              />
              {fullDetail?.event.id ? (
                <DetailRow label="Sequence ID" value={fullDetail.event.id} />
              ) : null}
              <DetailRow label="Service" value={mergedEvent.service} />
              {fullDetail?.event.instance ? (
                <DetailRow label="Instance" value={fullDetail.event.instance} />
              ) : null}
              <DetailRow
                label="Actor ID"
                value={mergedEvent.actorId ?? '—'}
                copyValue={mergedEvent.actorId ?? undefined}
              />
              {fullDetail?.record.actorEmail ? (
                <DetailRow
                  label="Actor email"
                  value={fullDetail.record.actorEmail}
                  copyValue={fullDetail.record.actorEmail}
                />
              ) : null}
              <DetailRow label="Actor role" value={mergedEvent.actorRole} />
              <DetailRow
                label="Action"
                value={mergedEvent.action || mergedEvent.actionLabel}
              />
              {fullDetail?.record.handler ? (
                <DetailRow label="Handler" value={fullDetail.record.handler} />
              ) : null}
              <DetailRow label="Method & route" value={`${mergedEvent.method} ${mergedEvent.route}`} />
              <DetailRow
                label="Request path"
                value={mergedEvent.path}
                copyValue={mergedEvent.path !== '—' ? mergedEvent.path : undefined}
              />
              <DetailRow
                label="Target ID"
                value={mergedEvent.targetId ?? '—'}
                copyValue={mergedEvent.targetId ?? undefined}
              />
              <DetailRow
                label="Correlation ID"
                value={mergedEvent.correlationId ?? '—'}
                copyValue={mergedEvent.correlationId ?? undefined}
              />
              <DetailRow
                label="Status & duration"
                value={
                  mergedEvent.durationMs !== null
                    ? `${mergedEvent.statusCode} (${mergedEvent.durationMs} ms)`
                    : String(mergedEvent.statusCode)
                }
              />
              <DetailRow
                label="Service-to-service"
                value={mergedEvent.serviceCall ? 'Yes' : 'No'}
              />
              <DetailRow label="IP address" value={mergedEvent.ip} />
              <DetailRow label="User agent" value={mergedEvent.userAgent || '—'} />
              <DetailRow
                label="Retention class"
                value={formatRetentionClassLabel(mergedEvent.retentionClass)}
              />
              {mergedEvent.archiveKey ? (
                <DetailRow
                  label="Archive key"
                  value={mergedEvent.archiveKey}
                  copyValue={mergedEvent.archiveKey}
                />
              ) : null}
              <DetailRow
                label="Recorded at"
                value={
                  <span className="font-medium text-neutral-400">
                    {formatAuditTimestampPrecise(mergedEvent.createdAt)}
                  </span>
                }
              />
            </DetailCard>

            {/* Full record section from GET /events/:eventId/full */}
            {isFullLoading ? (
              <div
                className="space-y-3 rounded-subcard border border-neutral-25 bg-cream p-5"
                aria-label="Loading full audit payload"
              >
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : activeFull?.error ? (
              <ErrorState
                size="sm"
                heading="Unable to load full payload"
                description={activeFull.error}
                onRetry={() => void retryFullRecord(shown.eventId)}
                className="min-h-[160px] rounded-subcard border border-neutral-25 bg-cream px-5 py-6"
              />
            ) : summaryOnlyInfo ? (
              <div className="rounded-subcard border border-neutral-25 bg-cream p-5">
                <p className="font-body text-sm font-bold text-ink-strong">
                  Summary record only
                </p>
                <p className="mt-1 font-body text-[13px] leading-[150%] text-neutral-400">
                  {summaryOnlyInfo.message}
                </p>
              </div>
            ) : fullDetail ? (
              <div className="space-y-4">
                <DetailCard>
                  <DetailRow
                    label="Record source"
                    value={
                      fullDetail.source === 'audit_logger'
                        ? 'Primary audit logger (7-year store)'
                        : 'Compressed object archive'
                    }
                  />
                  {fullDetail.event.jti ? (
                    <DetailRow
                      label="Token JTI"
                      value={fullDetail.event.jti}
                      copyValue={fullDetail.event.jti}
                    />
                  ) : null}
                  {fullDetail.event.payloadBytes !== null ? (
                    <DetailRow
                      label="Payload size"
                      value={`${fullDetail.event.payloadBytes.toLocaleString('en-NG')} bytes`}
                    />
                  ) : null}
                  {fullDetail.event.hash ? (
                    <DetailRow
                      label="Record hash"
                      value={fullDetail.event.hash}
                      copyValue={fullDetail.event.hash}
                    />
                  ) : null}
                  {fullDetail.event.prevHash ? (
                    <DetailRow
                      label="Previous hash"
                      value={fullDetail.event.prevHash}
                      copyValue={fullDetail.event.prevHash}
                    />
                  ) : null}
                  {fullDetail.event.payloadHash ? (
                    <DetailRow
                      label="Payload hash"
                      value={fullDetail.event.payloadHash}
                      copyValue={fullDetail.event.payloadHash}
                    />
                  ) : null}
                </DetailCard>

                {fullDetail.record.truncated ? (
                  <div
                    role="status"
                    className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 font-body text-xs font-medium text-warning-700"
                  >
                    Large payload was truncated when archived. Sensitive fields such as PINs,
                    passwords, tokens, and full ID numbers are automatically redacted.
                  </div>
                ) : null}

                <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-body text-xs font-bold tracking-wider text-neutral-400 uppercase">
                      Redacted request
                    </h3>
                    <CopyButton
                      value={formatJsonBlock(fullDetail.record.request)}
                      label="Redacted request JSON"
                    />
                  </div>
                  <pre className="scrollbar-thin max-h-64 overflow-auto rounded-xl border border-neutral-25 bg-base-white p-3.5 font-mono text-xs leading-relaxed text-ink-strong">
                    {formatJsonBlock(fullDetail.record.request)}
                  </pre>
                </div>

                <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-body text-xs font-bold tracking-wider text-neutral-400 uppercase">
                      Response snapshot
                    </h3>
                    <CopyButton
                      value={formatJsonBlock(fullDetail.record.response)}
                      label="Response snapshot JSON"
                    />
                  </div>
                  <pre className="scrollbar-thin max-h-64 overflow-auto rounded-xl border border-neutral-25 bg-base-white p-3.5 font-mono text-xs leading-relaxed text-ink-strong">
                    {formatJsonBlock(fullDetail.record.response)}
                  </pre>
                </div>

                {hasObjectKeys(fullDetail.record.attributes) ? (
                  <div className="rounded-subcard border border-neutral-25 bg-cream p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="font-body text-xs font-bold tracking-wider text-neutral-400 uppercase">
                        Additional attributes
                      </h3>
                      <CopyButton
                        value={formatJsonBlock(fullDetail.record.attributes)}
                        label="Attributes JSON"
                      />
                    </div>
                    <pre className="scrollbar-thin max-h-48 overflow-auto rounded-xl border border-neutral-25 bg-base-white p-3.5 font-mono text-xs leading-relaxed text-ink-strong">
                      {formatJsonBlock(fullDetail.record.attributes)}
                    </pre>
                  </div>
                ) : null}
              </div>
            ) : null}
          </DetailSheetBody>
        </>
      )}
    </DetailSheet>
  );
}
