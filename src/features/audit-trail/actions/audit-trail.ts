import 'server-only';
import { authenticatedServerFetch } from '@/lib/server/auth-session';
import { isInternalOrTechnicalError } from '@/lib/api-client';
import {
  DEFAULT_AUDIT_EVENTS_PER_PAGE,
  buildAuditEventsQueryString,
  parseAuditEventsResponse,
  parseAuditHoldsListResponse,
} from '../mappers';
import type {
  AuditEventsQueryParams,
  AuditHoldRecord,
  AuditHoldStatus,
  PaginatedAuditEvents,
} from '../types/audit-trail';

async function readSafeServerError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as {
      error?: string | { message?: string };
      message?: string;
    };
    const raw =
      (typeof body?.error === 'string' ? body.error : body?.error?.message) || body?.message;
    if (typeof raw === 'string' && raw.trim() && !isInternalOrTechnicalError(raw.trim())) {
      return raw.trim();
    }
  } catch {
    // Fall back to default copy below.
  }

  if (response.status === 403) {
    return 'You do not have permission to view these audit records.';
  }
  if (response.status === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return fallback;
}

export async function getAuditEvents(
  params: AuditEventsQueryParams,
): Promise<PaginatedAuditEvents> {
  const query = buildAuditEventsQueryString(params);
  const response = await authenticatedServerFetch(`/api/user/admin/audit/events?${query}`);
  if (!response.ok) {
    const message = await readSafeServerError(
      response,
      'Unable to load audit events. Please try again.',
    );
    throw new Error(message);
  }

  const payload: unknown = await response.json();
  return parseAuditEventsResponse(
    payload,
    params.page ?? 1,
    params.per_page ?? DEFAULT_AUDIT_EVENTS_PER_PAGE,
  );
}

export async function getAuditHolds(status?: AuditHoldStatus): Promise<AuditHoldRecord[]> {
  const search = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await authenticatedServerFetch(`/api/user/admin/audit/holds${search}`);
  if (!response.ok) {
    const message = await readSafeServerError(
      response,
      'Unable to load legal holds. Please try again.',
    );
    throw new Error(message);
  }

  const payload: unknown = await response.json();
  return parseAuditHoldsListResponse(payload);
}

/**
 * Safely fetches `REQUESTED` legal holds for Home's Needs Attention panel.
 * Returns an empty array if the signed-in staff lacks audit-log permissions or the service is unreachable.
 */
export async function getPendingAuditHolds(): Promise<AuditHoldRecord[]> {
  try {
    return await getAuditHolds('REQUESTED');
  } catch {
    return [];
  }
}
