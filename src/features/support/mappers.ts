import type {
  PaginatedSupportRequests,
  SupportCustomerSummary,
  SupportHistoryEntry,
  SupportQueueParams,
  SupportRequestAction,
  SupportRequestCategory,
  SupportRequestDetail,
  SupportRequestItem,
  SupportRequestStatus,
} from './types/support';

export const DEFAULT_SUPPORT_PER_PAGE = 20;

const VALID_CATEGORIES = new Set<SupportRequestCategory>([
  'TRANSACTION',
  'ACCOUNT',
  'KYC',
  'LOANS',
  'INVESTMENTS',
  'APP',
  'OTHER',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unwrapDataEnvelope(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) return {};
  let current: Record<string, unknown> = payload;
  while (isRecord(current.data)) {
    current = current.data;
  }
  return current;
}

function readStr(record: Record<string, unknown>, key: string, fallback = ''): string {
  const val = record[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function readNullableStr(record: Record<string, unknown>, key: string): string | null {
  const val = record[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function toPositiveInt(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return Math.floor(parsed);
  }
  return fallback;
}

function normalizeCategory(raw: unknown): SupportRequestCategory {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return VALID_CATEGORIES.has(upper as SupportRequestCategory)
    ? (upper as SupportRequestCategory)
    : 'OTHER';
}

function normalizeStatus(raw: unknown): SupportRequestStatus {
  return typeof raw === 'string' && raw.trim().toLowerCase() === 'resolved'
    ? 'resolved'
    : 'in_progress';
}

function mapCustomer(raw: unknown): SupportCustomerSummary {
  if (!isRecord(raw)) {
    return { id: '', name: 'Unknown customer', email: '—', phone: '—', customerReference: null };
  }
  const first = readStr(raw, 'first_name');
  const last = readStr(raw, 'last_name');
  const name = [first, last].filter(Boolean).join(' ') || readStr(raw, 'email', 'Unknown customer');
  return {
    id: readStr(raw, 'id'),
    name,
    email: readStr(raw, 'email', '—'),
    phone: readStr(raw, 'phone', '—'),
    customerReference: readNullableStr(raw, 'customer_reference'),
  };
}

export function mapSupportRequestItem(raw: Record<string, unknown>): SupportRequestItem {
  return {
    id: readStr(raw, 'id'),
    reference: readStr(raw, 'reference', '—'),
    category: normalizeCategory(raw.category),
    subject: readStr(raw, 'subject', 'Support request'),
    status: normalizeStatus(raw.status),
    createdAt: readStr(raw, 'created_at'),
    updatedAt: readStr(raw, 'updated_at'),
    closedAt: readNullableStr(raw, 'closed_at'),
    transactionId: readNullableStr(raw, 'transaction_id'),
    loanId: readNullableStr(raw, 'loan_id'),
    investmentId: readNullableStr(raw, 'investment_id'),
    customer: mapCustomer(raw.customer),
  };
}

function mapHistoryEntry(raw: Record<string, unknown>, index: number): SupportHistoryEntry {
  const actorObj = isRecord(raw.actor) ? raw.actor : null;
  const actorName = actorObj
    ? [readStr(actorObj, 'first_name'), readStr(actorObj, 'last_name')]
        .filter(Boolean)
        .join(' ') || readStr(actorObj, 'email', 'Staff')
    : readStr(raw, 'actor_name') ||
      readStr(raw, 'changed_by') ||
      readStr(raw, 'performed_by', 'System');

  return {
    id: readStr(raw, 'id', `history-${index}`),
    action: readStr(raw, 'action', 'UPDATED').toUpperCase(),
    note: readNullableStr(raw, 'note'),
    actor: actorName,
    createdAt: readStr(raw, 'created_at'),
  };
}

export function buildSupportQueueQueryString(params: SupportQueueParams = {}): string {
  const query = new URLSearchParams();
  query.set('page', String(toPositiveInt(params.page, 1)));
  query.set('per_page', String(Math.min(100, toPositiveInt(params.per_page, DEFAULT_SUPPORT_PER_PAGE))));
  if (params.status && params.status !== 'all') {
    query.set('status', params.status);
  }
  if (params.category && params.category !== 'all') {
    query.set('category', params.category);
  }
  if (params.user_id && params.user_id.trim()) {
    query.set('user_id', params.user_id.trim());
  }
  return query.toString();
}

/** Parses `{ success, data: { items, page, per_page, total, total_pages } }` from `GET /api/user/admin/support-requests`. */
export function parseSupportQueueResponse(payload: unknown): PaginatedSupportRequests {
  if (!isRecord(payload)) {
    throw new Error('Unable to load support requests. Please try again.');
  }
  const data = unwrapDataEnvelope(payload);
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.data)
      ? data.data
      : [];
  const items = rawItems.filter(isRecord).map(mapSupportRequestItem);
  const page = toPositiveInt(data.page, 1);
  const perPage = toPositiveInt(data.per_page, DEFAULT_SUPPORT_PER_PAGE);
  const total = typeof data.total === 'number' && data.total >= 0 ? data.total : items.length;
  const totalPages = Math.max(1, toPositiveInt(data.total_pages, Math.ceil(total / perPage) || 1));

  return { items, page, perPage, total, totalPages };
}

/** Parses `{ success, data }` from `GET /api/user/admin/support-requests/:id` and `PATCH .../support-requests/:id`. */
export function parseSupportDetailResponse(payload: unknown): SupportRequestDetail {
  if (!isRecord(payload)) {
    throw new Error('Unable to load support request details. Please try again.');
  }
  const data = unwrapDataEnvelope(payload);
  const base = mapSupportRequestItem(data);
  const rawHistory = Array.isArray(data.history) ? data.history.filter(isRecord) : [];

  const resolvedByRaw = data.resolved_by;
  const resolvedBy = isRecord(resolvedByRaw)
    ? [readStr(resolvedByRaw, 'first_name'), readStr(resolvedByRaw, 'last_name')]
        .filter(Boolean)
        .join(' ') || readNullableStr(resolvedByRaw, 'email')
    : readNullableStr(data, 'resolved_by');

  const linked =
    (isRecord(data.linked) && data.linked) ||
    (isRecord(data.transaction) && data.transaction) ||
    (isRecord(data.loan) && data.loan) ||
    (isRecord(data.investment) && data.investment) ||
    null;

  return {
    ...base,
    description: readStr(data, 'description', '—'),
    resolutionNote: readNullableStr(data, 'resolution_note'),
    resolvedBy,
    linkedRecord: linked,
    history: rawHistory.map(mapHistoryEntry),
  };
}

export const SUPPORT_NOTE_MIN_LENGTH = 5;
export const SUPPORT_NOTE_MAX_LENGTH = 2000;

/**
 * Mirrors the API's rule (`UpdateSupportRequestDto`): a resolution note and an internal note
 * are required and 5–2000 characters; a reopen note is optional but, when given, has the same
 * length limits. Returns the message to show, or null when the note is acceptable.
 */
export function validateSupportNote(action: SupportRequestAction, note: string): string | null {
  const trimmed = note.trim();
  if (action === 'REOPEN' && trimmed.length === 0) return null;
  if (trimmed.length >= SUPPORT_NOTE_MIN_LENGTH && trimmed.length <= SUPPORT_NOTE_MAX_LENGTH) {
    return null;
  }
  const label =
    action === 'RESOLVE' ? 'Resolution note' : action === 'NOTE' ? 'Internal note' : 'Reopen note';
  return `${label} must be between ${SUPPORT_NOTE_MIN_LENGTH} and ${SUPPORT_NOTE_MAX_LENGTH} characters.`;
}

/**
 * The message from an API error body. Validation errors carry `message` as a list of strings;
 * the gateway may also wrap it as `{ error: { message } }`.
 */
export function readSupportErrorMessage(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const candidates = [payload.message, isRecord(payload.error) ? payload.error.message : undefined];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const first = candidate.find((item): item is string => typeof item === 'string' && item.trim() !== '');
      if (first) return first.trim();
    }
  }
  return null;
}
