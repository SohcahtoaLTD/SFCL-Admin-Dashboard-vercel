import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authenticatedServerFetch = vi.fn();
const getTransactions = vi.fn();
const getInvestments = vi.fn();
const getLoans = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/auth-session', () => ({ authenticatedServerFetch }));
vi.mock('@/features/transactions/server', () => ({ getTransactions }));
vi.mock('@/features/investments/server', () => ({ getInvestments }));
vi.mock('@/features/loans/server', () => {
  const isLeaseLoan = (loan: { category?: string; product: string }) =>
    loan.category ? loan.category === 'LEASE' : loan.product === 'Lease';
  return {
    collectAllLoanPages: async (
      fetchPage: (page: number, perPage: number) => Promise<{ data: unknown[] }>,
    ) => (await fetchPage(1, 100)).data,
    getDemoLoans: () => [],
    getLoans,
    isLeaseLoan,
    isLiveLoansApi: () => true,
  };
});

const {
  getCustomerActivity,
  getCustomerProfile,
  getFrozenCustomerCount,
  getPendingKycCorrections,
  MAX_CORRECTION_NAME_LOOKUPS,
} = await import('./users');

const EMAIL = 'ada@example.com';

describe('getCustomerActivity', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getTransactions.mockResolvedValue({ data: [{ id: 't1', customerEmail: EMAIL }] });
    getInvestments.mockResolvedValue({
      data: [{ id: 'i1', customerEmail: 'other@example.com', userId: 'u-1' }],
    });
    getLoans.mockResolvedValue({ data: [{ id: 'l1', customerEmail: ' ADA@example.com ' }] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    getTransactions.mockReset();
    getInvestments.mockReset();
    getLoans.mockReset();
  });

  it("returns the customer's rows and marks every section available", async () => {
    const activity = await getCustomerActivity(EMAIL, 'u-1');

    expect(activity.transactions.map((row) => row.id)).toEqual(['t1']);
    expect(activity.investments.map((row) => row.id)).toEqual(['i1']);
    expect(activity.loans.map((row) => row.id)).toEqual(['l1']);
    expect(activity.unavailable).toEqual({ transactions: false, investments: false, loans: false });
  });

  it('flags a failed section instead of passing it off as empty', async () => {
    getLoans.mockRejectedValue(new Error('gateway timeout'));

    const activity = await getCustomerActivity(EMAIL, 'u-1');

    expect(activity.loans).toEqual([]);
    expect(activity.unavailable).toEqual({ transactions: false, investments: false, loans: true });
    expect(activity.transactions).toHaveLength(1);
    expect(console.error).toHaveBeenCalledWith(
      '[customer-activity] loans request failed',
      expect.any(Error),
    );
  });
});

describe('getCustomerProfile 404 handling', () => {
  afterEach(() => {
    authenticatedServerFetch.mockReset();
  });

  it('throws a load error on non-JSON 404 (e.g. offline tunnel) instead of triggering notFound()', async () => {
    authenticatedServerFetch.mockResolvedValueOnce(
      new Response('', { status: 404, headers: { 'content-type': 'text/plain' } }),
    );

    await expect(getCustomerProfile('cbf2760c-bfe3-426f-a48f-20c65daa4f8c')).rejects.toThrow(
      'Unable to load customer profile. Please try again.',
    );
  });

  it('falls back to customer list record when detail endpoint returns JSON 404 for an incomplete customer', async () => {
    authenticatedServerFetch
      .mockResolvedValueOnce(
        Response.json(
          { success: false, error: { message: 'Customer not found' } },
          { status: 404 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          data: {
            data: [
              {
                id: 'cbf2760c-bfe3-426f-a48f-20c65daa4f8c',
                first_name: 'Tunde',
                last_name: 'Ojo',
                email: 'tunde.ojo@example.com',
                phone: '+2348011111111',
                account_status: 'INACTIVE',
                created_at: '2026-11-20T10:00:00.000Z',
              },
            ],
            meta: { total: 1, page: 1, last_page: 1 },
          },
        }),
      );

    const profile = await getCustomerProfile('cbf2760c-bfe3-426f-a48f-20c65daa4f8c');
    expect(profile).not.toBeNull();
    expect(profile?.user.name).toBe('Tunde Ojo');
    expect(profile?.user.status).toBe('pending');
  });
});

describe('getPendingKycCorrections customer names', () => {
  afterEach(() => {
    authenticatedServerFetch.mockReset();
  });

  const correction = (id: string, userId: string) => ({
    id,
    user_id: userId,
    status: 'PENDING',
    previous_values: { address: 'Old' },
    new_values: { address: 'New' },
    reason: 'Customer moved house',
    evidence_ref: 'SUP-1',
    requested_by: 'staff-1',
    created_at: '2026-12-07T10:00:00.000Z',
  });

  it('looks up each customer once and leaves a row unnamed when the lookup fails', async () => {
    authenticatedServerFetch.mockImplementation(async (path: string) => {
      if (path.startsWith('/api/user/admin/kyc-corrections')) {
        return Response.json({
          success: true,
          data: [correction('c1', 'u-1'), correction('c2', 'u-1'), correction('c3', 'u-2')],
        });
      }
      if (path === '/api/user/admin/customers/u-1') {
        return Response.json({
          success: true,
          data: { profile: { id: 'u-1', first_name: 'Ada', last_name: 'Obi' } },
        });
      }
      return Response.json({ success: false }, { status: 500 });
    });

    const records = await getPendingKycCorrections();
    expect(records.map((r) => r.customerName)).toEqual(['Ada Obi', 'Ada Obi', null]);
    const lookups = authenticatedServerFetch.mock.calls.filter(([path]) =>
      String(path).startsWith('/api/user/admin/customers/'),
    );
    expect(lookups).toHaveLength(2);
  });

  it('caps the number of profile lookups', async () => {
    const many = Array.from({ length: MAX_CORRECTION_NAME_LOOKUPS + 5 }, (_, i) =>
      correction(`c${i}`, `u-${i}`),
    );
    authenticatedServerFetch.mockImplementation(async (path: string) =>
      path.startsWith('/api/user/admin/kyc-corrections')
        ? Response.json({ success: true, data: many })
        : Response.json({ success: true, data: { profile: { first_name: 'X' } } }),
    );

    await getPendingKycCorrections();
    const lookups = authenticatedServerFetch.mock.calls.filter(([path]) =>
      String(path).startsWith('/api/user/admin/customers/'),
    );
    expect(lookups).toHaveLength(MAX_CORRECTION_NAME_LOOKUPS);
  });
});

describe('getFrozenCustomerCount', () => {
  afterEach(() => {
    authenticatedServerFetch.mockReset();
  });

  it("uses the customer report's frozen count when it has one", async () => {
    authenticatedServerFetch.mockResolvedValueOnce(
      Response.json({ data: { total: 45, frozen: 3 } }),
    );

    await expect(getFrozenCustomerCount()).resolves.toBe(3);
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(1);
  });

  it('otherwise reads the total from one frozen-only list request', async () => {
    authenticatedServerFetch
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ data: { data: [{ id: 'u-1' }], meta: { total: 4, last_page: 4 } } }),
      );

    await expect(getFrozenCustomerCount()).resolves.toBe(4);
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(2);
    expect(authenticatedServerFetch).toHaveBeenLastCalledWith(
      '/api/user/user/all?page=1&per_page=1&user_type=USER&is_frozen=true',
    );
  });

  it('returns null when neither source can be read', async () => {
    authenticatedServerFetch
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('', { status: 400 }));

    await expect(getFrozenCustomerCount()).resolves.toBeNull();
  });
});
