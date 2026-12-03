import { authenticatedServerFetch } from '@/lib/server/auth-session';
import {
  DEFAULT_LOANS_PER_PAGE,
  buildLoanQueryString,
  buildLoanSummary,
  buildStatementRequestsQueryString,
  parseLoansReportResponse,
  parseLoansResponse,
  parseStatementRequestsResponse,
} from '../mappers';
import type {
  Loan,
  LoanListParams,
  LoanSummary,
  PaginatedLoans,
  PaginatedStatementRequests,
  StatementRequestsParams,
} from '../types/loan';

const MOCK_LOANS: Loan[] = [
  {
    id: 'loan_001',
    customerName: 'Tunde Bakare',
    customerEmail: 'tunde.bakare@gmail.com',
    reference: 'SHL00884211',
    category: 'BUSINESS',
    product: 'SMEs/Businesses',
    amount: 195000.0,
    tenor: '11% p.a.',
    status: 'declined',
    requested: '22 Oct 2026',
  },
  {
    id: 'loan_002',
    customerName: 'Emeka Nwosu',
    customerEmail: 'emeka.nwosu@gmail.com',
    reference: 'SHL00884212',
    category: 'PERSONAL',
    product: 'Personal',
    amount: 744000.0,
    tenor: '10.5% p.a.',
    status: 'approved',
    requested: '22 Oct 2026',
  },
  {
    id: 'loan_003',
    customerName: 'Ibrahim Musa',
    customerEmail: 'ibrahim.musa@gmail.com',
    reference: 'SHL00884213',
    category: 'PUBLIC_SECTOR',
    product: 'Public sector loans',
    amount: 382000.0,
    tenor: '11.2% p.a.',
    status: 'in-review',
    requested: '19 Oct 2026',
  },
  {
    id: 'loan_004',
    customerName: 'Kemi Alabi',
    customerEmail: 'kemi.alabi@gmail.com',
    reference: 'SHL00884214',
    category: 'BUSINESS',
    product: 'SMEs/Businesses',
    amount: 374000.0,
    tenor: '11.6% p.a.',
    status: 'active',
    requested: '17 Oct 2026',
  },
  {
    id: 'loan_005',
    customerName: 'Chinedu Okafor',
    customerEmail: 'chinedu.okafor@gmail.com',
    reference: 'SHL00884215',
    category: 'LEASE',
    product: 'Lease',
    amount: 1264000.0,
    tenor: '8% p.a.',
    status: 'in-review',
    requested: '18 Oct 2026',
  },
  {
    id: 'loan_006',
    customerName: 'Ngozi Eze',
    customerEmail: 'ngozi.eze@gmail.com',
    reference: 'SHL00884216',
    category: 'LEASE',
    product: 'Lease',
    amount: 808000.0,
    tenor: '9.7% p.a.',
    status: 'declined',
    requested: '15 Oct 2026',
  },
  {
    id: 'loan_007',
    customerName: 'Bisola Oguniye',
    customerEmail: 'bisola.oguniye@gmail.com',
    reference: 'SHL00884217',
    category: 'BUSINESS',
    product: 'SMEs/Businesses',
    amount: 1363000.0,
    tenor: '8.5% p.a.',
    status: 'approved',
    requested: '14 Oct 2026',
  },
  {
    id: 'loan_008',
    customerName: 'Funmi Adeyemi',
    customerEmail: 'funmi.adeyemi@gmail.com',
    reference: 'SHL00884218',
    category: 'PERSONAL',
    product: 'Personal',
    amount: 1031000.0,
    tenor: '8.3% p.a.',
    status: 'approved',
    requested: '12 Oct 2026',
  },
  {
    id: 'loan_009',
    customerName: 'Aisha Bello',
    customerEmail: 'aisha.bello@gmail.com',
    reference: 'SHL00884219',
    category: 'PUBLIC_SECTOR',
    product: 'Public sector loans',
    amount: 194000.0,
    tenor: '10.2% p.a.',
    status: 'active',
    requested: '11 Oct 2026',
  },
  {
    id: 'loan_010',
    customerName: 'Yusuf Danjuma',
    customerEmail: 'yusuf.danjuma@gmail.com',
    reference: 'SHL00884220',
    category: 'PERSONAL',
    product: 'Personal',
    amount: 764000.0,
    tenor: '9.9% p.a.',
    status: 'repay',
    requested: '9 Oct 2026',
  },
];

export function isLiveLoansApi(): boolean {
  return true;
}

export function getDemoLoans(): Loan[] {
  return MOCK_LOANS;
}

export function getDemoLoansSummary(): LoanSummary {
  return buildLoanSummary(MOCK_LOANS);
}

export async function getLoansSummary(): Promise<LoanSummary> {
  if (!isLiveLoansApi()) {
    return buildLoanSummary(MOCK_LOANS);
  }

  const response = await authenticatedServerFetch('/api/user/admin/reports/loans');
  if (!response.ok) {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  return parseLoansReportResponse(payload);
}

export async function getLoans(params: LoanListParams = {}): Promise<PaginatedLoans> {
  const page = params.page && params.page > 0 ? params.page : 1;
  const perPage = params.per_page && params.per_page > 0 ? params.per_page : DEFAULT_LOANS_PER_PAGE;

  if (isLiveLoansApi()) {
    const query = buildLoanQueryString({ ...params, page, per_page: perPage });
    const response = await authenticatedServerFetch(`/api/loans?${query}`);
    if (!response.ok) {
      throw new Error('Unable to load loans. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load loans. Please try again.');
    }

    return parseLoansResponse(payload, page, perPage);
  }

  const total = MOCK_LOANS.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    data: MOCK_LOANS.slice(start, start + perPage),
    meta: {
      total,
      page,
      perPage,
      lastPage,
    },
  };
}

/** Fetches the admin statement requests queue (`GET /api/loans/admin/statement-requests`). */
export async function getStatementRequests(
  params: StatementRequestsParams = {},
): Promise<PaginatedStatementRequests> {
  const page = params.page && params.page > 0 ? params.page : 1;
  const perPage = params.per_page && params.per_page > 0 ? params.per_page : 25;

  if (isLiveLoansApi()) {
    const query = buildStatementRequestsQueryString({ ...params, page, per_page: perPage });
    const response = await authenticatedServerFetch(`/api/loans/admin/statement-requests?${query}`);
    if (!response.ok) {
      throw new Error('Unable to load statement requests. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load statement requests. Please try again.');
    }

    return parseStatementRequestsResponse(payload, page, perPage);
  }

  return {
    data: [],
    meta: {
      total: 0,
      page,
      perPage,
      lastPage: 1,
    },
  };
}
