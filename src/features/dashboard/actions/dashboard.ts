import { cache } from 'react';
import { connection } from 'next/server';
import { authenticatedServerFetch } from '@/lib/server/auth-session';
import { parseDashboardResponse } from '../mappers';
import type { DashboardData } from '../types/dashboard';

const EMPTY_DASHBOARD_DATA: DashboardData = {
  stats: {
    totalUsers: null,
    activeCustomers: null,
    activeLoans: null,
    disbursedLoansAmount: null,
    activeLease: null,
    disbursedLeaseAmount: null,
    investmentPortfolioTotal: null,
    activeSubscriptions: null,
  },
  needsAttention: {
    loansInReview: null,
    incompleteRegistrations: null,
    loanStatementRequests: null,
  },
  volumeByPeriod: null,
};

/** Fetches pre-aggregated Home dashboard KPIs, needs-attention counts, and product volume chart data. */
export const getDashboardData = cache(async (): Promise<DashboardData> => {
  await connection();

  try {
    const response = await authenticatedServerFetch('/api/user/admin/dashboard');
    if (!response.ok) {
      return EMPTY_DASHBOARD_DATA;
    }

    const payload: unknown = await response.json();
    return parseDashboardResponse(payload);
  } catch {
    return EMPTY_DASHBOARD_DATA;
  }
});
