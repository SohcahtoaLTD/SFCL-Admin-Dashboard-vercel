import { isInternalOrTechnicalError, type ApiValidationError } from '@/lib/api-client';
import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import {
  DEFAULT_AUDIT_EVENTS_PER_PAGE,
  buildAuditEventsQueryString,
  classifyAuditEventFull404,
  parseAuditEventFullResponse,
  parseAuditEventsResponse,
  parseAuditHoldResponse,
  parseAuditHoldsListResponse,
} from '../mappers';
import type {
  AuditEventFullLookupResult,
  AuditEventsQueryParams,
  AuditHoldRecord,
  AuditHoldStatus,
  CreateAuditHoldPayload,
  PaginatedAuditEvents,
} from '../types/audit-trail';

export class AuditActionError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly validationErrors: ApiValidationError[];

  constructor(
    message: string,
    status: number,
    options?: { code?: string; validationErrors?: ApiValidationError[] },
  ) {
    super(message);
    this.name = 'AuditActionError';
    this.status = status;
    this.code = options?.code;
    this.validationErrors = options?.validationErrors ?? [];
  }
}

interface ParsedBackendError {
  message?: string;
  rawMessage?: string;
  code?: string;
  validationErrors: ApiValidationError[];
}

async function extractAuditBackendError(response: Response): Promise<ParsedBackendError> {
  try {
    const body = (await response.json()) as {
      error?: string | { message?: string; code?: string };
      message?: string;
      meta?: { errors?: Array<{ property?: unknown; message?: unknown }> };
    };

    const rawMessage =
      (typeof body?.error === 'string' ? body.error : body?.error?.message) ||
      (typeof body?.message === 'string' ? body.message : undefined);

    const code =
      typeof body?.error === 'object' && typeof body.error?.code === 'string'
        ? body.error.code
        : undefined;

    const validationErrors: ApiValidationError[] = (body?.meta?.errors ?? []).flatMap((entry) => {
      if (typeof entry?.message !== 'string' || !entry.message.trim()) return [];
      const trimmed = entry.message.trim();
      if (isInternalOrTechnicalError(trimmed)) return [];
      return [
        {
          ...(typeof entry.property === 'string' && entry.property.trim()
            ? { property: entry.property.trim() }
            : {}),
          message: trimmed,
        },
      ];
    });

    const safeMessage =
      typeof rawMessage === 'string' &&
      rawMessage.trim() &&
      response.status < 500 &&
      response.status !== 429 &&
      !isInternalOrTechnicalError(rawMessage.trim())
        ? rawMessage.trim()
        : undefined;

    return {
      message: safeMessage,
      rawMessage: typeof rawMessage === 'string' ? rawMessage.trim() : undefined,
      code,
      validationErrors,
    };
  } catch {
    return { validationErrors: [] };
  }
}

function defaultStatusMessage(status: number, fallback: string): string {
  if (status === 403) return 'You do not have permission to perform this audit action.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  return fallback;
}

/** Searches audit events (`GET /api/user/admin/audit/events`). */
export async function fetchAuditEventsClient(
  params: AuditEventsQueryParams,
  signal?: AbortSignal,
): Promise<PaginatedAuditEvents> {
  const query = buildAuditEventsQueryString(params);
  const response = await fetch(`/api/authenticated/api/user/admin/audit/events?${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    throw new AuditActionError(
      message ||
        validationErrors[0]?.message ||
        defaultStatusMessage(response.status, 'Unable to load audit events. Please try again.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditEventsResponse(
    payload,
    params.page ?? 1,
    params.per_page ?? DEFAULT_AUDIT_EVENTS_PER_PAGE,
  );
}

/**
 * Fetches one event in full (`GET /api/user/admin/audit/events/:eventId/full`).
 * Returns a `summary_only` outcome for the 404 cases where only the summary record is available.
 */
export async function fetchAuditEventFullClient(
  eventId: string,
  signal?: AbortSignal,
): Promise<AuditEventFullLookupResult> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/audit/events/${encodeURIComponent(eventId)}/full`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    },
  );

  if (response.status === 404) {
    const { message, rawMessage } = await extractAuditBackendError(response);
    const classified = classifyAuditEventFull404(message ?? rawMessage);
    return {
      kind: 'summary_only',
      reason: classified.reason,
      message: classified.message,
    };
  }

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    throw new AuditActionError(
      message ||
        defaultStatusMessage(
          response.status,
          'Unable to load full audit record. Please try again.',
        ),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return {
    kind: 'found',
    detail: parseAuditEventFullResponse(payload),
  };
}

/** Lists legal holds (`GET /api/user/admin/audit/holds?status=...`). */
export async function fetchAuditHoldsClient(
  status?: AuditHoldStatus,
  signal?: AbortSignal,
): Promise<AuditHoldRecord[]> {
  const search = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`/api/authenticated/api/user/admin/audit/holds${search}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    throw new AuditActionError(
      message ||
        defaultStatusMessage(response.status, 'Unable to load legal holds. Please try again.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldsListResponse(payload);
}

/** Fetches one legal hold (`GET /api/user/admin/audit/holds/:id`). */
export async function fetchAuditHoldByIdClient(
  holdId: string,
  signal?: AbortSignal,
): Promise<AuditHoldRecord> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/audit/holds/${encodeURIComponent(holdId)}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    throw new AuditActionError(
      message ||
        (response.status === 404
          ? 'Legal hold not found.'
          : defaultStatusMessage(
              response.status,
              'Unable to load legal hold details. Please try again.',
            )),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldResponse(payload);
}

/** Requests a new legal hold (`POST /api/user/admin/audit/holds`). */
export async function requestAuditHoldClient(
  body: CreateAuditHoldPayload,
): Promise<AuditHoldRecord> {
  const response = await fetch('/api/authenticated/api/user/admin/audit/holds', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    if (response.status === 409) {
      throw new AuditActionError(
        message || 'A hold with this case ID already exists.',
        response.status,
        { code, validationErrors },
      );
    }
    throw new AuditActionError(
      message ||
        validationErrors[0]?.message ||
        defaultStatusMessage(response.status, 'Unable to submit legal hold request.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldResponse(payload);
}

/** Approves a pending legal hold (`POST /api/user/admin/audit/holds/:id/approve`). */
export async function approveAuditHoldClient(
  holdId: string,
  note?: string,
): Promise<AuditHoldRecord> {
  const trimmedNote = note?.trim();
  const response = await fetch(
    `/api/authenticated/api/user/admin/audit/holds/${encodeURIComponent(holdId)}/approve`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(trimmedNote ? { note: trimmedNote } : {}),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    if (response.status === 409) {
      throw new AuditActionError(
        message || 'This hold has already been reviewed by another admin.',
        response.status,
        { code, validationErrors },
      );
    }
    throw new AuditActionError(
      message ||
        defaultStatusMessage(response.status, 'Unable to approve this legal hold.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldResponse(payload);
}

/** Rejects a pending legal hold (`POST /api/user/admin/audit/holds/:id/reject`). */
export async function rejectAuditHoldClient(
  holdId: string,
  note: string,
): Promise<AuditHoldRecord> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/audit/holds/${encodeURIComponent(holdId)}/reject`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: note.trim() }),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    if (response.status === 409) {
      throw new AuditActionError(
        message || 'This hold has already been reviewed by another admin.',
        response.status,
        { code, validationErrors },
      );
    }
    throw new AuditActionError(
      message || defaultStatusMessage(response.status, 'Unable to reject this legal hold.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldResponse(payload);
}

/** Releases an active legal hold (`PATCH /api/user/admin/audit/holds/:id/release`). */
export async function releaseAuditHoldClient(
  holdId: string,
  note: string,
): Promise<AuditHoldRecord> {
  const response = await fetch(
    `/api/authenticated/api/user/admin/audit/holds/${encodeURIComponent(holdId)}/release`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: note.trim() }),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    const { message, code, validationErrors } = await extractAuditBackendError(response);
    if (response.status === 409) {
      throw new AuditActionError(
        message || 'Only an active legal hold can be released.',
        response.status,
        { code, validationErrors },
      );
    }
    throw new AuditActionError(
      message || defaultStatusMessage(response.status, 'Unable to release this legal hold.'),
      response.status,
      { code, validationErrors },
    );
  }

  const payload: unknown = await response.json();
  return parseAuditHoldResponse(payload);
}
