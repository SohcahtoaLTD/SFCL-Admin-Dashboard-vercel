import { describe, expect, it } from 'vitest';
import { parseDashboardResponse } from './mappers';

describe('dashboard mappers', () => {
  it('parses GET /api/user/admin/dashboard response envelope', () => {
    const result = parseDashboardResponse({
      success: true,
      data: {
        stats: {
          totalUsers: 252,
          activeCustomers: 186,
          investmentPortfolioTotal: 172600000,
          activeSubscriptions: 86,
          activeLoans: 46,
          disbursedLoansAmount: 249200000,
          activeLease: 21,
          disbursedLeaseAmount: 195200000,
        },
        needsAttention: {
          loansInReview: 19,
          incompleteRegistrations: 28,
          loanStatementRequests: 28,
        },
        volumeByPeriod: {
          '7 days': [
            { day: 'Tue', from: '2026-11-24', to: '2026-11-24', investment: 5000, loans: 0, lease: 0 },
          ],
          '30 days': [
            { day: 'Wk 1', from: '2026-11-03', to: '2026-11-09', investment: 0, loans: 10000, lease: 0 },
          ],
          '12 months': [
            { day: 'Dec', from: '2025-12-01', to: '2025-12-31', investment: 0, loans: 0, lease: 25000 },
          ],
        },
        generatedAt: '2026-11-30T12:00:00.000Z',
      },
    });

    expect(result.stats).toEqual({
      totalUsers: 252,
      activeCustomers: 186,
      investmentPortfolioTotal: 172600000,
      activeSubscriptions: 86,
      activeLoans: 46,
      disbursedLoansAmount: 249200000,
      activeLease: 21,
      disbursedLeaseAmount: 195200000,
    });
    expect(result.needsAttention).toEqual({
      loansInReview: 19,
      incompleteRegistrations: 28,
      loanStatementRequests: 28,
    });
    expect(result.volumeByPeriod?.['7 days']).toEqual([
      { day: 'Tue', from: '2026-11-24', to: '2026-11-24', investment: 5000, loans: 0, lease: 0 },
    ]);
    expect(result.generatedAt).toBe('2026-11-30T12:00:00.000Z');
  });
});
