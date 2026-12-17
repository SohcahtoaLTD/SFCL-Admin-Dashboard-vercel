import { isInternalOrTechnicalError } from '@/lib/api-client';
import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { parseAccountClosureResponse, parseAccountClosuresListResponse } from '../mappers';
import type { AccountClosureRecord, AccountClosureStatus } from '../types/account-closure';

const BFF_CLOSURES_PATH = '/api/authenticated/api/user/admin/account-closures';

export class AccountClosureActionError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AccountClosureActionError';
    this.status = status;
  }
}

/** Reads `error.message`, or the first validation message, from a failed response. */
async function readBackendError(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as {
      error?: string | { message?: unknown };
      message?: unknown;
      meta?: { errors?: Array<{ message?: unknown }> };
    };
    const validation = body?.meta?.errors?.find(
      (entry) => typeof entry?.message === 'string' && entry.message.trim(),
    )?.message;
    const raw =
      (typeof validation === 'string' ? validation : undefined) ??
      (typeof body?.error === 'string' ? body.error : body?.error?.message) ??
      body?.message;
    if (typeof raw === 'string' && raw.trim() && !isInternalOrTechnicalError(raw.trim())) {
      // Turn "note must be longer than…" into a readable sentence.
      const text = raw.trim();
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
  } catch {
    // Use the fallback below.
  }
  return null;
}

async function toActionError(
  response: Response,
  fallback: string,
): Promise<AccountClosureActionError> {
  if (response.status === 401) notifyAuthenticationFailure();
  const message = response.status < 500 ? await readBackendError(response) : null;
  return new AccountClosureActionError(message ?? fallback, response.status);
}

export async function fetchOpenAccountClosuresClient(
  signal?: AbortSignal,
): Promise<AccountClosureRecord[]> {
  const statuses: AccountClosureStatus[] = ['PENDING', 'RECOMMENDED'];
  const lists = await Promise.all(
    statuses.map(async (status) => {
      const response = await fetch(`${BFF_CLOSURES_PATH}?status=${status}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal,
      });
      if (!response.ok) {
        throw await toActionError(response, 'Unable to load account deletion requests.');
      }
      return parseAccountClosuresListResponse(await response.json());
    }),
  );
  return lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchAccountClosureClient(
  id: string,
  signal?: AbortSignal,
): Promise<AccountClosureRecord> {
  const response = await fetch(`${BFF_CLOSURES_PATH}/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) {
    throw await toActionError(response, 'Unable to load this request. Please try again.');
  }
  return parseAccountClosureResponse(await response.json());
}

async function postDecision(
  id: string,
  action: 'recommend' | 'approve' | 'decline',
  body: { note?: string },
  fallback: string,
): Promise<AccountClosureRecord> {
  const response = await fetch(`${BFF_CLOSURES_PATH}/${encodeURIComponent(id)}/${action}`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!response.ok) throw await toActionError(response, fallback);
  return parseAccountClosureResponse(await response.json());
}

export function recommendAccountClosureClient(id: string, note: string) {
  return postDecision(id, 'recommend', { note: note.trim() }, 'Unable to recommend this request.');
}

export function approveAccountClosureClient(id: string, note?: string) {
  const trimmed = note?.trim();
  return postDecision(
    id,
    'approve',
    trimmed ? { note: trimmed } : {},
    'Unable to approve this request.',
  );
}

export function declineAccountClosureClient(id: string, note: string) {
  return postDecision(id, 'decline', { note: note.trim() }, 'Unable to decline this request.');
}
