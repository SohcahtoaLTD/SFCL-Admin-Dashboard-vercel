'use client';

import {
  parsePermissionResponse,
  parsePermissionsResponse,
  parseRoleResponse,
  parseRolesResponse,
} from '../role-mappers';
import type { CreateRolePayload, Permission, Role, UpdateRolePayload } from '../types/role';
import {
  AdminUsersApiError,
  BFF_ADMIN_ROLES_PATH,
  readJson,
  request,
  sendJson,
  throwActionError,
} from './admin-users.client';

const BFF_ROLE_PATH = '/api/authenticated/api/user/admin/role';
const BFF_PERMISSION_PATH = '/api/authenticated/api/user/admin/permission';

const rolePath = (id: string) => `${BFF_ROLE_PATH}/${encodeURIComponent(id)}`;
const permissionPath = (id: string) => `${BFF_PERMISSION_PATH}/${encodeURIComponent(id)}`;

function assertReadable<T>(value: T | null, resource: string): T {
  if (value === null) {
    throw new AdminUsersApiError(`Unable to load ${resource}. Please try again.`, 502);
  }
  return value;
}

async function assertSucceeded(response: Response, action: string, subject: string) {
  if (response.ok) return;
  await throwActionError(response, {
    forbidden: `Only a Super Admin can ${action} ${subject}s.`,
    fallback: `Unable to ${action} this ${subject}. Please try again.`,
  });
}

export async function fetchRolesClient(signal?: AbortSignal): Promise<Role[]> {
  const payload = await readJson(BFF_ADMIN_ROLES_PATH, 'roles', signal);
  return assertReadable(parseRolesResponse(payload), 'roles');
}

export async function fetchRoleClient(id: string, signal?: AbortSignal): Promise<Role> {
  const payload = await readJson(rolePath(id), 'this role', signal);
  return assertReadable(parseRoleResponse(payload), 'this role');
}

export async function fetchPermissionsClient(signal?: AbortSignal): Promise<Permission[]> {
  const payload = await readJson(BFF_PERMISSION_PATH, 'permissions', signal);
  return assertReadable(parsePermissionsResponse(payload), 'permissions');
}

export async function fetchPermissionClient(id: string, signal?: AbortSignal): Promise<Permission> {
  const payload = await readJson(permissionPath(id), 'this permission', signal);
  return assertReadable(parsePermissionResponse(payload), 'this permission');
}

/** The API refuses unknown and empty fields, so an empty description is left out. */
export async function createRoleClient(input: CreateRolePayload): Promise<void> {
  const description = input.description?.trim();
  const body: CreateRolePayload = {
    name: input.name.trim(),
    ...(description ? { description } : {}),
    permissions: input.permissions,
  };
  await assertSucceeded(await sendJson(BFF_ROLE_PATH, 'POST', body), 'create', 'role');
}

export async function updateRoleClient(id: string, changes: UpdateRolePayload): Promise<void> {
  await assertSucceeded(await sendJson(rolePath(id), 'PATCH', changes), 'edit', 'role');
}

export async function deleteRoleClient(id: string): Promise<void> {
  await assertSucceeded(await request(rolePath(id), { method: 'DELETE' }), 'delete', 'role');
}

export async function updatePermissionDescriptionClient(
  id: string,
  description: string,
): Promise<void> {
  const body = { description: description.trim() };
  await assertSucceeded(await sendJson(permissionPath(id), 'PATCH', body), 'edit', 'permission');
}
