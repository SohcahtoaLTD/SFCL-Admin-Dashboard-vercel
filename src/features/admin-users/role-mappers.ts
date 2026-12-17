import { isRecord, readTrimmedString, unwrapNestedData } from './mappers';
import { getPermissionArea, getPermissionLabel, sortPermissions } from './permission-copy';
import { getRoleSubtitle, isBuiltInRole } from './role-copy';
import type { AdminUser } from './types/admin-user';
import type { Permission, PermissionRow, Role, RoleRow, UpdateRolePayload } from './types/role';

const SUPER_ADMIN_NAME = 'Super Admin';

const isSuperAdminRoleName = (name: string | null) =>
  name?.toLowerCase() === SUPER_ADMIN_NAME.toLowerCase();

function mapPermission(value: unknown): Permission | null {
  if (!isRecord(value)) return null;
  const id = readTrimmedString(value.id);
  const code = readTrimmedString(value.name);
  if (!id || !code) return null;
  return { id, code, description: readTrimmedString(value.description) || null };
}

function mapPermissions(value: unknown): Permission[] {
  if (!Array.isArray(value)) return [];
  return value.map(mapPermission).filter((item): item is Permission => item !== null);
}

function mapRole(value: unknown): Role | null {
  if (!isRecord(value)) return null;
  const id = readTrimmedString(value.id);
  const name = readTrimmedString(value.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    description: readTrimmedString(value.description) || null,
    permissions: mapPermissions(value.permissions),
  };
}

/** `null` when the reply is not a list, so a broken reply is never shown as "no roles". */
export function parseRolesResponse(payload: unknown): Role[] | null {
  const list = unwrapNestedData(payload);
  if (!Array.isArray(list)) return null;
  return list.map(mapRole).filter((role): role is Role => role !== null);
}

export function parseRoleResponse(payload: unknown): Role | null {
  return mapRole(unwrapNestedData(payload));
}

export function parsePermissionsResponse(payload: unknown): Permission[] | null {
  const list = unwrapNestedData(payload);
  return Array.isArray(list) ? mapPermissions(list) : null;
}

export function parsePermissionResponse(payload: unknown): Permission | null {
  return mapPermission(unwrapNestedData(payload));
}

/**
 * The API leaves Super Admin out of its roles because that access comes from the admin type,
 * so its row is built here and always comes first.
 */
export function buildRoleRows(
  roles: readonly Role[],
  admins: readonly AdminUser[] | null,
): RoleRow[] {
  const superAdmin: RoleRow = {
    id: 'super-admin',
    name: SUPER_ADMIN_NAME,
    description: 'Everything, by admin type',
    permissions: [],
    isSuperAdmin: true,
    isBuiltIn: true,
    // Some admins of another type are assigned a role with this name.
    holders:
      admins?.filter(
        (admin) => admin.userType === 'SUPER_ADMIN' || isSuperAdminRoleName(admin.roleName),
      ) ?? null,
  };
  const rows = roles
    .filter((role) => !isSuperAdminRoleName(role.name))
    .map((role) => ({
      ...role,
      description: getRoleSubtitle(role),
      permissions: sortPermissions(role.permissions),
      isSuperAdmin: false,
      isBuiltIn: isBuiltInRole(role.name),
      holders: admins?.filter((admin) => admin.roleId === role.id) ?? null,
    }));
  return [superAdmin, ...rows];
}

export function buildPermissionRows(
  permissions: readonly Permission[],
  roleRows: readonly RoleRow[] | null,
): PermissionRow[] {
  return sortPermissions(permissions).map((permission) => {
    const granting = roleRows?.filter((role) =>
      role.permissions.some((item) => item.id === permission.id),
    );
    const holdersKnown = granting?.every((role) => role.holders !== null);
    return {
      ...permission,
      label: getPermissionLabel(permission),
      area: getPermissionArea(permission.code),
      roleNames: granting?.map((role) => role.name) ?? null,
      // Each admin has one role, so nobody appears twice.
      holders: granting && holdersKnown ? granting.flatMap((role) => role.holders ?? []) : null,
    };
  });
}

export function countAdminsWithRole(admins: readonly AdminUser[]): number {
  return admins.filter((admin) => admin.roleId !== null || admin.userType === 'SUPER_ADMIN').length;
}

/** Only the fields that differ from the saved role. */
export function getRoleChanges(
  role: Role,
  values: { name: string; description: string; permissions: readonly string[] },
): UpdateRolePayload {
  const changes: UpdateRolePayload = {};
  const name = values.name.trim();
  const description = values.description.trim();
  if (name !== role.name) changes.name = name;
  if (description !== (role.description ?? '')) changes.description = description;

  const current = new Set(role.permissions.map((permission) => permission.id));
  const next = new Set(values.permissions);
  if (next.size !== current.size || [...next].some((id) => !current.has(id))) {
    changes.permissions = [...next];
  }
  return changes;
}
