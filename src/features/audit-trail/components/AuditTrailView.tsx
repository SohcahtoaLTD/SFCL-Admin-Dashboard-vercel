'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Calendar, SearchNormal1, ShieldSecurity, Warning2 } from 'iconsax-reactjs';
import { Plus, X } from 'lucide-react';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import { exportAuditEventsCsv, exportAuditHoldsCsv } from '../export';
import { useAuditHolds } from '../hooks/useAuditHolds';
import { useAuditTrailTable, type QuickUuidTargetField } from '../hooks/useAuditTrailTable';
import {
  AUDIT_EVENT_SIGNAL_TABS,
  AUDIT_HOLD_STATUS_TABS,
  buildHoldFiltersFromEventFilters,
  formatAuditDateOnly,
  formatAuditTimestamp,
  formatHoldStatusLabel,
  formatRetentionClassLabel,
  getAuditStatusTone,
  getHoldStatusTone,
  isOwnAuditHoldRequest,
} from '../mappers';
import type {
  AuditHoldPrefill,
  AuditHoldRecord,
  AuditTrailTab,
  PaginatedAuditEvents,
} from '../types/audit-trail';
import { AuditEntryDetailSheet } from './AuditEntryDetailSheet';
import { AuditHoldDetailSheet, summarizeHoldFilters } from './AuditHoldDetailSheet';
import { AuditTrailFilterPanel } from './AuditTrailFilterPanel';
import { RequestAuditHoldModal } from './RequestAuditHoldModal';

export interface AuditTrailViewProps {
  initialTab?: AuditTrailTab;
  initialService?: string;
  initialEvents?: PaginatedAuditEvents | null;
  initialEventsError?: string | null;
  initialHolds?: AuditHoldRecord[];
  initialHoldsError?: string | null;
  canReadEvents?: boolean;
  canRequestHold?: boolean;
  canApproveHold?: boolean;
  currentStaffId?: string;
  currentStaffEmail?: string;
}

const UUID_TARGET_OPTIONS: readonly { value: QuickUuidTargetField; label: string }[] = [
  { value: 'actor_id', label: 'Actor' },
  { value: 'target_id', label: 'Target' },
  { value: 'correlation_id', label: 'Correlation' },
];

const filterPillBaseClass =
  'inline-flex h-8.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 font-body text-xs leading-none font-bold whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-primary-200';

const pillCountBadgeBaseClass =
  'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full px-1 font-numeric text-[10px] leading-none font-bold tabular-nums';

export function AuditTrailView({
  initialTab = 'events',
  initialService = '',
  initialEvents = null,
  initialEventsError = null,
  initialHolds,
  initialHoldsError = null,
  canReadEvents = true,
  canRequestHold = false,
  canApproveHold = false,
  currentStaffId,
  currentStaffEmail,
}: AuditTrailViewProps) {
  const canAccessHolds = canReadEvents || canRequestHold || canApproveHold;
  const resolvedInitialTab: AuditTrailTab =
    !canReadEvents && canAccessHolds ? 'holds' : initialTab;

  const [activeTab, setActiveTab] = useState<AuditTrailTab>(resolvedInitialTab);
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [holdPrefill, setHoldPrefill] = useState<AuditHoldPrefill | null>(null);

  const eventsState = useAuditTrailTable({
    initialData: initialEvents,
    initialError: initialEventsError,
    canReadEvents,
    initialService,
  });

  const holdsState = useAuditHolds({
    initialHolds,
    initialError: initialHoldsError,
    enabled: canAccessHolds,
  });

  if (!canReadEvents && !canAccessHolds) {
    return (
      <div className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-card border border-neutral-25 bg-cream p-8">
          <EmptyState
            illustration={<EmptyStateIllustration variant="transactions" />}
            heading="Audit Trail permission required"
            description="Your admin role does not include audit-log access. Ask a Super Admin to grant audit-log permissions if you need access."
            className="min-h-[320px]"
          />
        </div>
      </div>
    );
  }

  function openNewHoldModal(prefill?: AuditHoldPrefill | null) {
    setHoldPrefill(prefill ?? null);
    setHoldModalOpen(true);
  }

  function openHoldFromCurrentEventFilters() {
    const criteria = buildHoldFiltersFromEventFilters(
      eventsState.filters,
      eventsState.signalTab,
    );
    openNewHoldModal({
      fromDate: eventsState.dateWindow.fromDate,
      toDate: eventsState.dateWindow.toDate,
      ...(Object.keys(criteria).length > 0 ? { filters: criteria } : {}),
    });
  }

  return (
    <div className="flex flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      {/* Top-level module bar: Audit events | Legal holds + Window pill + Request legal hold CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Audit trail sections"
          className="inline-flex items-center gap-1 rounded-full border border-neutral-25 bg-cream p-1"
        >
          {canReadEvents ? (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'events'}
              onClick={() => setActiveTab('events')}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center justify-center rounded-full px-4 font-body text-[13px] leading-none font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-primary-500',
                activeTab === 'events'
                  ? 'bg-ink-strong text-base-white shadow-xs'
                  : 'text-neutral-500 hover:text-ink-strong',
              )}
            >
              Audit events
            </button>
          ) : null}

          {canAccessHolds ? (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'holds'}
              onClick={() => setActiveTab('holds')}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-4 font-body text-[13px] leading-none font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-primary-500',
                activeTab === 'holds'
                  ? 'bg-ink-strong text-base-white shadow-xs'
                  : 'text-neutral-500 hover:text-ink-strong',
              )}
            >
              <span>Legal holds</span>
              {holdsState.requestedCount > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    pillCountBadgeBaseClass,
                    activeTab === 'holds'
                      ? 'bg-base-white text-ink-strong'
                      : 'bg-primary-500 text-base-white',
                  )}
                >
                  {holdsState.requestedCount}
                </span>
              ) : null}
              {holdsState.requestedCount > 0 ? (
                <span className="sr-only">, {holdsState.requestedCount} pending review</span>
              ) : null}
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === 'events' && canReadEvents ? (
            <span className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-25 bg-cream px-3.5 font-body text-xs leading-none font-semibold whitespace-nowrap text-neutral-500">
              <Calendar
                variant="Linear"
                aria-hidden="true"
                className="size-4 shrink-0 text-neutral-400"
              />
              <span>
                {formatAuditDateOnly(eventsState.dateWindow.fromIso)} –{' '}
                {formatAuditDateOnly(eventsState.dateWindow.toDate)}
              </span>
            </span>
          ) : null}

          {canRequestHold ? (
            <Button
              type="button"
              variant="primary"
              onClick={() =>
                activeTab === 'events'
                  ? openHoldFromCurrentEventFilters()
                  : openNewHoldModal(null)
              }
              className="h-10 gap-2 rounded-full px-4 py-0 font-body text-[13px] leading-none font-bold"
            >
              <Plus className="size-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span>
                {activeTab === 'events' && eventsState.hasLocalFilters
                  ? 'Hold matching events'
                  : 'Request legal hold'}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* TAB 1: AUDIT EVENTS */}
      {activeTab === 'events' && canReadEvents ? (
        <div className="overflow-hidden rounded-card border border-neutral-25 bg-cream">
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
            <div
              role="tablist"
              aria-label="Filter audit events by signal"
              className="flex min-w-0 flex-wrap items-center gap-2"
            >
              {AUDIT_EVENT_SIGNAL_TABS.map((tab) => {
                const isActive = eventsState.signalTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => eventsState.setSignalTab(tab.value)}
                    className={cn(
                      filterPillBaseClass,
                      isActive
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}

              {eventsState.filters.correlationId ? (
                <button
                  type="button"
                  onClick={() =>
                    eventsState.setFilters({ ...eventsState.filters, correlationId: '' })
                  }
                  aria-label={`Clear correlation filter ${eventsState.filters.correlationId.slice(0, 8)}`}
                  className="inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 pr-2.5 pl-3.5 font-body text-xs leading-none font-bold text-primary-700 transition-colors hover:bg-primary-100 focus-visible:outline-2 focus-visible:outline-primary-500"
                >
                  <span>Correlation: {eventsState.filters.correlationId.slice(0, 8)}…</span>
                  <X className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:flex-nowrap">
              <div className="flex min-w-[220px] flex-1 items-center gap-2 sm:flex-initial">
                <label className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-neutral-50 bg-base-white px-3.5 focus-within:outline-3 focus-within:outline-primary-200 sm:w-[250px]">
                  <span className="sr-only">
                    Search by action, route, service, status code, or UUID
                  </span>
                  <SearchNormal1
                    variant="Linear"
                    aria-hidden="true"
                    className="size-4.5 shrink-0 text-neutral-400"
                  />
                  <input
                    type="search"
                    value={eventsState.quickQuery}
                    onChange={(event) => eventsState.setQuickQuery(event.target.value)}
                    placeholder="Action, /route, UUID, or status…"
                    className="min-w-0 flex-1 bg-transparent font-body text-[13px] font-medium text-ink-strong outline-none placeholder:text-neutral-300"
                  />
                </label>

                {eventsState.isQuickQueryUuid ? (
                  <div
                    role="group"
                    aria-label="UUID match target"
                    className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full border border-neutral-50 bg-base-white p-1"
                  >
                    {UUID_TARGET_OPTIONS.map((opt) => {
                      const active = eventsState.uuidField === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => eventsState.setUuidField(opt.value)}
                          className={cn(
                            'inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full px-3 font-body text-xs leading-none font-bold transition-colors',
                            active
                              ? 'bg-ink-strong text-base-white'
                              : 'text-neutral-500 hover:text-ink-strong',
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <AuditTrailFilterPanel
                filters={eventsState.filters}
                onApply={eventsState.setFilters}
              />

              <button
                type="button"
                onClick={() => exportAuditEventsCsv(eventsState.visibleRows, eventsState.year)}
                disabled={eventsState.visibleRows.length === 0 || eventsState.isLoading}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-neutral-50 bg-base-white px-4 font-body text-[13px] leading-none font-bold text-ink-strong transition-colors hover:bg-cream-dark focus-visible:outline-3 focus-visible:outline-primary-200 disabled:pointer-events-none disabled:opacity-50"
              >
                <Image
                  src="/export-csv.svg"
                  alt=""
                  width={16}
                  height={16}
                  className="size-4 shrink-0"
                />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {eventsState.isLoading ? (
            <div className="space-y-4 p-6" aria-label="Loading audit events">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="flex items-center gap-4">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="hidden h-4 w-28 sm:block" />
                </div>
              ))}
            </div>
          ) : eventsState.error ? (
            <ErrorState
              heading="Unable to load audit events"
              description={eventsState.error}
              onRetry={eventsState.retry}
              className="min-h-[340px] px-4 py-12"
            />
          ) : eventsState.visibleRows.length === 0 ? (
            <EmptyState
              illustration={<EmptyStateIllustration variant="transactions" />}
              heading={
                eventsState.hasLocalFilters
                  ? 'No matching audit events'
                  : 'No audit events in this 30-day window'
              }
              description={
                eventsState.hasLocalFilters
                  ? 'Try broadening your filter criteria or adjusting the 31-day date window.'
                  : 'Requests across SFCL services within the selected window will appear here.'
              }
              actions={
                eventsState.hasLocalFilters ? (
                  <button
                    type="button"
                    onClick={eventsState.clearFilters}
                    className={emptyStateActionVariants({ variant: 'outline' })}
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
              className="min-h-[340px] px-4 py-12"
            />
          ) : (
            <>
              <div className="scrollbar-thin w-full overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[920px] border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-25 text-left">
                      <th className="px-5 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        Actor
                      </th>
                      <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        Action & route
                      </th>
                      <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        Service & target
                      </th>
                      <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        Outcome
                      </th>
                      <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        IP & client
                      </th>
                      <th className="px-5 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                        Recorded at
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventsState.visibleRows.map((entry) => (
                      <tr
                        key={entry.eventId}
                        onClick={() => eventsState.setSelected(entry)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            eventsState.setSelected(entry);
                          }
                        }}
                        tabIndex={0}
                        aria-label={`View audit event ${entry.actionLabel} (${entry.statusCode})`}
                        className="cursor-pointer border-b border-neutral-25/60 transition-colors last:border-b-0 hover:bg-neutral-25/50 focus-visible:bg-neutral-25/60 focus-visible:outline-none"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <AvatarInitials name={entry.actorRole} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-body text-[13px] font-bold text-ink-strong">
                                {entry.actorRole}
                              </p>
                              <p className="truncate font-mono text-[11px] font-medium text-[#9E9791]">
                                {entry.shortActorId
                                  ? `ID · ${entry.shortActorId}`
                                  : entry.serviceCall
                                    ? 'Service call'
                                    : 'Unauthenticated'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="max-w-[250px] px-4 py-3.5">
                          <p className="truncate font-body text-[13px] font-bold text-ink-strong">
                            {entry.actionLabel}
                          </p>
                          <p className="truncate font-mono text-[11px] font-medium text-[#9E9791]">
                            {entry.method} {entry.route}
                          </p>
                        </td>

                        <td className="max-w-[220px] px-4 py-3.5">
                          <p className="truncate font-body text-[13px] font-bold text-ink-strong">
                            {entry.service}
                          </p>
                          <p className="truncate font-body text-[11px] font-medium text-[#9E9791]">
                            {entry.shortTargetId
                              ? `Target · ${entry.shortTargetId}`
                              : formatRetentionClassLabel(entry.retentionClass)}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge
                                tone={getAuditStatusTone(entry.statusCode, entry.ownerMismatch)}
                              >
                                {entry.statusCode}
                              </StatusBadge>
                              {entry.ownerMismatch ? (
                                <span
                                  title="Owner mismatch signal"
                                  className="inline-flex h-[25px] items-center gap-1.5 rounded-full bg-error-50 px-2.5 font-body text-[11px] leading-none font-bold whitespace-nowrap text-error-700"
                                >
                                  <Warning2
                                    variant="Linear"
                                    aria-hidden="true"
                                    className="size-3.5 shrink-0"
                                  />
                                  <span>Mismatch</span>
                                </span>
                              ) : null}
                            </div>
                            <span className="font-numeric text-[11px] font-medium text-[#9E9791] tabular-nums">
                              {entry.durationMs !== null ? `${entry.durationMs} ms` : '—'}
                            </span>
                          </div>
                        </td>

                        <td className="max-w-[180px] whitespace-nowrap px-4 py-3.5">
                          <p className="font-numeric text-[13px] font-bold text-ink-strong tabular-nums">
                            {entry.ip}
                          </p>
                          <p className="truncate font-body text-[11px] font-medium text-[#9E9791]">
                            {entry.deviceSummary}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5">
                          <p className="font-numeric text-[13px] font-bold text-ink-strong tabular-nums">
                            {formatAuditTimestamp(entry.createdAt)}
                          </p>
                          <p className="font-mono text-[11px] font-medium text-[#9E9791]">
                            {entry.shortEventId}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-neutral-25 px-5 py-4">
                <Pagination
                  page={eventsState.page}
                  pageCount={eventsState.pageCount}
                  onPageChange={eventsState.setPage}
                  summary={`Showing ${eventsState.startItem}–${eventsState.endItem} of ${eventsState.totalCount.toLocaleString('en-NG')}`}
                />
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* TAB 2: LEGAL HOLDS */}
      {activeTab === 'holds' && canAccessHolds ? (
        <div className="overflow-hidden rounded-card border border-neutral-25 bg-cream">
          <div className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Filter legal holds by status"
              className="flex flex-wrap items-center gap-2"
            >
              {AUDIT_HOLD_STATUS_TABS.map((tab) => {
                const isActive = holdsState.statusFilter === tab.value;
                const tabCount = holdsState.statusCounts[tab.value];
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => holdsState.setStatusFilter(tab.value)}
                    className={cn(
                      filterPillBaseClass,
                      isActive
                        ? 'border-ink-strong bg-ink-strong text-base-white'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-cream-dark',
                    )}
                  >
                    <span>{tab.label}</span>
                    {tabCount > 0 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          pillCountBadgeBaseClass,
                          isActive
                            ? 'bg-base-white text-ink-strong'
                            : tab.value === 'REQUESTED'
                              ? 'bg-primary-500 text-base-white'
                              : 'bg-neutral-50 text-neutral-800',
                        )}
                      >
                        {tabCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => exportAuditHoldsCsv(holdsState.holds)}
              disabled={holdsState.holds.length === 0 || holdsState.isLoading}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-neutral-50 bg-base-white px-4 font-body text-[13px] leading-none font-bold text-ink-strong transition-colors hover:bg-cream-dark focus-visible:outline-3 focus-visible:outline-primary-200 disabled:pointer-events-none disabled:opacity-50"
            >
              <Image
                src="/export-csv.svg"
                alt=""
                width={16}
                height={16}
                className="size-4 shrink-0"
              />
              <span>Export CSV</span>
            </button>
          </div>

          {holdsState.isLoading ? (
            <div className="space-y-4 p-6" aria-label="Loading legal holds">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex items-center gap-4">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-72" />
                  </div>
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
              ))}
            </div>
          ) : holdsState.error ? (
            <ErrorState
              heading="Unable to load legal holds"
              description={holdsState.error}
              onRetry={holdsState.reload}
              className="min-h-[320px] px-4 py-12"
            />
          ) : holdsState.holds.length === 0 ? (
            <EmptyState
              illustration={<EmptyStateIllustration variant="transactions" />}
              heading={
                holdsState.statusFilter !== 'ALL'
                  ? 'No legal holds in this status'
                  : 'No legal holds yet'
              }
              description={
                holdsState.statusFilter !== 'ALL'
                  ? 'Switch to All holds to see historical or active preservation requests.'
                  : 'Legal holds stop matching audit records from expiring during fraud, dispute, or regulatory investigations.'
              }
              actions={
                holdsState.statusFilter !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => holdsState.setStatusFilter('ALL')}
                    className={emptyStateActionVariants({ variant: 'outline' })}
                  >
                    Show all holds
                  </button>
                ) : canRequestHold ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => openNewHoldModal(null)}
                    className="h-10 gap-2 rounded-full px-4 py-0 font-body text-[13px] leading-none font-bold"
                  >
                    <Plus className="size-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                    <span>Request a legal hold</span>
                  </Button>
                ) : undefined
              }
              className="min-h-[320px] px-4 py-12"
            />
          ) : (
            <div className="scrollbar-thin w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[860px] border-collapse">
                <thead>
                  <tr className="border-b border-neutral-25 text-left">
                    <th className="px-5 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                      Case & reason
                    </th>
                    <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                      Preserved window & scope
                    </th>
                    <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                      Requested by
                    </th>
                    <th className="px-4 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                      Status
                    </th>
                    <th className="px-5 py-3.5 font-body text-[11px] font-bold tracking-wider text-neutral-300 uppercase">
                      Archive copy
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {holdsState.holds.map((hold) => {
                    const isOwn = isOwnAuditHoldRequest(
                      hold,
                      currentStaffId,
                      currentStaffEmail,
                    );
                    return (
                      <tr
                        key={hold.id}
                        onClick={() => holdsState.setSelectedHold(hold)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            holdsState.setSelectedHold(hold);
                          }
                        }}
                        tabIndex={0}
                        aria-label={`View legal hold ${hold.caseId} (${formatHoldStatusLabel(hold.status)})`}
                        className="cursor-pointer border-b border-neutral-25/60 transition-colors last:border-b-0 hover:bg-neutral-25/50 focus-visible:bg-neutral-25/60 focus-visible:outline-none"
                      >
                        <td className="max-w-[270px] px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="grid size-9 shrink-0 place-items-center rounded-full border border-neutral-25 bg-base-white text-ink-strong"
                            >
                              <ShieldSecurity variant="Linear" className="size-4.5 shrink-0" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-body text-[13px] font-bold text-ink-strong">
                                {hold.caseId}
                              </p>
                              <p className="truncate font-body text-[11px] font-medium text-[#9E9791]">
                                {hold.reason}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="max-w-[250px] px-4 py-3.5">
                          <p className="font-numeric text-[13px] font-bold text-ink-strong tabular-nums">
                            {formatAuditDateOnly(hold.fromAt)} – {formatAuditDateOnly(hold.toAt)}
                          </p>
                          <p className="truncate font-body text-[11px] font-medium text-[#9E9791]">
                            {summarizeHoldFilters(hold.filters)}
                          </p>
                        </td>

                        <td className="max-w-[200px] px-4 py-3.5">
                          <p className="truncate font-body text-[13px] font-bold text-ink-strong">
                            {hold.requestedByEmail || hold.requestedBy || '—'}
                          </p>
                          <p className="font-numeric text-[11px] font-medium text-[#9E9791] tabular-nums">
                            {isOwn
                              ? 'You · Dual-control required'
                              : formatAuditTimestamp(hold.createdAt)}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge tone={getHoldStatusTone(hold.status)}>
                            {formatHoldStatusLabel(hold.status)}
                          </StatusBadge>
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5">
                          <p className="font-numeric text-[13px] font-bold text-ink-strong tabular-nums">
                            {hold.copiedObjects !== null
                              ? `${hold.copiedObjects.toLocaleString('en-NG')} copied`
                              : hold.status === 'ACTIVE'
                                ? 'Copying…'
                                : '—'}
                          </p>
                          <p className="font-body text-[11px] font-medium text-[#9E9791]">
                            {hold.copiedAt
                              ? formatAuditDateOnly(hold.copiedAt)
                              : hold.reviewedByEmail
                                ? `Reviewed by ${hold.reviewedByEmail}`
                                : 'Awaiting review'}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <AuditEntryDetailSheet
        entry={eventsState.selected}
        onClose={() => eventsState.setSelected(null)}
        onFilterCorrelation={eventsState.filterByCorrelationId}
        canRequestHold={canRequestHold}
        onRequestHold={(prefill) => {
          eventsState.setSelected(null);
          openNewHoldModal(prefill);
        }}
      />

      <AuditHoldDetailSheet
        hold={holdsState.selectedHold}
        onClose={() => holdsState.setSelectedHold(null)}
        currentStaffId={currentStaffId}
        currentStaffEmail={currentStaffEmail}
        canApproveHold={canApproveHold}
        onHoldUpdated={holdsState.upsertHold}
      />

      <RequestAuditHoldModal
        open={holdModalOpen}
        onOpenChange={setHoldModalOpen}
        prefill={holdPrefill}
        onCreated={(created) => {
          holdsState.upsertHold(created);
          setActiveTab('holds');
          holdsState.setSelectedHold(created);
        }}
      />
    </div>
  );
}
