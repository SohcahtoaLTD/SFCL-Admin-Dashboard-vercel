import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import {
  AuditTrailView,
  DEFAULT_AUDIT_EVENTS_PER_PAGE,
  resolveAuditEventsDateWindow,
  type AuditHoldRecord,
  type AuditTrailTab,
  type PaginatedAuditEvents,
} from '@/features/audit-trail';
import { getAuditEvents, getAuditHolds } from '@/features/audit-trail/server';
import {
  canApproveAuditHold,
  canReadAuditLogs,
  canRequestAuditHold,
  getCurrentUserProfile,
} from '@/lib/server/auth-session';
import { getServerReportingYear } from '@/lib/server/reporting-year';
import AuditTrailLoading from './loading';

export const metadata: Metadata = {
  title: 'Audit Trail',
  robots: { index: false, follow: false },
};

async function AuditTrailContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; service?: string | string[] }>;
}) {
  await connection();

  const [params, profile, reportingYear] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    getServerReportingYear(),
  ]);

  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const rawService = Array.isArray(params.service) ? params.service[0] : params.service;
  const initialService = rawService?.trim() ?? '';
  const requestedTab: AuditTrailTab = rawTab === 'holds' ? 'holds' : 'events';

  // If `/api/user/admin/me` returned an empty fallback profile, allow the screen to attempt the
  // request so the backend remains the source of truth rather than locking out valid sessions.
  const hasResolvedProfile = profile.userType.length > 0;
  const canRead = hasResolvedProfile ? canReadAuditLogs(profile) : true;
  const canRequest = hasResolvedProfile ? canRequestAuditHold(profile) : false;
  const canApprove = hasResolvedProfile ? canApproveAuditHold(profile) : false;
  const canViewHolds = canRead || canRequest || canApprove;

  let initialEvents: PaginatedAuditEvents | null = null;
  let initialEventsError: string | null = null;
  let initialHolds: AuditHoldRecord[] | undefined = undefined;
  let initialHoldsError: string | null = null;

  const dateWindow = resolveAuditEventsDateWindow({
    dateRange: 'thirty_days',
    reportingYear,
  });

  const [eventsResult, holdsResult] = await Promise.allSettled([
    canRead
      ? getAuditEvents({
          from: dateWindow.fromIso,
          to: dateWindow.toIso,
          ...(initialService ? { service: initialService } : {}),
          page: 1,
          per_page: DEFAULT_AUDIT_EVENTS_PER_PAGE,
        })
      : Promise.resolve(null),
    canViewHolds ? getAuditHolds() : Promise.resolve(undefined),
  ]);

  if (eventsResult.status === 'fulfilled') {
    initialEvents = eventsResult.value;
  } else {
    initialEventsError =
      eventsResult.reason instanceof Error
        ? eventsResult.reason.message
        : 'Unable to load audit events. Please try again.';
  }

  if (holdsResult.status === 'fulfilled') {
    initialHolds = holdsResult.value;
  } else {
    initialHoldsError =
      holdsResult.reason instanceof Error
        ? holdsResult.reason.message
        : 'Unable to load legal holds. Please try again.';
  }

  return (
    <AuditTrailView
      key={`${requestedTab}:${initialService}`}
      initialTab={requestedTab}
      initialService={initialService}
      initialEvents={initialEvents}
      initialEventsError={initialEventsError}
      initialHolds={initialHolds}
      initialHoldsError={initialHoldsError}
      canReadEvents={canRead}
      canRequestHold={canRequest}
      canApproveHold={canApprove}
      currentStaffId={profile.staffId}
      currentStaffEmail={profile.email}
    />
  );
}

export default function AuditTrailPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; service?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<AuditTrailLoading />}>
      <AuditTrailContent searchParams={searchParams} />
    </Suspense>
  );
}
