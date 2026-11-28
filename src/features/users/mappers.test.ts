import { describe, expect, it } from 'vitest';
import {
  buildCustomerOverviewSummary,
  buildCustomersQueryString,
  mapAdminStaffDto,
  mapCustomerAccountDto,
  parseAdminUsersResponse,
  parseCustomersResponse,
} from './mappers';

describe('users mappers', () => {
  it('builds paginated query string with defaults and bounds', () => {
    expect(buildCustomersQueryString()).toBe('page=1&per_page=15');
    expect(buildCustomersQueryString({ page: 3, per_page: 25 })).toBe('page=3&per_page=25');
    expect(buildCustomersQueryString({ page: 0, per_page: 500 })).toBe('page=1&per_page=100');
  });

  it('maps CustomerAccountDto from GET /api/user/user/all', () => {
    const mapped = mapCustomerAccountDto({
      id: '00000000-0000-4000-8000-000000000001',
      first_name: 'Tunde',
      last_name: 'Bakare',
      phone: '08012345678',
      user_txn_ref: 'SFCL-USR-001',
      email: 'tunde@example.com',
      account_status: 'ACTIVE',
      bvn: '22233344455',
      documents_verified: 'VERIFIED',
      created_at: '2026-11-01T10:00:00.000Z',
      last_login: '2026-11-18T09:00:00.000Z',
    });

    expect(mapped).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Tunde Bakare',
      email: 'tunde@example.com',
      phone: '08012345678',
      role: 'customer',
      status: 'active',
      tier: 'Tier 2',
      walletBalance: null,
      joinedDate: '2026-11-01T10:00:00.000Z',
      lastLogin: '2026-11-18T09:00:00.000Z',
      customerRef: 'SFCL-USR-001',
      bvnVerified: true,
    });

    const unnamed = mapCustomerAccountDto({
      id: '00000000-0000-4000-8000-000000000002',
      first_name: null,
      last_name: null,
      email: 'unnamed@example.com',
    });
    expect(unnamed.name).toBe('N/A');
  });

  it('parses paginated customer response envelope', () => {
    const parsed = parseCustomersResponse({
      status_code: 200,
      success: true,
      data: {
        data: [
          {
            id: 'cust-1',
            first_name: 'Ngozi',
            last_name: 'Eze',
            email: 'ngozi@example.com',
            phone: '08023456789',
            account_status: 'PENDING',
            created_at: '2026-11-05T10:00:00.000Z',
          },
        ],
        meta: {
          total: 32,
          page: 2,
          last_page: 3,
        },
      },
    }, 2, 15);

    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].status).toBe('pending');
    expect(parsed.data[0].tier).toBeNull();
    expect(parsed.meta).toEqual({
      total: 32,
      page: 2,
      perPage: 15,
      lastPage: 3,
    });
  });

  it('parses nested data.data.data customer response envelope', () => {
    const parsed = parseCustomersResponse({
      success: true,
      data: {
        data: {
          data: [
            {
              id: 'cbf2760c-bfe3-426f-a48f-20c65daa4f8c',
              first_name: 'Ayomide',
              last_name: 'Asaniyan',
              email: 'ayomidepaulasaniyan+100@gmail.com',
              phone: '08142262663',
              account_status: 'INACTIVE',
              documents_verified: 'NOT_VERIFIED',
              bvn: '',
              nin: '',
              created_at: '2026-11-13T08:56:06.505Z',
            },
          ],
          meta: {
            total: 20,
            page: '1',
            last_page: 2,
          },
        },
      },
      meta: { timestamp: '2026-11-20T07:51:47.970Z', statusCode: 200 },
    }, 1, 15);

    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].name).toBe('Ayomide Asaniyan');
    expect(parsed.data[0].status).toBe('suspended');
    expect(parsed.meta).toEqual({
      total: 20,
      page: 1,
      perPage: 15,
      lastPage: 2,
    });
  });

  it('maps and parses AdminStaffDto from GET /api/user/admin', () => {
    const activeAdmin = mapAdminStaffDto({
      staffId: '00000000-0000-4000-8000-0000000000a1',
      staffFirstName: 'Amina',
      staffLastName: 'Bello',
      activationStatus: true,
      staffEmail: 'amina.bello@sfcl.com',
      account_status: 'ACTIVE',
      createdAt: '2026-10-01T10:00:00.000Z',
      last_login: '2026-11-18T08:30:00.000Z',
    });

    expect(activeAdmin.role).toBe('admin');
    expect(activeAdmin.status).toBe('active');
    expect(activeAdmin.name).toBe('Amina Bello');

    const admins = parseAdminUsersResponse({
      status_code: 200,
      success: true,
      data: [
        {
          staffId: 'a1',
          staffFirstName: 'Amina',
          staffLastName: 'Bello',
          activationStatus: true,
          staffEmail: 'amina@sfcl.com',
          account_status: 'ACTIVE',
          createdAt: '2026-10-01T10:00:00.000Z',
        },
        {
          staffId: 'a2',
          staffFirstName: 'Kemi',
          staffLastName: 'Ade',
          activationStatus: false,
          staffEmail: 'kemi@sfcl.com',
          account_status: 'SUSPENDED',
          createdAt: '2026-10-02T10:00:00.000Z',
        },
      ],
    });

    const summary = buildCustomerOverviewSummary([
      {
        id: 'c1',
        name: 'Tunde Bakare',
        email: 'tunde@example.com',
        phone: '08012345678',
        role: 'customer',
        status: 'active',
        joinedDate: '2026-11-01T10:00:00.000Z',
      },
    ], admins);

    expect(summary).toEqual({
      activeCustomers: 1,
      incompleteRegistrations: 0,
      inactiveCustomers: 0,
      adminUsers: 2,
      activeAdmins: 1,
    });

    const nestedAdmins = parseAdminUsersResponse({
      success: true,
      data: {
        success: true,
        data: [
          {
            staffId: '0c32af79-0bed-4e88-bb8e-cf2b31316a53',
            staffFirstName: 'Heritage',
            staffLastName: 'Ayomide',
            activationStatus: true,
            staffEmail: 'heritageayomide2017@gmail.com',
            account_status: 'ACTIVE',
            createdAt: '2026-11-16T13:51:02.962Z',
          },
        ],
      },
      meta: { timestamp: '2026-11-20T07:54:37.742Z', statusCode: 200 },
    });

    expect(nestedAdmins).toHaveLength(1);
    expect(nestedAdmins[0].name).toBe('Heritage Ayomide');
    expect(nestedAdmins[0].status).toBe('active');
  });
});
