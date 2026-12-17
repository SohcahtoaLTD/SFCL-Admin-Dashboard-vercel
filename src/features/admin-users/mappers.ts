import type {
  AdminAccountStatus,
  AdminBusinessUnitOption,
  AdminDisplayStatus,
  AdminOfficeBranchOption,
  AdminRoleOption,
  AdminUser,
  AdminUserDto,
  AdminUsersSummary,
  AdminUserType,
  UpdateAdminUserPayload,
} from './types/admin-user';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeUserType(value: unknown): AdminUserType {
  const upper = readTrimmedString(value).toUpperCase();
  if (upper === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (upper === 'ADMIN') return 'ADMIN';
  return 'STAFF';
}

function normalizeAccountStatus(value: unknown): AdminAccountStatus {
  const upper = readTrimmedString(value).toUpperCase();
  if (
    upper === 'ACTIVE' ||
    upper === 'INACTIVE' ||
    upper === 'LOCKED' ||
    upper === 'BANNED' ||
    upper === 'BLOCKED'
  ) {
    return upper;
  }
  return 'UNKNOWN';
}

/**
 * Status column rules:
 * - Unknown: account_status is missing or not recognised
 * - Inactive: any other account_status than ACTIVE
 * - Invited: account_status is ACTIVE and last_login is null
 * - Active: account_status is ACTIVE and last_login is set
 */
export function deriveAdminDisplayStatus(
  accountStatus: AdminAccountStatus,
  lastLogin: string | null,
): AdminDisplayStatus {
  if (accountStatus === 'UNKNOWN') return 'unknown';
  if (accountStatus !== 'ACTIVE') return 'inactive';
  if (!lastLogin) return 'invited';
  return 'active';
}

export function formatAdminUserType(userType: AdminUserType): string {
  switch (userType) {
    case 'SUPER_ADMIN':
      return 'Super Admin';
    case 'ADMIN':
      return 'Admin';
    case 'STAFF':
      return 'Staff';
  }
}

export function parsePermissionsList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      result.push(item.trim());
    } else if (isRecord(item)) {
      const name = readTrimmedString(item.name ?? item.key ?? item.code ?? item.permission);
      if (name) result.push(name);
    }
  }
  return result;
}

export function mapAdminUserDto(dto: AdminUserDto): AdminUser {
  const firstName = readTrimmedString(dto.staffFirstName);
  const lastName = readTrimmedString(dto.staffLastName);
  const email = readTrimmedString(dto.staffEmail) || '—';
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || email;
  const userType = normalizeUserType(dto.user_type);
  const accountStatus = normalizeAccountStatus(dto.account_status);
  const lastLogin = readTrimmedString(dto.last_login) || null;
  const displayStatus = deriveAdminDisplayStatus(accountStatus, lastLogin);

  const role = isRecord(dto.roles) ? dto.roles : null;
  const businessUnit = isRecord(dto.business_unit) ? dto.business_unit : null;
  const officeBranch = isRecord(dto.office_branch) ? dto.office_branch : null;

  const permissions = parsePermissionsList(dto.permissions);

  return {
    staffId: readTrimmedString(dto.staffId),
    firstName,
    lastName,
    fullName,
    email,
    avatar: readTrimmedString(dto.avatar) || null,
    activationStatus: Boolean(dto.activationStatus),
    userType,
    accountStatus,
    displayStatus,
    roleId: role ? readTrimmedString(role.id) || null : null,
    roleName: role ? readTrimmedString(role.name) || null : null,
    roleDescription: role ? readTrimmedString(role.description) || null : null,
    businessUnitId: businessUnit ? readTrimmedString(businessUnit.id) || null : null,
    businessUnitName: businessUnit
      ? readTrimmedString(businessUnit.business_unit_name) || null
      : null,
    branchId: officeBranch ? readTrimmedString(officeBranch.id) || null : null,
    branchName: officeBranch ? readTrimmedString(officeBranch.branch_name) || null : null,
    branchCode: officeBranch ? readTrimmedString(officeBranch.branch_code) || null : null,
    createdAt: readTrimmedString(dto.createdAt) || null,
    updatedAt: readTrimmedString(dto.updatedAt) || null,
    lastLogin,
    ...(permissions !== undefined ? { permissions } : {}),
  };
}

export function unwrapNestedData(payload: unknown): unknown {
  let current: unknown = payload;
  for (let depth = 0; depth < 3; depth += 1) {
    if (isRecord(current) && 'data' in current && current.data !== undefined) {
      current = current.data;
    } else {
      break;
    }
  }
  return current;
}

export function parseAdminUsersListResponse(payload: unknown): AdminUser[] {
  const unwrapped = unwrapNestedData(payload);
  if (!Array.isArray(unwrapped)) return [];
  return unwrapped
    .filter(
      (item): item is Record<string, unknown> => isRecord(item) && typeof item.staffId === 'string',
    )
    .map((item) => mapAdminUserDto(item as unknown as AdminUserDto));
}

export function parseAdminUserDetailResponse(payload: unknown): AdminUser | null {
  const unwrapped = unwrapNestedData(payload);
  if (!isRecord(unwrapped) || typeof unwrapped.staffId !== 'string') return null;
  return mapAdminUserDto(unwrapped as unknown as AdminUserDto);
}

export function parseAdminRolesResponse(payload: unknown): AdminRoleOption[] {
  const unwrapped = unwrapNestedData(payload);
  if (!Array.isArray(unwrapped)) return [];
  const roles: AdminRoleOption[] = [];
  for (const item of unwrapped) {
    if (!isRecord(item)) continue;
    const id = readTrimmedString(item.id);
    const name = readTrimmedString(item.name);
    if (!id || !name) continue;
    const permissions = parsePermissionsList(item.permissions);
    roles.push({
      id,
      name,
      description: readTrimmedString(item.description) || null,
      ...(permissions !== undefined ? { permissions } : {}),
    });
  }
  return roles;
}

export function parseBusinessUnitsResponse(payload: unknown): AdminBusinessUnitOption[] {
  const unwrapped = unwrapNestedData(payload);
  if (!Array.isArray(unwrapped)) return [];
  const units: AdminBusinessUnitOption[] = [];
  for (const item of unwrapped) {
    if (!isRecord(item)) continue;
    const id = readTrimmedString(item.id);
    const name = readTrimmedString(item.business_unit_name ?? item.name);
    if (!id || !name) continue;
    units.push({
      id,
      name,
      description: readTrimmedString(item.description) || null,
    });
  }
  return units;
}

export function parseOfficeBranchesResponse(payload: unknown): AdminOfficeBranchOption[] {
  const unwrapped = unwrapNestedData(payload);
  if (!Array.isArray(unwrapped)) return [];
  const branches: AdminOfficeBranchOption[] = [];
  for (const item of unwrapped) {
    if (!isRecord(item)) continue;
    const id = readTrimmedString(item.id);
    const name = readTrimmedString(item.branch_name ?? item.name);
    if (!id || !name) continue;
    branches.push({
      id,
      name,
      code: readTrimmedString(item.branch_code) || null,
    });
  }
  return branches;
}

export function computeAdminUsersSummary(admins: readonly AdminUser[]): AdminUsersSummary {
  let active = 0;
  let inactive = 0;
  let invited = 0;
  let staffCount = 0;
  let adminCount = 0;
  let superAdminCount = 0;

  for (const admin of admins) {
    if (admin.displayStatus === 'active') active += 1;
    else if (admin.displayStatus === 'inactive') inactive += 1;
    else if (admin.displayStatus === 'invited') invited += 1;

    if (admin.userType === 'STAFF') staffCount += 1;
    else if (admin.userType === 'ADMIN') adminCount += 1;
    else superAdminCount += 1;
  }

  return {
    total: admins.length,
    active,
    inactive,
    invited,
    staffCount,
    adminCount,
    superAdminCount,
  };
}

/** Only the fields the user changed since the form opened, so nobody else's edit is sent back. */
export function getChangedAccess(
  initial: Required<UpdateAdminUserPayload>,
  values: UpdateAdminUserPayload,
): UpdateAdminUserPayload {
  const changed: UpdateAdminUserPayload = {};
  for (const field of ['role', 'business_unit', 'office_branch'] as const) {
    if (values[field] && values[field] !== initial[field]) changed[field] = values[field];
  }
  return changed;
}

export function formatAdminDate(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatAdminDateTime(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const datePart = parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}
