export type AuditTrailTab = 'events' | 'holds';

export type AuditRetentionClass = 'routine' | 'staff' | 'money' | 'admin';

export type AuditEventSource = 'audit_logger' | 'archive';

export type AuditDateRangePreset = 'today' | 'seven_days' | 'thirty_days' | 'custom';

export type AuditEventSignalTab = 'all' | 'owner_mismatch' | 'forbidden';

export type AuditHoldStatus = 'REQUESTED' | 'ACTIVE' | 'RELEASED' | 'REJECTED';

export type AuditHoldStatusFilter = 'ALL' | AuditHoldStatus;

export interface AuditEventSummary {
  eventId: string;
  shortEventId: string;
  createdAt: string;
  service: string;
  actorId: string | null;
  shortActorId: string | null;
  actorRole: string;
  actorDisplayLabel: string;
  ip: string;
  userAgent: string;
  deviceSummary: string;
  method: string;
  route: string;
  path: string;
  action: string;
  actionLabel: string;
  targetId: string | null;
  shortTargetId: string | null;
  statusCode: number;
  success: boolean;
  durationMs: number | null;
  ownerMismatch: boolean;
  serviceCall: boolean;
  correlationId: string | null;
  shortCorrelationId: string | null;
  retentionClass: AuditRetentionClass | string;
  archiveKey: string | null;
}

export interface AuditEventFullMeta extends AuditEventSummary {
  id: string | null;
  instance: string | null;
  jti: string | null;
  payloadBytes: number | null;
  payloadHash: string | null;
  prevHash: string | null;
  hash: string | null;
}

export interface AuditEventRequestSnapshot {
  query: Record<string, unknown>;
  params: Record<string, unknown>;
  body: unknown;
  headers: Record<string, string>;
}

export interface AuditEventFullRecord {
  eventId: string;
  actorEmail: string | null;
  handler: string | null;
  attributes: Record<string, unknown>;
  request: AuditEventRequestSnapshot;
  response: unknown;
  truncated: boolean;
}

export interface AuditEventFullDetail {
  event: AuditEventFullMeta;
  source: AuditEventSource | string;
  record: AuditEventFullRecord;
}

export type AuditEventSummaryOnlyReason =
  | 'expired'
  | 'pending_batch'
  | 'archive_off'
  | 'not_found';

export type AuditEventFullLookupResult =
  | { kind: 'found'; detail: AuditEventFullDetail }
  | {
      kind: 'summary_only';
      reason: AuditEventSummaryOnlyReason;
      message: string;
    };

export interface AuditEventsUiFilters {
  service: string;
  action: string;
  route: string;
  actorId: string;
  targetId: string;
  correlationId: string;
  statusCode: string;
  ownerMismatchOnly: boolean;
  dateRange: AuditDateRangePreset;
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_AUDIT_EVENTS_FILTERS: AuditEventsUiFilters = {
  service: '',
  action: '',
  route: '',
  actorId: '',
  targetId: '',
  correlationId: '',
  statusCode: '',
  ownerMismatchOnly: false,
  dateRange: 'thirty_days',
  dateFrom: '',
  dateTo: '',
};

export interface AuditEventsQueryParams {
  from: string;
  to: string;
  actor_id?: string;
  target_id?: string;
  service?: string;
  route?: string;
  action?: string;
  correlation_id?: string;
  status_code?: number;
  owner_mismatch?: boolean;
  page?: number;
  per_page?: number;
}

export interface PaginatedAuditEvents {
  items: AuditEventSummary[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export interface AuditHoldFilterCriteria {
  actor_id?: string;
  target_id?: string;
  service?: string;
  route?: string;
  action?: string;
  correlation_id?: string;
  status_code?: number;
  owner_mismatch?: boolean;
}

export interface AuditHoldRecord {
  id: string;
  caseId: string;
  reason: string;
  status: AuditHoldStatus;
  fromAt: string;
  toAt: string;
  filters: AuditHoldFilterCriteria;
  requestedBy: string;
  requestedByEmail: string;
  approvedBy: string | null;
  approvedAt: string | null;
  releasedBy: string | null;
  releasedAt: string | null;
  reviewedByEmail: string | null;
  reviewNote: string | null;
  copyJobId: string | null;
  copiedObjects: number | null;
  missingObjects: number | null;
  copiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAuditHoldPayload {
  case_id: string;
  reason: string;
  from: string;
  to: string;
  filters?: AuditHoldFilterCriteria;
}

export interface AuditHoldPrefill {
  fromDate?: string;
  toDate?: string;
  filters?: AuditHoldFilterCriteria;
}
