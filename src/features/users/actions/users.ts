import { cache } from 'react';
import type {
  AdminUser,
  CustomerListParams,
  CustomerActivityUnavailable,
  CustomerOverviewSummary,
  CustomerProfile,
  CustomerStatusHistoryItem,
  CustomerTabPage,
  KycCorrectionRecord,
  PaginatedCustomers,
} from '../types/user';
import {
  DEFAULT_CUSTOMERS_PER_PAGE,
  buildCustomerOverviewSummary,
  buildCustomersQueryString,
  parseAdminUsersResponse,
  parseCustomerDetailResponse,
  parseCustomerInvestmentsTabResponse,
  parseCustomerLoansTabResponse,
  parseCustomerOverviewReportResponse,
  parseCustomerStatusHistoryResponse,
  parseCustomerTransactionsTabResponse,
  parseCustomersResponse,
  parseCustomersTotal,
  parseKycCorrectionsListResponse,
} from '../mappers';
import type { Investment } from '@/features/investments';
import type { Loan } from '@/features/loans';
import type { Transaction } from '@/features/transactions';
import { getInvestments } from '@/features/investments/server';
import {
  collectAllLoanPages,
  getDemoLoans,
  getLoans,
  isLiveLoansApi,
} from '@/features/loans/server';
import { getTransactions } from '@/features/transactions/server';
import { authenticatedServerFetch } from '@/lib/server/auth-session';

/**
 * Seed rows mirror the design inspection. Additional generated records are kept
 * so the overview cards match the Figma counts while the visible table remains a
 * realistic subset of customers.
 */
const DUMMY_USERS: AdminUser[] = [
  {
    id: 'usr_201',
    name: 'Chinedu Okafor',
    email: 'chinedu.okafor@gmail.com',
    phone: '+234 8015469976',
    role: 'customer',
    status: 'active',
    tier: 'Tier 2',
    walletBalance: 35379,
    joinedDate: '2026-10-22T09:00:00+01:00',
  },
  {
    id: 'usr_202',
    name: 'Funmi Adeyemi',
    email: 'funmi.adeyemi@gmail.com',
    phone: '+234 8044393586',
    role: 'customer',
    status: 'active',
    tier: 'Tier 2',
    walletBalance: 240312,
    joinedDate: '2026-10-22T09:00:00+01:00',
  },
  {
    id: 'usr_203',
    name: 'Ibrahim Musa',
    email: 'ibrahim.musa@gmail.com',
    phone: '+234 8086855209',
    role: 'customer',
    status: 'active',
    tier: 'Tier 2',
    walletBalance: 1422581,
    joinedDate: '2026-10-19T09:00:00+01:00',
  },
  {
    id: 'usr_204',
    name: 'Ngozi Eze',
    email: 'ngozi.eze@gmail.com',
    phone: '+234 8043290490',
    role: 'customer',
    status: 'active',
    tier: 'Tier 2',
    walletBalance: 1287022,
    joinedDate: '2026-10-17T09:00:00+01:00',
  },
  {
    id: 'usr_205',
    name: 'Tunde Bakare',
    email: 'tunde.bakare@gmail.com',
    phone: '+234 8057640751',
    role: 'customer',
    status: 'active',
    tier: 'Tier 1',
    walletBalance: 2957332,
    joinedDate: '2026-10-16T09:00:00+01:00',
  },
  {
    id: 'usr_206',
    name: 'Aisha Bello',
    email: 'aisha.bello@gmail.com',
    phone: '+234 8036267654',
    role: 'customer',
    status: 'active',
    tier: 'Tier 2',
    walletBalance: 1406195,
    joinedDate: '2026-10-15T09:00:00+01:00',
  },
];

function makeMockUsers(
  startId: number,
  count: number,
  role: AdminUser['role'],
  status: AdminUser['status'],
): AdminUser[] {
  return Array.from({ length: count }, (_, index) => {
    const sequence = startId + index;
    const label =
      role === 'admin'
        ? `Admin User ${index + 1}`
        : `Customer ${String(index + 1).padStart(3, '0')}`;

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
    const query = buildCustomersQueryString({ page, per_page: perPage, user_type: 'USER' });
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
 * Fetches overview card counts from `GET /api/user/admin/reports/customers`.
 */
export async function getCustomerOverviewSummary(
  _firstPageCustomers?: PaginatedCustomers,
  admins?: AdminUser[],
): Promise<CustomerOverviewSummary> {
  if (!isLiveUsersApi()) {
    const resolvedAdmins = admins ?? (await getAdminUsers().catch(() => []));
    return buildCustomerOverviewSummary(MOCK_CUSTOMERS, resolvedAdmins);
  }

  const response = await authenticatedServerFetch('/api/user/admin/reports/customers');
  if (!response.ok) {
    throw new Error('Unable to load customer overview. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load customer overview. Please try again.');
  }

  return parseCustomerOverviewReportResponse(payload);
}

/**
 * Counts frozen customers. Uses the customer report's count when it has one, otherwise asks
 * the customer list for frozen customers only and reads its total. Returns null when neither
 * source can be read.
 */
export async function getFrozenCustomerCount(): Promise<number | null> {
  const overview = await getCustomerOverviewSummary().catch(() => null);
  if (typeof overview?.frozenAccounts === 'number') return overview.frozenAccounts;

  if (!isLiveUsersApi()) {
    return MOCK_CUSTOMERS.filter((customer) => customer.isFrozen).length;
  }

  try {
    const query = buildCustomersQueryString({
      page: 1,
      per_page: 1,
      user_type: 'USER',
      is_frozen: true,
    });
    const response = await authenticatedServerFetch(`/api/user/user/all?${query}`);
    if (!response.ok) return null;
    return parseCustomersTotal(await response.json());
  } catch {
    return null;
  }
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
  if (!isLiveUsersApi()) {
    const user = MOCK_USERS.find((candidate) => candidate.id === id);
    if (!user) return null;
    const numericSuffix = user.id.replace(/\D/g, '').padStart(4, '0');
    return {
      user,
      customerRef: user.customerRef || `SFCL-${numericSuffix}`,
      accountNumber: `200${numericSuffix.slice(-7).padStart(7, '0')}`,
      bvnVerified: user.bvnVerified ?? user.status === 'active',
      lastLogin: user.lastLogin || user.joinedDate,
      accountBalance: user.walletBalance ?? 0,
      investmentPortfolio: { total: 0, activeCount: 0, totalCount: 0 },
      loans: { total: 0, activeCount: 0, totalCount: 0 },
      lease: { total: 0, activeCount: 0, totalCount: 0 },
      transactionsCount: 0,
      transactionsVolume: 0,
    };
  }

  let response: Response;
  try {
    response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}`,
    );
  } catch {
    throw new Error('Unable to load customer profile. Please try again.');
  }
  if (response.status === 404) {
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new Error('Unable to load customer profile. Please try again.');
    }
    try {
      const maxFallbackPages = 5;
      let fallbackUser: AdminUser | undefined;
      for (let page = 1; page <= maxFallbackPages; page += 1) {
        const list = await getCustomers({ page, per_page: 100 });
        fallbackUser = list.data.find((candidate) => candidate.id === id);
        if (fallbackUser || page >= list.meta.lastPage) break;
      }
      if (fallbackUser) {
        return {
          user: fallbackUser,
          customerRef: fallbackUser.customerRef || '—',
          accountNumber: '—',
          address: fallbackUser.address ?? null,
          bvnVerified: fallbackUser.bvnVerified ?? false,
          lastLogin: fallbackUser.lastLogin || fallbackUser.joinedDate,
          accountBalance: fallbackUser.walletBalance ?? 0,
          investmentPortfolio: { total: 0, activeCount: 0, totalCount: 0 },
          loans: { total: 0, activeCount: 0, totalCount: 0 },
          lease: { total: 0, activeCount: 0, totalCount: 0 },
          transactionsCount: 0,
          transactionsVolume: 0,
        };
      }
    } catch {
      // Fall through to 404 if fallback list lookup also fails.
    }
    return null;
  }
  if (!response.ok) {
    throw new Error('Unable to load customer profile. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load customer profile. Please try again.');
  }

  return parseCustomerDetailResponse(payload);
}

export async function getCustomerTransactionsTab(
  id: string,
  customer: { name: string; email: string },
  params: CustomerListParams = {},
): Promise<CustomerTabPage<Transaction>> {
  const perPage = params.per_page ?? 20;
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: perPage });
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}/transactions?${query}`,
    );
    if (!response.ok) {
      return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
    }
    const payload: unknown = await response.json();
    return parseCustomerTransactionsTabResponse(payload, customer);
  } catch {
    return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
  }
}

export async function getCustomerInvestmentsTab(
  id: string,
  customer: { id: string; name: string; email: string },
  params: CustomerListParams = {},
): Promise<CustomerTabPage<Investment>> {
  const perPage = params.per_page ?? 20;
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: perPage });
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}/investments?${query}`,
    );
    if (!response.ok) {
      return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
    }
    const payload: unknown = await response.json();
    return parseCustomerInvestmentsTabResponse(payload, customer);
  } catch {
    return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
  }
}

export async function getCustomerLoansTab(
  id: string,
  kind: 'loan' | 'lease',
  customer: { name: string; email: string },
  params: CustomerListParams = {},
): Promise<CustomerTabPage<Loan>> {
  const perPage = params.per_page ?? 20;
  const query = buildCustomersQueryString({ page: params.page ?? 1, per_page: perPage });
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}/loans?kind=${kind}&${query}`,
    );
    if (!response.ok) {
      return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
    }
    const payload: unknown = await response.json();
    return parseCustomerLoansTabResponse(payload, customer);
  } catch {
    return { items: [], page: 1, perPage, total: 0, totalPages: 1 };
  }
}

export async function getCustomerStatusHistory(id: string): Promise<CustomerStatusHistoryItem[]> {
  if (!isLiveUsersApi()) return [];
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}/status-history`,
    );
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    return parseCustomerStatusHistoryResponse(payload);
  } catch {
    return [];
  }
}

/** Most customer profiles looked up to name the pending-corrections queue on one page load. */
export const MAX_CORRECTION_NAME_LOOKUPS = 20;
const CORRECTION_NAME_LOOKUP_CONCURRENCY = 4;

async function getCustomerDisplayName(id: string): Promise<string | null> {
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(id)}`,
    );
    if (!response.ok) return null;
    const name = parseCustomerDetailResponse(await response.json()).user.name;
    return name && name !== 'N/A' ? name : null;
  } catch {
    return null;
  }
}

/**
 * The corrections list carries only the customer's id, so look up the names here
 * (capped, a few at a time) for the approver. Rows left unnamed show a short id.
 */
async function attachCustomerNames(
  records: KycCorrectionRecord[],
): Promise<KycCorrectionRecord[]> {
  const ids = Array.from(
    new Set(records.filter((r) => !r.customerName && r.userId).map((r) => r.userId)),
  ).slice(0, MAX_CORRECTION_NAME_LOOKUPS);
  if (ids.length === 0) return records;

  const names = new Map<string, string>();
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      const name = await getCustomerDisplayName(id);
      if (name) names.set(id, name);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(CORRECTION_NAME_LOOKUP_CONCURRENCY, ids.length) }, worker),
  );
  return records.map((r) =>
    r.customerName || !names.has(r.userId) ? r : { ...r, customerName: names.get(r.userId) },
  );
}

export async function getPendingKycCorrections(): Promise<KycCorrectionRecord[]> {
  if (!isLiveUsersApi()) return [];
  try {
    const response = await authenticatedServerFetch(
      '/api/user/admin/kyc-corrections?status=PENDING',
    );
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    return await attachCustomerNames(parseKycCorrectionsListResponse(payload));
  } catch {
    return [];
  }
}

export async function getCustomerKycCorrections(id: string): Promise<KycCorrectionRecord[]> {
  if (!isLiveUsersApi()) return [];
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/kyc-corrections?user_id=${encodeURIComponent(id)}`,
    );
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    return parseKycCorrectionsListResponse(payload);
  } catch {
    return [];
  }
}
