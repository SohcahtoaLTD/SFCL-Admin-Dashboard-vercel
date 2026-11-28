import { cache } from 'react';
import { connection } from 'next/server';
import { getInvestments, isLiveInvestmentsApi } from '@/features/investments/server';
import {
  getDemoLoans,
  getLoans,
  getStatementRequests,
  isLiveLoansApi,
} from '@/features/loans/server';
import { getUsers } from '@/features/users/server';
import type { DashboardData } from '../types/dashboard';
import {
  buildTransactionVolumeByPeriod,
  summarizeDashboardInvestments,
  summarizeDashboardLoans,
  summarizeDashboardUsers,
} from '../utils';

const DASHBOARD_PAGE_SIZE = 100;

async function fetchAllLoans() {
  if (!isLiveLoansApi()) {
    return getDemoLoans();
  }

  const firstPage = await getLoans({ page: 1, per_page: DASHBOARD_PAGE_SIZE });
  const items = [...firstPage.data];

  if (firstPage.meta.lastPage > 1) {
    const perPage = firstPage.meta.perPage || DASHBOARD_PAGE_SIZE;
    const remaining = await Promise.all(
      Array.from({ length: firstPage.meta.lastPage - 1 }, (_, index) =>
        getLoans({ page: index + 2, per_page: perPage }),
      ),
    );
    for (const pageResult of remaining) {
      items.push(...pageResult.data);
    }
  }

  return items;
}

async function fetchAllInvestments() {
  const firstPage = await getInvestments({ page: 1, per_page: DASHBOARD_PAGE_SIZE });
  if (!isLiveInvestmentsApi() && firstPage.meta.lastPage <= 1) {
    return firstPage.data;
  }

  const items = [...firstPage.data];
  if (firstPage.meta.lastPage > 1) {
    const perPage = firstPage.meta.perPage || DASHBOARD_PAGE_SIZE;
    const remaining = await Promise.all(
      Array.from({ length: firstPage.meta.lastPage - 1 }, (_, index) =>
        getInvestments({ page: index + 2, per_page: perPage }),
      ),
    );
    for (const pageResult of remaining) {
      items.push(...pageResult.data);
    }
  }

  return items;
}

export const getDashboardData = cache(async (): Promise<DashboardData> => {
  await connection();
  const [usersResult, loansResult, investmentsResult, statementRequestsResult] =
    await Promise.allSettled([
      getUsers(),
      fetchAllLoans(),
      fetchAllInvestments(),
      getStatementRequests({ status: 'REQUESTED', page: 1, per_page: 1 }),
    ]);

  const userSummary =
    usersResult.status === 'fulfilled' ? summarizeDashboardUsers(usersResult.value) : null;

  const loans = loansResult.status === 'fulfilled' ? loansResult.value : null;
  const loanSummary = loans ? summarizeDashboardLoans(loans) : null;

  const investments = investmentsResult.status === 'fulfilled' ? investmentsResult.value : null;
  const investmentSummary = investments ? summarizeDashboardInvestments(investments) : null;

  const volumeByPeriod =
    investments || loans ? buildTransactionVolumeByPeriod(investments ?? [], loans ?? []) : null;

  return {
    stats: {
      totalUsers: userSummary?.totalUsers ?? null,
      activeCustomers: userSummary?.activeCustomers ?? null,
      activeLoans: loanSummary?.activeLoans ?? null,
      disbursedLoansAmount: loanSummary?.disbursedLoansAmount ?? null,
      activeLease: loanSummary?.activeLease ?? null,
      disbursedLeaseAmount: loanSummary?.disbursedLeaseAmount ?? null,
      investmentPortfolioTotal: investmentSummary?.portfolioTotal ?? null,
      activeSubscriptions: investmentSummary?.activeSubscriptions ?? null,
    },
    needsAttention: {
      loansInReview: loanSummary?.loansInReview ?? null,
      incompleteRegistrations: userSummary?.incompleteRegistrations ?? null,
      loanStatementRequests:
        statementRequestsResult.status === 'fulfilled'
          ? statementRequestsResult.value.meta.total
          : null,
    },
    volumeByPeriod,
  };
});
