'use client';

import { toUserFriendlyErrorMessage } from '@/lib/api-client';
import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import {
  parseAdminRolesResponse,
  parseAdminUserDetailResponse,
  parseAdminUsersListResponse,
  parseBusinessUnitsResponse,
  parseOfficeBranchesResponse,
  unwrapNestedData,
} from '../mappers';
import type {
  AdminBusinessUnitOption,
  AdminOfficeBranchOption,
  AdminRoleOption,
  AdminUser,
  CreateAdminUserPayload,
  UpdateAdminUserPayload,
} from '../types/admin-user';

const BFF_ADMIN_USERS_PATH = '/api/authenticated/api/user/admin';
export const BFF_ADMIN_ROLES_PATH = '/api/authenticated/api/user/admin/role/all';
const BFF_BUSINESS_UNITS_PATH = '/api/authenticated/api/user/business/units';
const BFF_OFFICE_BRANCHES_PATH = '/api/authenticated/api/user/office/branches';

export class AdminUsersApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminUsersApiError';
    this.status = status;
  }
}

/** Refusals (4xx) changed nothing. Lost replies and server faults might have. */
export function isOutcomeUnknown(error: unknown): boolean {
  const status = error instanceof AdminUsersApiError ? error.status : 0;
  return status === 0 || status >= 500;
}

function safeAdminErrorMessage(status: number, resource: string): string {
  if (status === 403) return `You do not have permission to view ${resource}.`;
  return `Unable to load ${resource}. Please try again.`;
}

/** Same-origin request that reports an ended session and never leaks raw network error text. */
export async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, { credentials: 'same-origin', ...init });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new AdminUsersApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
    );
  }
  if (response.status === 401) notifyAuthenticationFailure();
  return response;
}

export async function readJson(
  path: string,
  resource: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await request(path, { method: 'GET', cache: 'no-store', signal });
  if (!response.ok) {
    throw new AdminUsersApiError(safeAdminErrorMessage(response.status, resource), response.status);
  }
  try {
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AdminUsersApiError(`Unable to load ${resource}. Please try again.`, response.status);
  }
}

export function sendJson(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<Response> {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function fetchAdminUsersClient(signal?: AbortSignal): Promise<AdminUser[]> {
  const payload = await readJson(BFF_ADMIN_USERS_PATH, 'admin users', signal);
  // An unreadable reply must not look like an empty list.
  if (!Array.isArray(unwrapNestedData(payload))) {
    throw new AdminUsersApiError('Unable to load admin users. Please try again.', 502);
  }
  return parseAdminUsersListResponse(payload);
}

export async function fetchAdminUserDetailClient(
  staffId: string,
  signal?: AbortSignal,
): Promise<AdminUser> {
  const admin = parseAdminUserDetailResponse(
    await readJson(
      `${BFF_ADMIN_USERS_PATH}/a/${encodeURIComponent(staffId)}`,
      'admin details',
      signal,
    ),
  );
  if (!admin) {
    throw new AdminUsersApiError('Unable to load admin details. Please try again.', 502);
  }
  return admin;
}

export async function fetchAdminRolesClient(signal?: AbortSignal): Promise<AdminRoleOption[]> {
  return parseAdminRolesResponse(await readJson(BFF_ADMIN_ROLES_PATH, 'roles', signal));
}

export async function fetchBusinessUnitsClient(
  signal?: AbortSignal,
): Promise<AdminBusinessUnitOption[]> {
  return parseBusinessUnitsResponse(
    await readJson(BFF_BUSINESS_UNITS_PATH, 'business units', signal),
  );
}

export async function fetchOfficeBranchesClient(
  signal?: AbortSignal,
): Promise<AdminOfficeBranchOption[]> {
  return parseOfficeBranchesResponse(
    await readJson(BFF_OFFICE_BRANCHES_PATH, 'office branches', signal),
  );
}

function extractBackendErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;

  // 400 validation errors list each problem in meta.errors, as text or { property, message }
  if (record.meta && typeof record.meta === 'object') {
    const metaErrors = (record.meta as Record<string, unknown>).errors;
    if (Array.isArray(metaErrors)) {
      const messages = metaErrors
        .map((item: unknown) =>
          item && typeof item === 'object' ? (item as Record<string, unknown>).message : item,
        )
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim());
      if (messages.length > 0) return messages.join(' ');
    }
  }

  if (record.error && typeof record.error === 'object') {
    const msg = (record.error as Record<string, unknown>).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim();
  }

  return null;
}

type AdminAction = 'create' | 'edit' | 'activate' | 'deactivate' | 'delete';

/** Throws our own wording for session, permission and technical errors, else the API's reason. */
export async function throwActionError(
  response: Response,
  copy: { forbidden: string; fallback: string },
): Promise<never> {
  const { status } = response;
  // A 401 signs the admin out (see `request`), so it gets the ordinary failure message.
  if (status === 401) throw new AdminUsersApiError(copy.fallback, 401);
  if (status === 403) throw new AdminUsersApiError(copy.forbidden, 403);
  const payload: unknown = await response.json().catch(() => null);
  throw new AdminUsersApiError(
    toUserFriendlyErrorMessage(extractBackendErrorMessage(payload), copy.fallback),
    status,
  );
}

async function assertActionSucceeded(response: Response, action: AdminAction): Promise<void> {
  if (response.ok) return;
  await throwActionError(response, {
    forbidden: `Only a Super Admin can ${action} admin users.`,
    fallback: `Unable to ${action} this admin. Please try again.`,
  });
}

export async function createAdminUserClient(
  input: CreateAdminUserPayload,
): Promise<AdminUser | null> {
  // Send only the exact 7 fields accepted by POST /api/user/admin (extra fields return 400).
  const body: CreateAdminUserPayload = {
    staffFirstName: input.staffFirstName.trim(),
    staffLastName: input.staffLastName.trim(),
    staffEmail: input.staffEmail.trim(),
    user_type: input.user_type,
    role: input.role,
    business_unit: input.business_unit,
    office_branch: input.office_branch,
  };

  const response = await sendJson(BFF_ADMIN_USERS_PATH, 'POST', body);
  await assertActionSucceeded(response, 'create');
  return parseAdminUserDetailResponse(await response.json().catch(() => null));
}

/** Saves the changed fields. Returns the saved record, or `null` if it could not be read back. */
export async function updateAdminUserClient(
  staffId: string,
  input: UpdateAdminUserPayload,
): Promise<AdminUser | null> {
  // Send only the changed fields among role, business_unit, office_branch.
  const body: UpdateAdminUserPayload = {};
  if (input.role?.trim()) body.role = input.role.trim();
  if (input.business_unit?.trim()) body.business_unit = input.business_unit.trim();
  if (input.office_branch?.trim()) body.office_branch = input.office_branch.trim();

  if (Object.keys(body).length === 0) {
    throw new AdminUsersApiError('Change at least one field before saving.', 400);
  }

  const response = await sendJson(
    `${BFF_ADMIN_USERS_PATH}/${encodeURIComponent(staffId)}`,
    'PATCH',
    body,
  );
  await assertActionSucceeded(response, 'edit');
  // Read it back: a new role also changes the permissions, which the reply may leave out.
  return fetchAdminUserDetailClient(staffId).catch(() => null);
}

/**
 * The API can only flip an admin's status, not set it. Check the current status first, so a
 * stale screen never flips it the wrong way, and read it back to confirm what happened.
 */
export async function setAdminActiveClient(staffId: string, active: boolean): Promise<AdminUser> {
  const action = active ? 'activate' : 'deactivate';
  const matches = (admin: AdminUser) =>
    admin.accountStatus !== 'UNKNOWN' && (admin.accountStatus === 'ACTIVE') === active;

  const current = await fetchAdminUserDetailClient(staffId);
  if (current.accountStatus === 'UNKNOWN') {
    throw new AdminUsersApiError(
      "We couldn't read this admin's current status, so nothing was changed.",
      409,
    );
  }
  if (matches(current)) return current;

  const response = await request(`${BFF_ADMIN_USERS_PATH}/toggle/${encodeURIComponent(staffId)}`, {
    method: 'PATCH',
  });
  await assertActionSucceeded(response, action);

  const updated = await fetchAdminUserDetailClient(staffId).catch(() => null);
  if (!updated || !matches(updated)) {
    throw new AdminUsersApiError(
      "We couldn't confirm this change. Refresh the page to check the admin's status.",
      409,
    );
  }
  return updated;
}

export async function deleteAdminUserClient(staffId: string): Promise<void> {
  const response = await request(`${BFF_ADMIN_USERS_PATH}/${encodeURIComponent(staffId)}`, {
    method: 'DELETE',
  });
  await assertActionSucceeded(response, 'delete');
}
