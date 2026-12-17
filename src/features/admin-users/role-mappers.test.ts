import { describe, expect, it } from 'vitest';
import { mapAdminUserDto } from './mappers';
import { groupPermissionsByArea } from './permission-copy';
import {
  buildPermissionRows,
  buildRoleRows,
  getRoleChanges,
  parsePermissionsResponse,
  parseRolesResponse,
} from './role-mappers';

const permission = (id: string, code: string, description: string | null = null) => ({
  id,
  code,
  description,
});
const role = (id: string, name: string, permissions = [permission('p1', 'audit-log:read')]) => ({
  id,
  name,
  description: null,
  permissions,
});
const admin = (staffId: string, roleId: string | null, user_type = 'STAFF') =>
  mapAdminUserDto({ staffId, user_type, roles: roleId ? { id: roleId, name: 'R' } : null });

describe('role mappers', () => {
  it('reads the documented double-wrapped payloads', () => {
    const permissions = [{ id: 'p1', name: 'audit-log:read', description: null }];
    expect(
      parseRolesResponse({ data: { data: [{ id: 'r1', name: 'Auditor', permissions }] } }),
    ).toEqual([role('r1', 'Auditor')]);
    expect(parsePermissionsResponse({ data: { data: permissions } })).toEqual([
      permission('p1', 'audit-log:read'),
    ]);
  });

  it('does not read a broken reply as an empty list', () => {
    expect(parseRolesResponse({ success: true })).toBeNull();
    expect(parsePermissionsResponse('')).toBeNull();
  });

  it('adds one Super Admin row and groups admins by the role they hold', () => {
    const rows = buildRoleRows(
      [role('r1', 'Audit Investigator'), role('r2', 'Collections'), role('old', 'super admin')],
      [admin('boss', null, 'SUPER_ADMIN'), admin('a', 'r1'), admin('b', 'r1')],
    );
    expect(rows.map((row) => [row.name, row.isBuiltIn, row.holders?.length])).toEqual([
      ['Super Admin', true, 1],
      ['Audit Investigator', true, 2],
      ['Collections', false, 0],
    ]);
  });

  it('lists admins of another type who are assigned the Super Admin role', () => {
    const assigned = mapAdminUserDto({
      staffId: 'c',
      user_type: 'ADMIN',
      roles: { id: 'old', name: 'Super Admin' },
    });
    const [superAdmin] = buildRoleRows([], [admin('boss', null, 'SUPER_ADMIN'), assigned]);
    expect(superAdmin.holders?.map((holder) => holder.staffId)).toEqual(['boss', 'c']);
  });

  it('keeps unknown holders and roles unknown instead of showing none', () => {
    const permissions = [permission('p1', 'audit-log:read')];
    const rows = buildRoleRows([role('r1', 'Auditor')], null);
    expect(buildPermissionRows(permissions, rows)[0]).toMatchObject({
      roleNames: ['Auditor'],
      holders: null,
    });
    expect(buildPermissionRows(permissions, null)[0].roleNames).toBeNull();
  });

  it('groups permissions by area in product order and keeps ones it does not know', () => {
    const groups = groupPermissionsByArea([
      permission('1', 'loans:approve'),
      permission('2', 'role:delete'),
      permission('3', 'role:create'),
      permission('4', 'customer-kyc:correct:request'),
    ]);
    expect(groups.map((g) => [g.area, g.permissions.map((p) => p.id)])).toEqual([
      ['KYC corrections', ['4']],
      ['Roles', ['3', '2']],
      ['Other', ['1']],
    ]);
  });

  it('sends only changed fields, and the whole permission list when that changed', () => {
    const saved = { ...role('r1', 'Auditor'), description: 'Audit' };
    const same = { name: ' Auditor ', description: 'Audit', permissions: ['p1'] };
    expect(getRoleChanges(saved, same)).toEqual({});
    expect(getRoleChanges(saved, { ...same, permissions: ['p1', 'p2'] })).toEqual({
      permissions: ['p1', 'p2'],
    });
    expect(getRoleChanges(saved, { ...same, name: 'Lead' })).toEqual({ name: 'Lead' });
  });
});
