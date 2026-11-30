import { cache } from 'react';
import type {
  AdminUser,
  CustomerListParams,
  CustomerActivityUnavailable,
  CustomerOverviewSummary,
  CustomerProfile,
  PaginatedCustomers,
} from '../types/user';
import {
  DEFAULT_CUSTOMERS_PER_PAGE,
  buildCustomerOverviewSummary,
  buildCustomersQueryString,
  parseAdminUsersResponse,
  parseCustomersResponse,
} from '../mappers';
import { getInvestments } from '@/features/investments/server';
import {
  collectAllLoanPages,
  getDemoLoans,
  getLoans,
  isLeaseLoan,
  isLiveLoansApi,
} from '@/features/loans/server';
import { getTransactions } from '@/features/transactions/server';
import { authenticatedServerFetch } from '@/lib/server/auth-session';
import type { Investment } from '@/features/investments';
import type { Loan } from '@/features/loans';
import type { Transaction } from '@/features/transactions';

/**
 * Seed rows mirror the design inspection. Additional generated records are kept
 * so the overview cards match the Figma counts while the visible table remains a
 * realistic subset of customers.
 */
const DUMMY_USERS: AdminUser[] = [
  { id: 'usr_201', name: 'Chinedu Okafor', email: 'chinedu.okafor@gmail.com', phone: '+234 8015469976', role: 'customer', status: 'active', tier: 'Tier 2', walletBalance: 35379, joinedDate: '2026-10-22T09:00:00+01:00' },
  { id: 'usr_202', name: 'Funmi Adeyemi', email: 'funmi.adeyemi@gmail.com', phone: '+234 8044393586', role: 'customer', status: 'active', tier: 'Tier 2', walletBalance: 240312, joinedDate: '2026-10-22T09:00:00+01:00' },
  { id: 'usr_203', name: 'Ibrahim Musa', email: 'ibrahim.musa@gmail.com', phone: '+234 8086855209', role: 'customer', status: 'active', tier: 'Tier 2', walletBalance: 1422581, joinedDate: '2026-10-19T09:00:00+01:00' },
  { id: 'usr_204', name: 'Ngozi Eze', email: 'ngozi.eze@gmail.com', phone: '+234 8043290490', role: 'customer', status: 'active', tier: 'Tier 2', walletBalance: 1287022, joinedDate: '2026-10-17T09:00:00+01:00' },
  { id: 'usr_205', name: 'Tunde Bakare', email: 'tunde.bakare@gmail.com', phone: '+234 8057640751', role: 'customer', status: 'active', tier: 'Tier 1', walletBalance: 2957332, joinedDate: '2026-10-16T09:00:00+01:00' },
  { id: 'usr_206', name: 'Aisha Bello', email: 'aisha.bello@gmail.com', phone: '+234 8036267654', role: 'customer', status: 'active', tier: 'Tier 2', walletBalance: 1406195, joinedDate: '2026-10-15T09:00:00+01:00' },
];

function makeMockUsers(
  startId: number,
  count: number,
  role: AdminUser['role'],
  status: AdminUser['status'],
): AdminUser[] {
  return Array.from({ length: count }, (_, index) => {
    const sequence = startId + index;
    const label = role === 'admin' ? `Admin User ${index + 1}` : `Customer ${String(index + 1).padStart(3, '0')}`;

    return {
      id: `usr_${sequence}`,
      name: label,
      email: `${label.toLowerCase().replaceAll(' ', '.')}@example.com`,
      phone: `+234 809 ${String(sequence).padStart(3, '0')} ${String((sequence * 7919) % 10000).padStart(4, '0')}`,
      role,
      status,
      tier: role === 'customer' ? (sequence % 3 === 0 ? 'Tier 1' : 'Tier 2') : null,
      walletBalance: role === 'customer' ? ((sequence * 1697) % 450_000) + 1_000 : null,
      joinedDate: new Date(Date.UTC(2025, 0, 1) + sequence * 86_400_000).toISOString(),
    };
  });
}

const MOCK_CUSTOMERS: AdminUser[] = [
  ...DUMMY_USERS,
  ...makeMockUsers(213, 180, 'customer', 'active'),
  ...makeMockUsers(393, 26, 'customer', 'pending'),
  ...makeMockUsers(419, 24, 'customer', 'suspended'),
];

const MOCK_ADMINS: AdminUser[] = [
  ...makeMockUsers(443, 8, 'admin', 'active'),
  ...makeMockUsers(451, 2, 'admin', 'suspended'),
];

const MOCK_USERS: AdminUser[] = [...MOCK_CUSTOMERS, ...MOCK_ADMINS];

export function isLiveUsersApi(): boolean {
  return true;
}

export async function getCustomers(params: CustomerListParams = {}): Promise<PaginatedCustomers> {
  const page = params.page && params.page > 0 ? params.page : 1;
  const perPage =
    params.per_page && params.per_page > 0 ? params.per_page : DEFAULT_CUSTOMERS_PER_PAGE;

  if (isLiveUsersApi()) {
    const query = buildCustomersQueryString({ page, per_page: perPage });
    const response = await authenticatedServerFetch(`/api/user/user/all?${query}`);
    if (!response.ok) {
      throw new Error('Unable to load customers. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load customers. Please try again.');
    }

    return parseCustomersResponse(payload, page, perPage);
  }

  const total = MOCK_CUSTOMERS.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    data: MOCK_CUSTOMERS.slice(start, start + perPage),
    meta: {
      total,
      page,
      perPage,
      lastPage,
    },
  };
}

export async function getAdminUsers(): Promise<AdminUser[]> {
  if (isLiveUsersApi()) {
    const response = await authenticatedServerFetch('/api/user/admin');
    if (!response.ok) {
      throw new Error('Unable to load admin users. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load admin users. Please try again.');
    }

    return parseAdminUsersResponse(payload);
  }

  return MOCK_ADMINS;
}

/**
 * Computes overview card counts from `/api/user/admin` and `/api/user/user/all`.
 * Temporary aggregation until a dedicated customer summary endpoint is available.
 */
export async function getCustomerOverviewSummary(
  firstPageCustomers?: PaginatedCustomers,
  admins?: AdminUser[],
): Promise<CustomerOverviewSummary> {
  const resolvedAdmins = admins ?? (await getAdminUsers().catch(() => []));

  if (!isLiveUsersApi()) {
    return buildCustomerOverviewSummary(MOCK_CUSTOMERS, resolvedAdmins);
  }

  const perPage = 100;
  const seedPage =
    firstPageCustomers && firstPageCustomers.meta.lastPage === 1
      ? firstPageCustomers
      : await getCustomers({ page: 1, per_page: perPage });
  const allCustomers = [...seedPage.data];

  const maxSummaryPages = 5;
  const pagesToFetch = Math.min(seedPage.meta.lastPage, maxSummaryPages);
  if (pagesToFetch > 1) {
    const remaining = Array.from({ length: pagesToFetch - 1 }, (_, index) =>
      getCustomers({ page: index + 2, per_page: perPage }),
    );
    const results = await Promise.all(remaining);
    for (const pageResult of results) {
      allCustomers.push(...pageResult.data);
    }
  }

  return buildCustomerOverviewSummary(allCustomers, resolvedAdmins);
}

export async function getUsers(): Promise<AdminUser[]> {
  const [customersPage, admins] = await Promise.all([
    getCustomers({ page: 1, per_page: 100 }),
    getAdminUsers(),
  ]);
  return [...customersPage.data, ...admins];
}

export interface CustomerActivity {
  transactions: Transaction[];
  investments: Investment[];
  loans: Loan[];
  /** Sections whose request failed, so the page can say so instead of showing an empty list. */
  unavailable: CustomerActivityUnavailable;
}

function logActivityFailure(section: string, result: PromiseSettledResult<unknown>) {
  if (result.status === 'rejected') {
    console.error(`[customer-activity] ${section} request failed`, result.reason);
  }
}

/**
 * Cached per request: the customer page and `getCustomerProfile` both need this, and it pages
 * through every loan, so it must only run once per render.
 */
export const getCustomerActivity = cache(async function getCustomerActivity(
  email: string,
  userId?: string,
): Promise<CustomerActivity> {
  const normalizedEmail = email.trim().toLowerCase();
  const [transactionsResult, investmentsResult, loansResult] = await Promise.allSettled([
    getTransactions({ per_page: 100 }),
    getInvestments({ per_page: 100 }),
    isLiveLoansApi()
      ? collectAllLoanPages((page, perPage) => getLoans({ page, per_page: perPage }))
      : Promise.resolve(getDemoLoans()),
  ]);

  const transactions =
    transactionsResult.status === 'fulfilled'
      ? transactionsResult.value.data.filter(
          (item) => item.customerEmail.trim().toLowerCase() === normalizedEmail,
        )
      : [];

  const investments =
    investmentsResult.status === 'fulfilled'
      ? investmentsResult.value.data.filter(
          (item) =>
            item.customerEmail.trim().toLowerCase() === normalizedEmail ||
            Boolean(userId && item.userId === userId),
        )
      : [];

  const loans =
    loansResult.status === 'fulfilled'
      ? loansResult.value.filter(
          (item) => item.customerEmail.trim().toLowerCase() === normalizedEmail,
        )
      : [];

  logActivityFailure('transactions', transactionsResult);
  logActivityFailure('investments', investmentsResult);
  logActivityFailure('loans', loansResult);

  return {
    transactions,
    investments,
    loans,
    unavailable: {
      transactions: transactionsResult.status === 'rejected',
      investments: investmentsResult.status === 'rejected',
      loans: loansResult.status === 'rejected',
    },
  };
});

export async function getCustomerProfile(id: string): Promise<CustomerProfile | null> {
  const users = isLiveUsersApi()
    ? (await getCustomers({ page: 1, per_page: 100 })).data
    : MOCK_USERS;
  const user = users.find((candidate) => candidate.id === id);
  if (!user) return null;

  const { transactions, investments, loans } = await getCustomerActivity(user.email, user.id);
  const numericSuffix = user.id.replace(/\D/g, '').padStart(4, '0');
  const nonLeaseLoans = loans.filter((loan) => !isLeaseLoan(loan));
  const leaseLoans = loans.filter((loan) => isLeaseLoan(loan));
  const isActiveLoanStatus = (loan: (typeof loans)[number]) =>
    loan.status === 'active' || loan.status === 'disbursed';
  const runningInvestments = investments.filter((inv) => inv.status === 'running');

  return {
    user,
    customerRef: user.customerRef || `SFCL-${numericSuffix}`,
    accountNumber: `200${numericSuffix.slice(-7).padStart(7, '0')}`,
    bvnVerified: user.bvnVerified ?? user.status === 'active',
    lastLogin: user.lastLogin || user.joinedDate,
    accountBalance: user.walletBalance ?? 0,
    investmentPortfolio: {
      total: investments.reduce((sum, inv) => sum + inv.amount, 0),
      activeCount: runningInvestments.length,
      totalCount: investments.length,
    },
    loans: {
      total: nonLeaseLoans.reduce((sum, loan) => sum + loan.amount, 0),
      activeCount: nonLeaseLoans.filter(isActiveLoanStatus).length,
      totalCount: nonLeaseLoans.length,
    },
    lease: {
      total: leaseLoans.reduce((sum, loan) => sum + loan.amount, 0),
      activeCount: leaseLoans.filter(isActiveLoanStatus).length,
      totalCount: leaseLoans.length,
    },
    transactionsCount: transactions.length,
    transactionsVolume: transactions.reduce((sum, txn) => sum + txn.amount, 0),
  };
}
