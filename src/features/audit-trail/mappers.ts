import type { StatusTone } from '@/components/ui/status-badge';
import type {
  AuditDateRangePreset,
  AuditEventFullDetail,
  AuditEventFullMeta,
  AuditEventFullRecord,
  AuditEventSignalTab,
  AuditEventSummary,
  AuditEventSummaryOnlyReason,
  AuditEventsQueryParams,
  AuditEventsUiFilters,
  AuditHoldFilterCriteria,
  AuditHoldRecord,
  AuditHoldStatus,
  PaginatedAuditEvents,
} from './types/audit-trail';

export const DEFAULT_AUDIT_EVENTS_PER_PAGE = 50;
export const MAX_AUDIT_EVENTS_PER_PAGE = 200;
export const MAX_AUDIT_EVENTS_RANGE_DAYS = 31;
export const MAX_AUDIT_HOLD_RANGE_DAYS = 366;

export const KNOWN_AUDIT_SERVICES = [
  'api-gateway',
  'user-service',
  'account-service',
  'transactions-service',
  'loans-service',
  'save-invest-service',
] as const;

export const AUDIT_EVENT_SIGNAL_TABS: readonly {
  value: AuditEventSignalTab;
  label: string;
}[] = [
  { value: 'all', label: 'All events' },
  { value: 'owner_mismatch', label: 'Owner mismatch' },
  { value: 'forbidden', label: 'Refused (403)' },
];

export const AUDIT_DATE_RANGE_OPTIONS: readonly (readonly [AuditDateRangePreset, string])[] = [
  ['today', 'Today'],
  ['seven_days', 'Last 7 days'],
  ['thirty_days', 'Last 30 days'],
  ['custom', 'Custom'],
];

export const AUDIT_HOLD_STATUS_TABS: readonly {
  value: 'ALL' | AuditHoldStatus;
  label: string;
}[] = [
  { value: 'ALL', label: 'All holds' },
  { value: 'REQUESTED', label: 'Pending review' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'REJECTED', label: 'Rejected' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO_DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const val = record[key];
  return typeof val === 'string' ? val.trim() : '';
}

function readNullableString(record: Record<string, unknown>, key: string): string | null {
  const val = record[key];
  if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return null;
}

function readFiniteNumber(record: Record<string, unknown>, key: string): number | null {
  const val = record[key];
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function readBoolean(record: Record<string, unknown>, key: string, fallback = false): boolean {
  const val = record[key];
  if (typeof val === 'boolean') return val;
  if (val === 'true') return true;
  if (val === 'false') return false;
  return fallback;
}

export function isUuidString(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

export function shortenIdentifier(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > 12 ? trimmed.slice(0, 8) : trimmed;
}

/** Formats an ISO timestamp as `07 Dec 2026, 14:22` (UTC-safe deterministic output). */
export function formatAuditTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

/** Formats an ISO timestamp including seconds as `07 Dec 2026, 14:22:05 UTC`. */
export function formatAuditTimestampPrecise(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const seconds = String(date.getUTCSeconds()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hours}:${minutes}:${seconds} UTC`;
}

/** Formats an ISO timestamp as a concise date `01 Nov 2026`. */
export function formatAuditDateOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/** Converts PascalCase/camelCase actions like `TransferFunds` to `Transfer funds`. */
export function humanizeAuditAction(action: string, method?: string, route?: string): string {
  const trimmed = action.trim();
  if (!trimmed) {
    if (method && route) return `${method.toUpperCase()} ${route}`;
    return route || method || 'Request';
  }
  if (trimmed.includes(' ')) return trimmed;

  const spaced = trimmed
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

  if (!spaced) return trimmed;
  return (
    spaced.charAt(0).toUpperCase() +
    spaced
      .slice(1)
      .replace(/\b(Kyc|Bvn|Nin|Otp|Csv|Id|Ip|Api|Jwt|Mfa)\b/gi, (match) => match.toUpperCase())
      .replace(/\b([A-Z][a-z]+)\b/g, (word) => word.toLowerCase())
  );
}

/** Summarizes a User-Agent header into a compact app/browser + OS label. */
export function summarizeUserAgent(userAgent: string): string {
  const ua = userAgent.trim();
  if (!ua) return '—';

  const sfclMatch = ua.match(/^SFCL\/([^\s(]+)(?:\s*\(([^)]+)\))?/i);
  if (sfclMatch) {
    const version = sfclMatch[1];
    const os = sfclMatch[2]?.split(';')[0]?.trim();
    return os ? `SFCL ${version} · ${os}` : `SFCL ${version}`;
  }

  if (/^node$/i.test(ua) || /^node-fetch/i.test(ua) || /^undici/i.test(ua)) {
    return 'Node.js';
  }
  if (/^axios\//i.test(ua)) {
    return 'Gateway proxy';
  }

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/PostmanRuntime/i.test(ua)) browser = 'Postman';
  else if (/curl\//i.test(ua)) browser = 'curl';

  let os = '';
  if (/\b(?:iPhone|iPad|iOS)\b/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  if (browser && os) return `${browser} · ${os}`;
  if (browser || os) return browser || os;
  return ua.length > 28 ? `${ua.slice(0, 26)}…` : ua;
}

export function formatActorRoleLabel(role: string, serviceCall: boolean, service: string): string {
  if (serviceCall) {
    return service ? `Service · ${service}` : 'Internal service';
  }
  const normalized = role.trim().toUpperCase();
  if (!normalized) return 'Anonymous';
  if (normalized === 'SUPER_ADMIN') return 'Super Admin';
  if (normalized === 'ADMIN') return 'Admin';
  if (normalized === 'STAFF') return 'Staff';
  if (normalized === 'CUSTOMER') return 'Customer';
  if (normalized === 'CORPORATE') return 'Corporate';
  return role
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatRetentionClassLabel(retentionClass: string): string {
  switch (retentionClass.trim().toLowerCase()) {
    case 'routine':
      return 'Routine (120 days)';
    case 'staff':
      return 'Staff (2 years)';
    case 'money':
      return 'Money (7 years)';
    case 'admin':
      return 'Admin (7 years)';
    default:
      return retentionClass || 'Standard';
  }
}

export function getAuditStatusTone(statusCode: number, ownerMismatch = false): StatusTone {
  if (ownerMismatch) return 'error';
  if (statusCode >= 500) return 'error';
  if (statusCode === 401 || statusCode === 403) return 'warning';
  if (statusCode >= 400) return 'error';
  if (statusCode >= 200 && statusCode < 300) return 'success';
  return 'neutral';
}

export function getHoldStatusTone(status: AuditHoldStatus): StatusTone {
  switch (status) {
    case 'REQUESTED':
      return 'warning';
    case 'ACTIVE':
      return 'success';
    case 'REJECTED':
      return 'error';
    case 'RELEASED':
      return 'neutral';
  }
}

export function formatHoldStatusLabel(status: AuditHoldStatus): string {
  switch (status) {
    case 'REQUESTED':
      return 'Pending review';
    case 'ACTIVE':
      return 'Active';
    case 'RELEASED':
      return 'Released';
    case 'REJECTED':
      return 'Rejected';
  }
}

function parseUtcDateOnly(isoDate: string): Date | null {
  const match = isoDate.trim().match(ISO_DATE_ONLY_PATTERN);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, monthIndex, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== monthIndex ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatUtcDateOnly(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Validates an inclusive calendar `fromDate`..`toDate` (`YYYY-MM-DD`) window against
 * the backend's max day span (`31` days for event search, `366` days for legal holds).
 */
export function validateAuditDateWindow(
  fromDate: string,
  toDate: string,
  maxDays = MAX_AUDIT_EVENTS_RANGE_DAYS,
): string | undefined {
  if (!fromDate || !toDate) return 'Choose both start and end dates.';
  const start = parseUtcDateOnly(fromDate);
  const end = parseUtcDateOnly(toDate);
  if (!start || !end) return 'Enter valid dates.';
  if (end.getTime() < start.getTime()) return 'End date cannot be earlier than start date.';

  const inclusiveDays = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (inclusiveDays > maxDays) {
    return `Date range can cover at most ${maxDays} days (selected ${inclusiveDays} days).`;
  }
  return undefined;
}

/**
 * Converts an inclusive `YYYY-MM-DD` start and end date into backend `from` and exclusive `to`
 * ISO UTC timestamps (`to` is 00:00:00.000Z of the day after `toDate`).
 */
export function toExclusiveUtcIsoRange(
  fromDate: string,
  toDate: string,
): { fromIso: string; toIso: string } | null {
  const start = parseUtcDateOnly(fromDate);
  const end = parseUtcDateOnly(toDate);
  if (!start || !end || end.getTime() < start.getTime()) return null;

  return {
    fromIso: start.toISOString(),
    toIso: addUtcDays(end, 1).toISOString(),
  };
}

/**
 * Resolves a valid `<= 31`-day `[from, to)` UTC window for `GET /api/user/admin/audit/events`.
 * When viewing a past reporting year in the global TopBar, presets anchor to Dec 31 of that year.
 */
export function resolveAuditEventsDateWindow({
  dateRange,
  dateFrom,
  dateTo,
  reportingYear,
  now = new Date(),
}: {
  dateRange: AuditDateRangePreset;
  dateFrom?: string;
  dateTo?: string;
  reportingYear?: number;
  now?: Date;
}): { fromIso: string; toIso: string; fromDate: string; toDate: string } {
  if (dateRange === 'custom' && dateFrom && dateTo) {
    const validationError = validateAuditDateWindow(dateFrom, dateTo, MAX_AUDIT_EVENTS_RANGE_DAYS);
    const converted = !validationError ? toExclusiveUtcIsoRange(dateFrom, dateTo) : null;
    if (converted) {
      return {
        ...converted,
        fromDate: dateFrom,
        toDate: dateTo,
      };
    }
  }

  const currentUtcYear = now.getUTCFullYear();
  const anchorEndInclusive =
    typeof reportingYear === 'number' && reportingYear < currentUtcYear
      ? new Date(Date.UTC(reportingYear, 11, 31))
      : typeof reportingYear === 'number' && reportingYear > currentUtcYear
        ? new Date(Date.UTC(reportingYear, 0, 30))
        : new Date(Date.UTC(currentUtcYear, now.getUTCMonth(), now.getUTCDate()));

  const daysBack = dateRange === 'today' ? 0 : dateRange === 'seven_days' ? 6 : 29;
  const startInclusive = addUtcDays(anchorEndInclusive, -daysBack);
  const endExclusive = addUtcDays(anchorEndInclusive, 1);

  return {
    fromIso: startInclusive.toISOString(),
    toIso: endExclusive.toISOString(),
    fromDate: formatUtcDateOnly(startInclusive),
    toDate: formatUtcDateOnly(anchorEndInclusive),
  };
}

export function buildAuditEventsQueryString(params: AuditEventsQueryParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set('from', params.from);
  searchParams.set('to', params.to);

  if (params.actor_id?.trim()) searchParams.set('actor_id', params.actor_id.trim());
  if (params.target_id?.trim()) searchParams.set('target_id', params.target_id.trim());
  if (params.service?.trim()) searchParams.set('service', params.service.trim());
  if (params.route?.trim()) searchParams.set('route', params.route.trim());
  if (params.action?.trim()) searchParams.set('action', params.action.trim());
  if (params.correlation_id?.trim()) {
    searchParams.set('correlation_id', params.correlation_id.trim());
  }
  if (
    typeof params.status_code === 'number' &&
    Number.isInteger(params.status_code) &&
    params.status_code >= 100 &&
    params.status_code <= 599
  ) {
    searchParams.set('status_code', String(params.status_code));
  }
  if (params.owner_mismatch === true) {
    searchParams.set('owner_mismatch', 'true');
  }

  const page =
    typeof params.page === 'number' && Number.isInteger(params.page) && params.page > 0
      ? params.page
      : 1;
  const perPage =
    typeof params.per_page === 'number' && Number.isInteger(params.per_page) && params.per_page > 0
      ? Math.min(MAX_AUDIT_EVENTS_PER_PAGE, params.per_page)
      : DEFAULT_AUDIT_EVENTS_PER_PAGE;

  searchParams.set('page', String(page));
  searchParams.set('per_page', String(perPage));

  return searchParams.toString();
}

export function countActiveAuditEventFilters(filters: AuditEventsUiFilters): number {
  let count = 0;
  if (filters.service.trim()) count += 1;
  if (filters.action.trim()) count += 1;
  if (filters.route.trim()) count += 1;
  if (filters.actorId.trim()) count += 1;
  if (filters.targetId.trim()) count += 1;
  if (filters.correlationId.trim()) count += 1;
  if (filters.statusCode.trim()) count += 1;
  if (filters.ownerMismatchOnly) count += 1;
  if (filters.dateRange !== 'thirty_days') count += 1;
  return count;
}

/**
 * Builds `AuditHoldFilterCriteria` from the active event search filters so an admin can
 * turn an ongoing event investigation into a legal hold in one click.
 */
export function buildHoldFiltersFromEventFilters(
  filters: AuditEventsUiFilters,
  signalTab: AuditEventSignalTab = 'all',
): AuditHoldFilterCriteria {
  const criteria: AuditHoldFilterCriteria = {};
  if (filters.actorId.trim()) criteria.actor_id = filters.actorId.trim();
  if (filters.targetId.trim()) criteria.target_id = filters.targetId.trim();
  if (filters.service.trim()) criteria.service = filters.service.trim();
  if (filters.route.trim()) criteria.route = filters.route.trim();
  if (filters.action.trim()) criteria.action = filters.action.trim();
  if (filters.correlationId.trim()) criteria.correlation_id = filters.correlationId.trim();

  const parsedStatus = Number(filters.statusCode.trim());
  if (Number.isInteger(parsedStatus) && parsedStatus >= 100 && parsedStatus <= 599) {
    criteria.status_code = parsedStatus;
  } else if (signalTab === 'forbidden') {
    criteria.status_code = 403;
  }

  if (filters.ownerMismatchOnly || signalTab === 'owner_mismatch') {
    criteria.owner_mismatch = true;
  }

  return criteria;
}

function mapAuditEventSummaryRecord(record: Record<string, unknown>): AuditEventSummary {
  const eventId = readString(record, 'event_id') || readString(record, 'id');
  const service = readString(record, 'service') || 'unknown-service';
  const actorId = readNullableString(record, 'actor_id');
  const actorRole = readString(record, 'actor_role');
  const serviceCall = readBoolean(record, 'service_call', false);
  const method = readString(record, 'method').toUpperCase() || 'GET';
  const route = readString(record, 'route');
  const path = readString(record, 'path') || route;
  const action = readString(record, 'action');
  const targetId = readNullableString(record, 'target_id');
  const correlationId = readNullableString(record, 'correlation_id');
  const userAgent = readString(record, 'user_agent');
  const statusCode = readFiniteNumber(record, 'status_code') ?? 200;
  const success = readBoolean(record, 'success', statusCode >= 200 && statusCode < 400);
  const shortActorId = shortenIdentifier(actorId);
  const roleLabel = formatActorRoleLabel(actorRole, serviceCall, service);

  const actorDisplayLabel = serviceCall
    ? service
    : shortActorId
      ? `${roleLabel} · ${shortActorId}`
      : roleLabel;

  return {
    eventId,
    shortEventId: shortenIdentifier(eventId) ?? '—',
    createdAt: readString(record, 'created_at'),
    service,
    actorId,
    shortActorId,
    actorRole: roleLabel,
    actorDisplayLabel,
    ip: readString(record, 'ip') || '—',
    userAgent,
    deviceSummary: summarizeUserAgent(userAgent),
    method,
    route: route || path || '—',
    path: path || '—',
    action,
    actionLabel: humanizeAuditAction(action, method, route || path),
    targetId,
    shortTargetId: shortenIdentifier(targetId),
    statusCode,
    success,
    durationMs: readFiniteNumber(record, 'duration_ms'),
    ownerMismatch: readBoolean(record, 'owner_mismatch', false),
    serviceCall,
    correlationId,
    shortCorrelationId: shortenIdentifier(correlationId),
    retentionClass: readString(record, 'retention_class') || 'routine',
    archiveKey: readNullableString(record, 'archive_key'),
  };
}

function unwrapEnvelopeData(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) return {};
  if (isRecord(payload.data)) return payload.data;
  return payload;
}

export function parseAuditEventsResponse(
  payload: unknown,
  fallbackPage = 1,
  fallbackPerPage = DEFAULT_AUDIT_EVENTS_PER_PAGE,
): PaginatedAuditEvents {
  if (!isRecord(payload)) {
    throw new Error('Unable to load audit events. Please try again.');
  }

  const data = unwrapEnvelopeData(payload);
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(payload.data)
      ? payload.data
      : [];

  const pagination = isRecord(data.pagination)
    ? data.pagination
    : isRecord(payload.meta)
      ? payload.meta
      : data;

  const page = Math.max(1, Math.floor(readFiniteNumber(pagination, 'page') ?? fallbackPage));
  const perPage = Math.max(
    1,
    Math.floor(
      readFiniteNumber(pagination, 'perPage') ??
        readFiniteNumber(pagination, 'per_page') ??
        fallbackPerPage,
    ),
  );
  const total = Math.max(
    0,
    Math.floor(readFiniteNumber(pagination, 'total') ?? rawItems.length),
  );
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const items = rawItems
    .filter(isRecord)
    .map(mapAuditEventSummaryRecord)
    .filter((item) => item.eventId.length > 0);

  return {
    items,
    page,
    perPage,
    total,
    totalPages,
  };
}

export function parseAuditEventFullResponse(payload: unknown): AuditEventFullDetail {
  if (!isRecord(payload)) {
    throw new Error('Unable to load full audit record. Please try again.');
  }

  const data = unwrapEnvelopeData(payload);
  const rawEvent = isRecord(data.event) ? data.event : data;
  const rawRecord = isRecord(data.record) ? data.record : {};
  const summary = mapAuditEventSummaryRecord(rawEvent);

  const event: AuditEventFullMeta = {
    ...summary,
    id: readNullableString(rawEvent, 'id'),
    instance: readNullableString(rawEvent, 'instance'),
    jti: readNullableString(rawEvent, 'jti'),
    payloadBytes: readFiniteNumber(rawEvent, 'payload_bytes'),
    payloadHash: readNullableString(rawEvent, 'payload_hash'),
    prevHash: readNullableString(rawEvent, 'prev_hash'),
    hash: readNullableString(rawEvent, 'hash'),
  };

  const rawRequest = isRecord(rawRecord.request) ? rawRecord.request : {};
  const rawHeaders = isRecord(rawRequest.headers) ? rawRequest.headers : {};
  const headers: Record<string, string> = {};
  for (const [key, val] of Object.entries(rawHeaders)) {
    if (typeof val === 'string') headers[key] = val;
    else if (val !== undefined && val !== null) headers[key] = String(val);
  }

  const record: AuditEventFullRecord = {
    eventId: readString(rawRecord, 'event_id') || event.eventId,
    actorEmail: readNullableString(rawRecord, 'actor_email'),
    handler: readNullableString(rawRecord, 'handler'),
    attributes: isRecord(rawRecord.attributes) ? rawRecord.attributes : {},
    request: {
      query: isRecord(rawRequest.query) ? rawRequest.query : {},
      params: isRecord(rawRequest.params) ? rawRequest.params : {},
      body: 'body' in rawRequest ? rawRequest.body : null,
      headers,
    },
    response: 'response' in rawRecord ? rawRecord.response : null,
    truncated: readBoolean(rawRecord, 'truncated', false),
  };

  return {
    event,
    source: readString(data, 'source') || 'archive',
    record,
  };
}

export function classifyAuditEventFull404(rawMessage?: string): {
  reason: AuditEventSummaryOnlyReason;
  message: string;
} {
  const msg = (rawMessage ?? '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('expired from the archive')) {
    return {
      reason: 'expired',
      message:
        msg || 'The full record has expired from the archive; only the summary is kept.',
    };
  }
  if (lower.includes('no full record yet') || lower.includes('batches are archived')) {
    return {
      reason: 'pending_batch',
      message:
        msg ||
        'No full record yet: batches are archived every few minutes, and the gateway keeps only the summary.',
    };
  }
  if (lower.includes('archive is off')) {
    return {
      reason: 'archive_off',
      message: msg || 'The archive is off in this environment; only the summary is kept.',
    };
  }
  return {
    reason: 'not_found',
    message: msg || 'Full request/response record is not available for this event.',
  };
}

function normalizeHoldStatus(raw: string): AuditHoldStatus {
  const upper = raw.trim().toUpperCase();
  if (
    upper === 'REQUESTED' ||
    upper === 'ACTIVE' ||
    upper === 'RELEASED' ||
    upper === 'REJECTED'
  ) {
    return upper;
  }
  return 'REQUESTED';
}

function parseHoldFilters(raw: unknown): AuditHoldFilterCriteria {
  if (!isRecord(raw)) return {};
  const filters: AuditHoldFilterCriteria = {};

  const actorId = readNullableString(raw, 'actor_id');
  if (actorId) filters.actor_id = actorId;
  const targetId = readNullableString(raw, 'target_id');
  if (targetId) filters.target_id = targetId;
  const service = readNullableString(raw, 'service');
  if (service) filters.service = service;
  const route = readNullableString(raw, 'route');
  if (route) filters.route = route;
  const action = readNullableString(raw, 'action');
  if (action) filters.action = action;
  const correlationId = readNullableString(raw, 'correlation_id');
  if (correlationId) filters.correlation_id = correlationId;

  const statusCode = readFiniteNumber(raw, 'status_code');
  if (statusCode !== null && Number.isInteger(statusCode)) {
    filters.status_code = statusCode;
  }
  if (raw.owner_mismatch === true || raw.owner_mismatch === 'true') {
    filters.owner_mismatch = true;
  }

  return filters;
}

export function mapAuditHoldRecord(record: Record<string, unknown>): AuditHoldRecord {
  const copyJobId =
    readNullableString(record, 'copy_job_id') ?? readNullableString(record, 'jobId');

  return {
    id: readString(record, 'id'),
    caseId: readString(record, 'case_id'),
    reason: readString(record, 'reason'),
    status: normalizeHoldStatus(readString(record, 'status')),
    fromAt: readString(record, 'from_at') || readString(record, 'from'),
    toAt: readString(record, 'to_at') || readString(record, 'to'),
    filters: parseHoldFilters(record.filters),
    requestedBy: readString(record, 'requested_by'),
    requestedByEmail: readString(record, 'requested_by_email'),
    approvedBy: readNullableString(record, 'approved_by'),
    approvedAt: readNullableString(record, 'approved_at'),
    releasedBy: readNullableString(record, 'released_by'),
    releasedAt: readNullableString(record, 'released_at'),
    reviewedByEmail: readNullableString(record, 'reviewed_by_email'),
    reviewNote: readNullableString(record, 'review_note'),
    copyJobId,
    copiedObjects: readFiniteNumber(record, 'copied_objects'),
    missingObjects: readFiniteNumber(record, 'missing_objects'),
    copiedAt: readNullableString(record, 'copied_at'),
    createdAt: readString(record, 'created_at'),
    updatedAt: readString(record, 'updated_at'),
  };
}

export function parseAuditHoldResponse(payload: unknown): AuditHoldRecord {
  if (!isRecord(payload)) {
    throw new Error('Unable to read legal hold details. Please try again.');
  }
  const data = unwrapEnvelopeData(payload);
  const rawHold = isRecord(data.hold) ? data.hold : data;
  const mapped = mapAuditHoldRecord(rawHold);
  if (!mapped.copyJobId && isRecord(data) && typeof data.jobId === 'string') {
    return { ...mapped, copyJobId: data.jobId };
  }
  return mapped;
}

export function parseAuditHoldsListResponse(payload: unknown): AuditHoldRecord[] {
  if (!isRecord(payload)) {
    throw new Error('Unable to load legal holds. Please try again.');
  }

  const rawList = Array.isArray(payload.data)
    ? payload.data
    : isRecord(payload.data) && Array.isArray(payload.data.items)
      ? payload.data.items
      : isRecord(payload.data) && Array.isArray(payload.data.holds)
        ? payload.data.holds
        : [];

  return rawList
    .filter(isRecord)
    .map(mapAuditHoldRecord)
    .filter((hold) => hold.id.length > 0);
}

/**
 * Checks whether the currently signed-in admin requested a hold.
 * Backend enforces dual-control even for Super Admins (`403` on self-review).
 */
export function isOwnAuditHoldRequest(
  hold: Pick<AuditHoldRecord, 'requestedBy' | 'requestedByEmail'>,
  currentStaffId?: string,
  currentStaffEmail?: string,
): boolean {
  const staffId = currentStaffId?.trim().toLowerCase();
  const staffEmail = currentStaffEmail?.trim().toLowerCase();
  if (staffId && hold.requestedBy.trim().toLowerCase() === staffId) return true;
  if (staffEmail && hold.requestedByEmail.trim().toLowerCase() === staffEmail) return true;
  return false;
}
