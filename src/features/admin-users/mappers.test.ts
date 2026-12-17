import { describe, expect, it } from 'vitest';
import {
  computeAdminUsersSummary,
  deriveAdminDisplayStatus,
  formatAdminUserType,
  getChangedAccess,
  parseAdminRolesResponse,
  parseAdminUserDetailResponse,
  parseAdminUsersListResponse,
  parseBusinessUnitsResponse,
  parseOfficeBranchesResponse,
} from './mappers';

describe('admin-users mappers', () => {
  it('derives Invited, Active, and Inactive display statuses with Inactive taking precedence', () => {
    expect(deriveAdminDisplayStatus('ACTIVE', null)).toBe('invited');
    expect(deriveAdminDisplayStatus('ACTIVE', '2026-12-10T09:14:22.000Z')).toBe('active');
    expect(deriveAdminDisplayStatus('INACTIVE', null)).toBe('inactive');
    expect(deriveAdminDisplayStatus('LOCKED', '2026-12-10T09:14:22.000Z')).toBe('inactive');
    expect(deriveAdminDisplayStatus('BANNED', null)).toBe('inactive');
    expect(deriveAdminDisplayStatus('BLOCKED', null)).toBe('inactive');
  });

  it('sends only the fields changed in the edit form', () => {
    const initial = { role: 'role-a', business_unit: 'unit-a', office_branch: '' };
    expect(getChangedAccess(initial, initial)).toEqual({});
    expect(getChangedAccess(initial, { ...initial, office_branch: 'branch-b' })).toEqual({
      office_branch: 'branch-b',
    });
    expect(getChangedAccess(initial, { ...initial, role: '' })).toEqual({});
  });

  it('never reads a missing or new status as Inactive', () => {
    for (const account_status of [undefined, null, 'SUSPENDED']) {
      const admin = parseAdminUserDetailResponse({ data: { staffId: 'a', account_status } });
      expect(admin?.displayStatus).toBe('unknown');
    }
  });

  it('parses double-wrapped GET /api/user/admin list payload including null unit/branch', () => {
    const payload = {
      success: true,
      data: {
        success: true,
        data: [
          {
            staffId: 'a41f9c20-6b3d-4e7f-8a1b-5c2d3e4f5a6b',
            staffFirstName: 'Tunde',
            staffLastName: 'Bello',
            avatar: null,
            activationStatus: false,
            staffEmail: 'tunde.bello@example.com',
            last_login: null,
            user_type: 'STAFF',
            account_status: 'ACTIVE',
            createdAt: '2026-12-15T11:30:00.000Z',
            updatedAt: '2026-12-15T11:30:00.000Z',
            roles: {
              id: 'c9d8e7f6-a5b4-4c3d-9e2f-1a0b9c8d7e6f',
              name: 'KYC Correction Officer',
              description: null,
            },
            business_unit: {
              id: '3e8a1f2b-7c4d-4b5e-9f60-1a2b3c4d5e6f',
              business_unit_name: 'Compliance',
            },
            office_branch: {
              id: '9b7c6d5e-4f3a-4b2c-8d1e-0f9a8b7c6d5e',
              branch_name: 'Head Office',
              branch_code: 'SOH_HO_001',
            },
          },
          {
            staffId: '0c32af79-5d1e-4c8a-9b8e-2f6a1d3c4e51',
            staffFirstName: 'Grace',
            staffLastName: 'Okafor',
            avatar: null,
            activationStatus: true,
            staffEmail: 'grace.okafor@example.com',
            last_login: '2026-12-10T09:14:22.000Z',
            user_type: 'SUPER_ADMIN',
            account_status: 'ACTIVE',
            createdAt: '2026-11-02T08:00:00.000Z',
            updatedAt: '2026-12-10T09:14:22.000Z',
            roles: {
              id: '7b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8',
              name: 'Super Admin',
              description: 'Full access',
            },
            business_unit: null,
            office_branch: null,
          },
        ],
      },
    };

    const admins = parseAdminUsersListResponse(payload);
    expect(admins).toHaveLength(2);

    expect(admins[0]).toMatchObject({
      staffId: 'a41f9c20-6b3d-4e7f-8a1b-5c2d3e4f5a6b',
      fullName: 'Tunde Bello',
      email: 'tunde.bello@example.com',
      userType: 'STAFF',
      displayStatus: 'invited',
      roleName: 'KYC Correction Officer',
      businessUnitName: 'Compliance',
      branchName: 'Head Office',
      branchCode: 'SOH_HO_001',
    });

    expect(admins[1]).toMatchObject({
      staffId: '0c32af79-5d1e-4c8a-9b8e-2f6a1d3c4e51',
      fullName: 'Grace Okafor',
      userType: 'SUPER_ADMIN',
      displayStatus: 'active',
      roleName: 'Super Admin',
      businessUnitName: null,
      branchName: null,
    });

    expect(computeAdminUsersSummary(admins)).toEqual({
      total: 2,
      active: 1,
      inactive: 0,
      invited: 1,
      staffCount: 1,
      adminCount: 0,
      superAdminCount: 1,
    });
  });

  it('parses GET /api/user/admin/a/:id detail payload with permissions', () => {
    const detail = parseAdminUserDetailResponse({
      success: true,
      data: {
        success: true,
        data: {
          staffId: 'a41f9c20-6b3d-4e7f-8a1b-5c2d3e4f5a6b',
          staffFirstName: 'Tunde',
          staffLastName: 'Bello',
          staffEmail: 'tunde.bello@example.com',
          user_type: 'ADMIN',
          account_status: 'ACTIVE',
          last_login: '2026-12-15T12:00:00.000Z',
          permissions: ['customer-kyc:correct:request', { name: 'customer:status:change' }],
        },
      },
    });

    expect(detail).not.toBeNull();
    expect(detail?.permissions).toEqual(['customer-kyc:correct:request', 'customer:status:change']);
    expect(formatAdminUserType(detail!.userType)).toBe('Admin');
  });

  it('parses roles, business units, and office branches lookup payloads', () => {
    const roles = parseAdminRolesResponse({
      success: true,
      data: {
        data: [
          {
            id: 'c9d8e7f6-a5b4-4c3d-9e2f-1a0b9c8d7e6f',
            name: 'KYC Correction Officer',
            description: 'Proposes KYC corrections',
          },
        ],
      },
    });
    expect(roles).toEqual([
      {
        id: 'c9d8e7f6-a5b4-4c3d-9e2f-1a0b9c8d7e6f',
        name: 'KYC Correction Officer',
        description: 'Proposes KYC corrections',
      },
    ]);

    const units = parseBusinessUnitsResponse({
      success: true,
      data: {
        data: [
          {
            id: '3e8a1f2b-7c4d-4b5e-9f60-1a2b3c4d5e6f',
            business_unit_name: 'Compliance',
            description: 'Regulatory compliance',
          },
        ],
      },
    });
    expect(units).toEqual([
      {
        id: '3e8a1f2b-7c4d-4b5e-9f60-1a2b3c4d5e6f',
        name: 'Compliance',
        description: 'Regulatory compliance',
      },
    ]);

    const branches = parseOfficeBranchesResponse({
      success: true,
      data: {
        data: [
          {
            id: '9b7c6d5e-4f3a-4b2c-8d1e-0f9a8b7c6d5e',
            branch_name: 'Head Office',
            branch_code: 'SOH_HO_001',
          },
        ],
      },
    });
    expect(branches).toEqual([
      {
        id: '9b7c6d5e-4f3a-4b2c-8d1e-0f9a8b7c6d5e',
        name: 'Head Office',
        code: 'SOH_HO_001',
      },
    ]);
  });
});
