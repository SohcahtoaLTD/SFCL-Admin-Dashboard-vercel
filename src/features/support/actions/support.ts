import { authenticatedServerFetch } from '@/lib/server/auth-session';
import {
  buildSupportQueueQueryString,
  parseSupportDetailResponse,
  parseSupportQueueResponse,
} from '../mappers';
import type {
  PaginatedSupportRequests,
  SupportQueueParams,
  SupportRequestDetail,
} from '../types/support';

export async function getSupportRequests(
  params: SupportQueueParams = {},
): Promise<PaginatedSupportRequests> {
  const query = buildSupportQueueQueryString(params);
  const response = await authenticatedServerFetch(`/api/user/admin/support-requests?${query}`);
  if (!response.ok) {
    throw new Error('Unable to load support requests. Please try again.');
  }
  const payload: unknown = await response.json();
  return parseSupportQueueResponse(payload);
}

export async function getSupportRequestDetail(id: string): Promise<SupportRequestDetail> {
  const response = await authenticatedServerFetch(
    `/api/user/admin/support-requests/${encodeURIComponent(id)}`,
  );
  if (!response.ok) {
    throw new Error('Unable to load support request details. Please try again.');
  }
  const payload: unknown = await response.json();
  return parseSupportDetailResponse(payload);
}
