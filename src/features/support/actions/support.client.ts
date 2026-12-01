'use client';

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import {
  buildSupportQueueQueryString,
  parseSupportDetailResponse,
  parseSupportQueueResponse,
  readSupportErrorMessage,
} from '../mappers';
import type {
  PaginatedSupportRequests,
  SupportQueueParams,
  SupportRequestAction,
  SupportRequestDetail,
} from '../types/support';

const BFF_SUPPORT_PATH = '/api/authenticated/api/user/admin/support-requests';

function safeClientError(status: number, fallback: string): string {
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to access support requests.';
  return fallback;
}

export async function fetchSupportRequestsClient(
  params: SupportQueueParams = {},
  signal?: AbortSignal,
): Promise<PaginatedSupportRequests> {
  const query = buildSupportQueueQueryString(params);
  const response = await fetch(`${BFF_SUPPORT_PATH}?${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientError(response.status, 'Unable to load support requests.'));
  }
  const payload: unknown = await response.json();
  return parseSupportQueueResponse(payload);
}

export async function fetchSupportRequestDetailClient(
  id: string,
  signal?: AbortSignal,
): Promise<SupportRequestDetail> {
  const response = await fetch(`${BFF_SUPPORT_PATH}/${encodeURIComponent(id)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientError(response.status, 'Unable to load support request details.'));
  }
  const payload: unknown = await response.json();
  return parseSupportDetailResponse(payload);
}

export async function updateSupportRequestClient(
  id: string,
  body: { action: SupportRequestAction; note?: string },
): Promise<SupportRequestDetail> {
  const response = await fetch(`${BFF_SUPPORT_PATH}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    let message = '';
    try {
      message = readSupportErrorMessage(await response.json()) ?? '';
    } catch {
      // Not a JSON body: fall back to the generic message below.
    }
    if (response.status === 409) {
      throw new Error(message || 'This support request status has already changed.');
    }
    throw new Error(message || safeClientError(response.status, 'Unable to update support request.'));
  }
  const payload: unknown = await response.json();
  return parseSupportDetailResponse(payload);
}
