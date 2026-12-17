import type { Permission } from './types/role';

const OTHER_AREA = 'Other';

/** Product areas in display order, matched on the start of a permission's code. */
const PERMISSION_AREAS: ReadonlyArray<{ prefix: string; area: string }> = [
  { prefix: 'customer-kyc:', area: 'KYC corrections' },
  { prefix: 'customer:status:', area: 'Customer status' },
  { prefix: 'customer-closure:', area: 'Account closure' },
  { prefix: 'audit-log:', area: 'Audit trail' },
  { prefix: 'role:', area: 'Roles' },
];

/** Where each known permission is used, in display order. `null`: no screen here yet. */
const PERMISSION_SCREENS: Record<string, string | null> = {
  'customer-kyc:correct:request': 'Customer detail → KYC corrections',
  'customer-kyc:correct:approve': 'Home → KYC corrections',
  'customer:status:change': 'Customer detail → Customer status',
  'customer-closure:review': null,
  'customer-closure:approve': null,
  'audit-log:read': 'Audit trail → Audit events',
  'audit-log:hold:request': 'Audit trail → Legal holds',
  'audit-log:hold:approve': 'Audit trail → Legal holds',
  'role:create': 'Roles and permissions',
  'role:edit': 'Roles and permissions',
  'role:delete': 'Roles and permissions',
};

const CODE_ORDER = Object.keys(PERMISSION_SCREENS);

/** Some older permissions have no description, so fall back to the code. */
export function getPermissionLabel(permission: Permission): string {
  return permission.description ?? permission.code;
}

export function getPermissionArea(code: string): string {
  return PERMISSION_AREAS.find(({ prefix }) => code.startsWith(prefix))?.area ?? OTHER_AREA;
}

export function getPermissionScreen(code: string): string | null {
  return PERMISSION_SCREENS[code] ?? null;
}

/** By area, then in the order the product lists them. The API returns newest first. */
export function sortPermissions(permissions: readonly Permission[]): Permission[] {
  const areaRank = (code: string) => {
    const index = PERMISSION_AREAS.findIndex(({ prefix }) => code.startsWith(prefix));
    return index === -1 ? PERMISSION_AREAS.length : index;
  };
  const codeRank = (code: string) => {
    const index = CODE_ORDER.indexOf(code);
    return index === -1 ? CODE_ORDER.length : index;
  };
  return [...permissions].sort(
    (a, b) =>
      areaRank(a.code) - areaRank(b.code) ||
      codeRank(a.code) - codeRank(b.code) ||
      a.code.localeCompare(b.code),
  );
}

export function groupPermissionsByArea(
  permissions: readonly Permission[],
): Array<{ area: string; permissions: Permission[] }> {
  const groups = new Map<string, Permission[]>();
  for (const permission of sortPermissions(permissions)) {
    const area = getPermissionArea(permission.code);
    groups.set(area, [...(groups.get(area) ?? []), permission]);
  }
  return Array.from(groups, ([area, items]) => ({ area, permissions: items }));
}
