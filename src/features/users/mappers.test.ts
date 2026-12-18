import { describe, expect, it } from 'vitest';
import {
  buildCustomerOverviewSummary,
  buildCustomersQueryString,
  isCustomerFrozen,
  mapAdminStaffDto,
  mapCustomerAccountDto,
  parseAdminUsersResponse,
  parseCustomerDetailResponse,
  parseCustomerInvestmentsTabResponse,
  parseCustomerLoansTabResponse,
  parseCustomerOverviewReportResponse,
  parseCustomerStatusHistoryResponse,
  parseCustomerTransactionsTabResponse,
  parseCustomersResponse,
  parseCustomersTotal,
  parseUnfreezeCustomerResponse,
} from './mappers';

describe('users mappers', () => {
  it('builds paginated query string with defaults and bounds', () => {
    expect(buildCustomersQueryString()).toBe('page=1&per_page=15');
    expect(buildCustomersQueryString({ page: 3, per_page: 25 })).toBe('page=3&per_page=25');
    expect(buildCustomersQueryString({ page: 0, per_page: 500 })).toBe('page=1&per_page=100');
  });

  it('adds user_type to the customer list query', () => {
    expect(buildCustomersQueryString({ page: 2, per_page: 100, user_type: 'USER' })).toBe(
      'page=2&per_page=100&user_type=USER',
    );
  });

  it('adds is_frozen to the customer list query only when it is set', () => {
    expect(buildCustomersQueryString({ per_page: 1, user_type: 'USER', is_frozen: true })).toBe(
      'page=1&per_page=1&user_type=USER&is_frozen=true',
    );
    expect(buildCustomersQueryString({ is_frozen: false })).toBe(
      'page=1&per_page=15&is_frozen=false',
    );
  });

  it('reads the list total without counting the rows', () => {
    expect(parseCustomersTotal({ data: { data: [{ id: 'a' }], meta: { total: 7 } } })).toBe(7);
    expect(parseCustomersTotal({ data: [], meta: { total: 0 } })).toBe(0);
    expect(parseCustomersTotal({ data: { data: [{ id: 'a' }] } })).toBeNull();
    expect(parseCustomersTotal({ data: { data: [], meta: { total: '3' } } })).toBeNull();
    expect(parseCustomersTotal(null)).toBeNull();
  });

  it('maps the list fields that replace BVN and NIN', () => {
    const base = { id: 'c1', first_name: 'Ada', account_status: 'ACTIVE' };
    const gold = mapCustomerAccountDto({
      ...base,
      kyc_tier: 3,
      bvn_verified: true,
      registration_complete: true,
    });
    expect(gold).toMatchObject({ tier: 'Tier 3', bvnVerified: true, status: 'active' });

    const unfinished = mapCustomerAccountDto({
      ...base,
      kyc_tier: 0,
      registration_complete: false,
    });
    expect(unfinished).toMatchObject({ tier: null, status: 'pending' });

    const inactive = mapCustomerAccountDto({
      ...base,
      account_status: 'INACTIVE',
      registration_complete: true,
    });
    expect(inactive.status).toBe('suspended');

    const selfFrozen = mapCustomerAccountDto({ ...base, is_frozen: true, frozen_by: 'c1' });
    expect(selfFrozen).toMatchObject({ isFrozen: true, frozenByCustomer: true, status: 'active' });
    const staffFrozen = mapCustomerAccountDto({ ...base, is_frozen: true, frozen_by: 'staff' });
    expect(staffFrozen.frozenByCustomer).toBe(false);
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
      isFrozen: false,
      frozenByCustomer: false,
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
    const parsed = parseCustomersResponse(
      {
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
      },
      2,
      15,
    );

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
    const parsed = parseCustomersResponse(
      {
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
      },
      1,
      15,
    );

    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].name).toBe('Ayomide Asaniyan');
    expect(parsed.data[0].status).toBe('pending');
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

    const summary = buildCustomerOverviewSummary(
      [
        {
          id: 'c1',
          name: 'Tunde Bakare',
          email: 'tunde@example.com',
          phone: '08012345678',
          role: 'customer',
          status: 'active',
          joinedDate: '2026-11-01T10:00:00.000Z',
        },
      ],
      admins,
    );

    expect(summary).toEqual({
      totalCustomers: 1,
      activeCustomers: 1,
      incompleteRegistrations: 0,
      inactiveCustomers: 0,
      frozenAccounts: 0,
      activeFrozenAccounts: 0,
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

  it('parses GET /api/user/admin/reports/customers response envelope', () => {
    const summary = parseCustomerOverviewReportResponse({
      success: true,
      data: {
        totalCustomers: 252,
        activeCustomers: 186,
        inactiveCustomers: 38,
        incompleteRegistrations: 28,
        adminUsers: 5,
        activeAdminUsers: 4,
      },
    });

    expect(summary).toEqual({
      totalCustomers: 252,
      activeCustomers: 186,
      incompleteRegistrations: 28,
      inactiveCustomers: 38,
      adminUsers: 5,
      activeAdmins: 4,
    });
  });

  it('normalizes BLOCKED to suspended and INACTIVE to pending', () => {
    expect(mapCustomerAccountDto({ id: '1', account_status: 'BLOCKED' }).status).toBe('suspended');
    expect(mapCustomerAccountDto({ id: '2', account_status: 'LOCKED' }).status).toBe('suspended');
    expect(mapCustomerAccountDto({ id: '3', account_status: 'INACTIVE' }).status).toBe('pending');
  });

  it('parses GET /api/user/admin/customers/:id detail payload', () => {
    const profile = parseCustomerDetailResponse({
      success: true,
      data: {
        profile: {
          id: 'cust-1',
          first_name: 'Ada',
          last_name: 'Obi',
          email: 'ada@example.com',
          customer_reference: 'REF-123',
          phone: '08011112222',
          account_status: 'BLOCKED',
          bvn_provided: true,
          kyc_level: 1,
          kyc_level_name: 'BRONZE',
          created_at: '2026-10-01T00:00:00.000Z',
          last_login: '2026-11-29T10:00:00.000Z',
        },
        accounts: [{ account_number: '1100000001', account_type: 'SAVINGS' }],
        summary: {
          investments: { subscriptions: 3, running: 2, runningBalance: 450000 },
          loans: { applications: 2, active: 1, activeAmount: 300000, inReview: 1 },
          lease: { applications: 1, active: 1, activeAmount: 900000, inReview: 0 },
          transactions: {
            totalTransactions: 12,
            inflows: { count: 7, amount: 200000 },
            outflows: { count: 5, amount: 150000 },
          },
        },
      },
    });

    expect(profile.user.status).toBe('suspended');
    expect(profile.user.firstName).toBe('Ada');
    expect(profile.user.otherNames).toBe('');
    expect(profile.user.lastName).toBe('Obi');
    expect(profile.user.rawStatus).toBe('BLOCKED');
    expect(profile.accountNumber).toBe('1100000001');
    expect(profile.customerRef).toBe('REF-123');
    expect(profile.investmentPortfolio).toEqual({ total: 450000, activeCount: 2, totalCount: 3 });
    expect(profile.loans).toEqual({ total: 300000, activeCount: 1, totalCount: 2 });
    expect(profile.lease).toEqual({ total: 900000, activeCount: 1, totalCount: 1 });
    expect(profile.transactionsCount).toBe(12);
    expect(profile.transactionsVolume).toBe(350000);
  });

  it('parses customer tabs and status history', () => {
    const txns = parseCustomerTransactionsTabResponse({
      success: true,
      data: {
        items: [
          {
            id: 't1',
            txn_ref: 'TXN-1',
            amount: 5000,
            transaction_type: 'CREDIT',
            transaction_status: 'COMPLETED',
            narration: 'Deposit',
            txn_date: '2026-11-30T10:00:00.000Z',
          },
        ],
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
      },
    });
    expect(txns.items[0]?.status).toBe('successful');

    const invs = parseCustomerInvestmentsTabResponse({
      success: true,
      data: {
        items: [
          {
            id: 'i1',
            product_name: 'Fixed Income Note',
            subscription_status: 'RUNNING',
            subscription_amount: 100000,
          },
        ],
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
      },
    });
    expect(invs.items[0]?.product).toBe('Fixed Income Note');

    const loans = parseCustomerLoansTabResponse({
      success: true,
      data: {
        items: [
          {
            id: 'l1',
            application_reference: 'LN-1',
            loan_type: 'PERSONAL',
            category: 'PERSONAL',
            status: 'DISBURSED',
            loan_amount: 250000,
            loan_tenor_in_months: 6,
            created_at: '2026-11-01T00:00:00.000Z',
          },
        ],
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
      },
    });
    expect(loans.items[0]?.status).toBe('disbursed');

    const history = parseCustomerStatusHistoryResponse({
      success: true,
      data: [
        {
          id: 'h1',
          old_status: 'ACTIVE',
          new_status: 'BLOCKED',
          reason: 'Customer emergency freeze (self-service from the app)',
          changed_by: 'Ada Obi',
          created_at: '2026-11-30T10:00:00.000Z',
        },
        {
          id: 'h2',
          from_status: 'BLOCKED',
          to_status: 'ACTIVE',
          reason: 'Called the customer; phone recovered and identity confirmed',
          changed_by: 'super-admin-id',
          changed_by_email: 'super@sfcl.com',
          created_at: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
    expect(history[0]?.newStatus).toBe('BLOCKED');
    expect(history[1]).toMatchObject({
      oldStatus: 'BLOCKED',
      newStatus: 'ACTIVE',
      changedBy: 'super@sfcl.com',
    });
  });

  it('parses action, actor_type, reason_code, freeze fields, and freeze/unfreeze responses', () => {
    const history = parseCustomerStatusHistoryResponse({
      success: true,
      data: [
        {
          id: 'h-freeze',
          action: 'FREEZE',
          actor_type: 'ADMIN',
          reason_code: 'SUSPECTED_FRAUD',
          from_status: 'ACTIVE',
          to_status: 'ACTIVE',
          reason: 'Customer called from registered number; ticket #1234',
          changed_by: 'admin-1',
          changed_by_email: 'admin@sfcl.com',
          created_at: '2026-12-02T10:00:00.000Z',
        },
      ],
    });
    expect(history[0]).toMatchObject({
      action: 'FREEZE',
      actorType: 'ADMIN',
      reasonCode: 'SUSPECTED_FRAUD',
      changedBy: 'admin@sfcl.com',
    });

    const profile = parseCustomerDetailResponse({
      success: true,
      data: {
        profile: {
          id: 'cust-frozen',
          first_name: 'Kemi',
          last_name: 'Alabi',
          email: 'kemi@example.com',
          account_status: 'ACTIVE',
          is_frozen: true,
          frozen_by_customer: false,
          frozen_at: '2026-12-01T09:14:22.000Z',
          frozen_by: 'admin@sfcl.com',
          frozen_reason: 'Customer called from registered number; ticket #1234',
        },
      },
    });
    expect(profile.user.isFrozen).toBe(true);
    expect(profile.user.frozenByCustomer).toBe(false);
    expect(profile.user.frozenAt).toBe('2026-12-01T09:14:22.000Z');
    expect(profile.user.frozenBy).toBe('admin@sfcl.com');
    expect(profile.user.frozenReason).toBe('Customer called from registered number; ticket #1234');

    const unfrozen = parseUnfreezeCustomerResponse({
      id: 'row-1',
      user_id: 'cust-frozen',
      action: 'UNFREEZE',
      actor_type: 'ADMIN',
      reason: 'Called the customer; phone recovered and identity confirmed',
      changed_by: 'super-admin-1',
      changed_by_email: 'super@sfcl.com',
      created_at: '2026-12-02T11:00:00.000Z',
    });
    expect(unfrozen).toMatchObject({
      action: 'UNFREEZE',
      actorType: 'ADMIN',
      toStatus: null,
      changedByEmail: 'super@sfcl.com',
    });
  });
});

describe('isCustomerFrozen', () => {
  it('treats any freeze signal as frozen', () => {
    expect(isCustomerFrozen({ is_frozen: true })).toBe(true);
    expect(isCustomerFrozen({ is_frozen: false, frozen_by_customer: true })).toBe(true);
    expect(isCustomerFrozen({ is_frozen: false, account_status: 'frozen' })).toBe(true);
    expect(isCustomerFrozen({ frozen_at: '2026-12-17T10:00:00.000Z' })).toBe(true);
  });

  it('trusts an explicit false flag over a leftover freeze timestamp', () => {
    expect(isCustomerFrozen({ is_frozen: false, frozen_at: '2026-12-01T10:00:00.000Z' })).toBe(
      false,
    );
    expect(isCustomerFrozen({ account_status: 'ACTIVE' })).toBe(false);
  });
});
