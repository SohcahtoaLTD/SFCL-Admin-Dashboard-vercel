import type {
  AccountClosureCheck,
  AccountClosureRecord,
  AccountClosureStatus,
  ClosureTimelineStep,
} from './types/account-closure';

const STATUSES: readonly AccountClosureStatus[] = [
  'PENDING',
  'RECOMMENDED',
  'APPROVED',
  'DECLINED',
];

/** Backend note limits for each action. */
export const RECOMMEND_NOTE_MIN = 10;
export const NOTE_MAX = 1000;
export const DECLINE_NOTE_MIN = 5;
export const DECLINE_MESSAGE_MAX = 500;

export const DECLINE_REASONS = [
  'Has money in their wallet',
  'Has a running loan',
  'Has a running investment',
  "Couldn't confirm it's them",
  'Something else',
] as const;

export type DeclineReason = (typeof DECLINE_REASONS)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Unwraps `{ success, data: { success, data } }` down to the inner value. */
function unwrapData(payload: unknown): unknown {
  let current: unknown = payload;
  for (let depth = 0; depth < 3 && isRecord(current) && 'data' in current; depth += 1) {
    current = current.data;
  }
  return current;
}

function parseChecks(value: unknown): AccountClosureCheck[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(isRecord).map((entry) => ({
    check: readString(entry.check) ?? 'check',
    ok: entry.ok === true,
    detail: readString(entry.detail) ?? (entry.ok === true ? 'Passed' : 'Did not pass'),
  }));
}

export function parseAccountClosureRecord(value: unknown): AccountClosureRecord | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id);
  const status = readString(value.status)?.toUpperCase() as AccountClosureStatus | undefined;
  if (!id || !status || !STATUSES.includes(status)) return null;

  return {
    id,
    userId: readString(value.user_id) ?? '',
    status,
    reason: readString(value.reason),
    recommendedBy: readString(value.recommended_by),
    recommendedByEmail: readString(value.recommended_by_email),
    recommendedAt: readString(value.recommended_at),
    recommendNote: readString(value.recommend_note),
    decidedBy: readString(value.decided_by),
    decidedByEmail: readString(value.decided_by_email),
    decidedAt: readString(value.decided_at),
    decisionNote: readString(value.decision_note),
    checks: parseChecks(value.checks),
    checksNow: parseChecks(value.checks_now),
    canCloseNow: typeof value.can_close_now === 'boolean' ? value.can_close_now : null,
    reminder: readString(value.reminder),
    createdAt: readString(value.created_at) ?? '',
    updatedAt: readString(value.updated_at) ?? '',
  };
}

export function parseAccountClosuresListResponse(payload: unknown): AccountClosureRecord[] {
  const data = unwrapData(payload);
  if (!Array.isArray(data)) {
    throw new Error('Unable to load account deletion requests. Please try again.');
  }
  return data.flatMap((entry) => {
    const record = parseAccountClosureRecord(entry);
    return record ? [record] : [];
  });
}

export function parseAccountClosureResponse(payload: unknown): AccountClosureRecord {
  const record = parseAccountClosureRecord(unwrapData(payload));
  if (!record) {
    throw new Error('Unable to load this account deletion request. Please try again.');
  }
  return record;
}

/** Short reference shown in the UI. The API only exposes a UUID. */
export function formatClosureReference(id: string): string {
  return `DEL-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function formatClosureTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatClosureStatusLabel(status: AccountClosureStatus): string {
  switch (status) {
    case 'PENDING':
      return 'To review';
    case 'RECOMMENDED':
      return 'To approve';
    case 'APPROVED':
      return 'Closed';
    case 'DECLINED':
      return 'Declined';
  }
}

/** The checks to show: live checks while open, else the ones saved with the last step. */
export function getDisplayedChecks(record: AccountClosureRecord): AccountClosureCheck[] {
  const checks = record.checksNow ?? record.checks ?? [];
  // Failing checks first, so the reason a request can't close is seen at once.
  return [...checks].sort((a, b) => Number(a.ok) - Number(b.ok));
}

export function buildClosureTimeline(record: AccountClosureRecord): ClosureTimelineStep[] {
  const recommendedBy = record.recommendedByEmail ?? 'an admin';
  const decidedBy = record.decidedByEmail ?? 'an admin';
  const wasRecommended = Boolean(record.recommendedAt);

  const requested: ClosureTimelineStep = {
    key: 'requested',
    title: 'Requested by the customer',
    description: formatClosureTimestamp(record.createdAt),
    state: 'done',
  };

  let review: ClosureTimelineStep;
  let approval: ClosureTimelineStep;

  switch (record.status) {
    case 'PENDING':
      review = {
        key: 'review',
        title: 'Review',
        description: 'Waiting for someone with the Account Closure Reviewer role',
        state: 'current',
      };
      approval = {
        key: 'approval',
        title: 'Approval',
        description: "After it's recommended",
        state: 'upcoming',
      };
      break;
    case 'RECOMMENDED':
      review = {
        key: 'review',
        title: 'Recommended',
        description: `By ${recommendedBy} · ${formatClosureTimestamp(record.recommendedAt)}`,
        state: 'done',
      };
      approval = {
        key: 'approval',
        title: 'Approval',
        description: 'Waiting for someone with the Account Closure Approver role',
        state: 'current',
      };
      break;
    case 'APPROVED':
      review = {
        key: 'review',
        title: 'Recommended',
        description: `By ${recommendedBy} · ${formatClosureTimestamp(record.recommendedAt)}`,
        state: 'done',
      };
      approval = {
        key: 'approval',
        title: 'Approved and closed',
        description: `By ${decidedBy} · ${formatClosureTimestamp(record.decidedAt)}`,
        state: 'done',
      };
      break;
    case 'DECLINED':
      if (wasRecommended) {
        review = {
          key: 'review',
          title: 'Recommended',
          description: `By ${recommendedBy} · ${formatClosureTimestamp(record.recommendedAt)}`,
          state: 'done',
        };
        approval = {
          key: 'approval',
          title: 'Declined',
          description: `By ${decidedBy} · ${formatClosureTimestamp(record.decidedAt)}`,
          state: 'declined',
        };
      } else {
        review = {
          key: 'review',
          title: 'Declined',
          description: `By ${decidedBy} · ${formatClosureTimestamp(record.decidedAt)}`,
          state: 'declined',
        };
        approval = {
          key: 'approval',
          title: 'Approval',
          description: 'Not needed',
          state: 'upcoming',
        };
      }
      break;
  }

  return [requested, review, approval];
}

/**
 * Builds the decline note the backend requires (5–1000 characters) from the
 * chosen reason and the admin's optional message.
 */
export function buildDeclineNote(reason: DeclineReason | null, message: string): string {
  const trimmed = message.trim();
  if (!reason) return trimmed;
  return trimmed ? `${reason}. ${trimmed}` : reason;
}

/** Returns why a decline can't be sent yet, or `null` when it can. */
export function validateDecline(reason: DeclineReason | null, message: string): string | null {
  if (!reason) return 'Choose a reason.';
  if (reason === 'Something else' && message.trim().length < DECLINE_NOTE_MIN) {
    return `Tell the customer what the reason is (at least ${DECLINE_NOTE_MIN} characters).`;
  }
  if (message.length > DECLINE_MESSAGE_MAX) {
    return `Keep the message to ${DECLINE_MESSAGE_MAX} characters or fewer.`;
  }
  return null;
}

/** Returns why a recommend note can't be sent yet, or `null` when it can. */
export function validateRecommendNote(note: string): string | null {
  const length = note.trim().length;
  if (length < RECOMMEND_NOTE_MIN) {
    return `Write at least ${RECOMMEND_NOTE_MIN} characters.`;
  }
  if (length > NOTE_MAX) return `Keep the note to ${NOTE_MAX} characters or fewer.`;
  return null;
}
