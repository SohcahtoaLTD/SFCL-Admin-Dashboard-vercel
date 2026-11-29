import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getTransactions = vi.fn();
const getInvestments = vi.fn();
const getLoans = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/auth-session', () => ({ authenticatedServerFetch: vi.fn() }));
vi.mock('@/features/transactions/server', () => ({ getTransactions }));
vi.mock('@/features/investments/server', () => ({ getInvestments }));
vi.mock('@/features/loans/server', () => {
  const isLeaseLoan = (loan: { category?: string; product: string }) =>
    loan.category ? loan.category === 'LEASE' : loan.product === 'Lease';
  return {
    collectAllLoanPages: async (fetchPage: (page: number, perPage: number) => Promise<{ data: unknown[] }>) =>
      (await fetchPage(1, 100)).data,
    getDemoLoans: () => [],
    getLoans,
    isLeaseLoan,
    isLiveLoansApi: () => true,
  };
});

const { getCustomerActivity } = await import('./users');

const EMAIL = 'ada@example.com';

describe('getCustomerActivity', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getTransactions.mockResolvedValue({ data: [{ id: 't1', customerEmail: EMAIL }] });
    getInvestments.mockResolvedValue({ data: [{ id: 'i1', customerEmail: 'other@example.com', userId: 'u-1' }] });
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
