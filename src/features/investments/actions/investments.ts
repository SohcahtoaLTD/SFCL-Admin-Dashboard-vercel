import { authenticatedServerFetch } from '@/lib/server/auth-session';
import {
  DEFAULT_INVESTMENTS_PER_PAGE,
  buildInvestmentQueryString,
  mapInvestmentSubscriptionDto,
  parseInvestmentsReportResponse,
  parseInvestmentsResponse,
} from '../mappers';
import type {
  Investment,
  InvestmentListParams,
  InvestmentProductSummary,
  InvestmentSubscriptionDto,
  PaginatedInvestments,
} from '../types/investment';
import { buildInvestmentProductSummaries } from '../utils';

const MOCK_SUBSCRIPTIONS: InvestmentSubscriptionDto[] = [
  {
    id: '8a1b2c3d-4e5f-6789-abcd-111111111111',
    user_id: '00000000-0000-4000-8000-000000000001',
    subscription_amount: 500000,
    accrued_interest: 3150.68,
    total_balance: 503150.68,
    subscription_status: 'RUNNING',
    type: 'INVESTMENT',
    subscription_type: 'ONE_TIME_SUBSCRIPTION',
    start_date: '2026-11-08T10:00:00.000Z',
    locked_until: '2027-11-08T10:00:00.000Z',
    end_date: '2027-11-08T10:00:00.000Z',
    agreed_interest_rate_pct: 23,
    bankone_account_number: '1400012345',
    customer: {
      id: '00000000-0000-4000-8000-000000000001',
      firstName: 'Tunde',
      lastName: 'Bakare',
      fullName: 'Tunde Bakare',
      email: 'tunde.bakare@example.com',
      phone: '08012345678',
    },
    investment_product: {
      id: 'prod-uuid-1',
      product_ref: 'PROD_FFP_001',
      product_name: 'Fixed Fund Placement (FFP)',
      currency_type: 'NGN',
      minimum_amount: 500000,
    },
    investment_tenor: {
      id: 'tenor-uuid-1',
      tenor_name: '365 Days (12 Months)',
      minimum_days: 365,
      maximum_days: 365,
      currency_type: 'NGN',
      interest_rate: '23.00',
      product_ref: 'PROD_FFP_001',
    },
    interest: {
      investment_subscription_id: '8a1b2c3d-4e5f-6789-abcd-111111111111',
      source: 'indicative',
      as_of: '2026-11-18',
      start_date: '2026-11-08',
      maturity_date: '2027-11-08',
      annual_rate_pct: 23,
      wht_rate_pct: 10,
      days_accrued: 10,
      tenor_days: 365,
      matured: false,
      principal: 500000,
      daily_interest: 315.07,
      gross_interest: 3150.68,
      withholding_tax: 315.07,
      net_interest: 2835.61,
      projected_gross_interest_at_maturity: 115000,
      projected_withholding_tax_at_maturity: 11500,
      projected_net_interest_at_maturity: 103500,
      projected_net_value_at_maturity: 603500,
      disclaimer:
        'Indicative only, worked out from the agreed rate as if all things stay equal. BankOne is the source of truth for interest and balances.',
    },
  },
  {
    id: '8a1b2c3d-4e5f-6789-abcd-222222222222',
    user_id: '00000000-0000-4000-8000-000000000002',
    subscription_amount: 744000,
    accrued_interest: 2140.27,
    total_balance: 746140.27,
    subscription_status: 'RUNNING',
    type: 'INVESTMENT',
    subscription_type: 'ONE_TIME_SUBSCRIPTION',
    start_date: '2026-10-22T10:00:00.000Z',
    locked_until: '2027-04-20T10:00:00.000Z',
    end_date: '2027-04-20T10:00:00.000Z',
    agreed_interest_rate_pct: 10.5,
    bankone_account_number: '1400012346',
    customer: {
      id: '00000000-0000-4000-8000-000000000002',
      firstName: 'Funmi',
      lastName: 'Adeyemi',
      fullName: 'Funmi Adeyemi',
      email: 'funmi.adeyemi@gmail.com',
      phone: '08023456789',
    },
    investment_product: {
      id: 'prod-uuid-2',
      product_ref: 'PROD_SW_001',
      product_name: 'Save Wise',
      currency_type: 'NGN',
      minimum_amount: 50000,
    },
    investment_tenor: {
      id: 'tenor-uuid-2',
      tenor_name: '180 Days (6 Months)',
      minimum_days: 180,
      maximum_days: 180,
      currency_type: 'NGN',
      interest_rate: '10.50',
      product_ref: 'PROD_SW_001',
    },
    interest: {
      investment_subscription_id: '8a1b2c3d-4e5f-6789-abcd-222222222222',
      source: 'indicative',
      as_of: '2026-11-18',
      start_date: '2026-10-22',
      maturity_date: '2027-04-20',
      annual_rate_pct: 10.5,
      wht_rate_pct: 10,
      days_accrued: 27,
      tenor_days: 180,
      matured: false,
      principal: 744000,
      daily_interest: 214.03,
      gross_interest: 5778.74,
      withholding_tax: 577.87,
      net_interest: 5200.87,
      projected_gross_interest_at_maturity: 38524.93,
      projected_withholding_tax_at_maturity: 3852.49,
      projected_net_interest_at_maturity: 34672.44,
      projected_net_value_at_maturity: 778672.44,
    },
  },
  {
    id: '8a1b2c3d-4e5f-6789-abcd-333333333333',
    user_id: '00000000-0000-4000-8000-000000000003',
    subscription_amount: 382000,
    accrued_interest: 42784,
    total_balance: 424784,
    subscription_status: 'ENDED',
    type: 'INVESTMENT',
    subscription_type: 'ONE_TIME_SUBSCRIPTION',
    start_date: '2025-10-19T10:00:00.000Z',
    locked_until: '2026-10-19T10:00:00.000Z',
    end_date: '2026-10-19T10:00:00.000Z',
    agreed_interest_rate_pct: 11.2,
    bankone_account_number: '1400012347',
    customer: {
      id: '00000000-0000-4000-8000-000000000003',
      firstName: 'Ibrahim',
      lastName: 'Musa',
      fullName: 'Ibrahim Musa',
      email: 'ibrahim.musa@gmail.com',
      phone: '08034567890',
    },
    investment_product: {
      id: 'prod-uuid-3',
      product_ref: 'PROD_KPS_001',
      product_name: 'Kiddies Piggy Save',
      currency_type: 'NGN',
      minimum_amount: 10000,
    },
    investment_tenor: {
      id: 'tenor-uuid-3',
      tenor_name: '365 Days (12 Months)',
      minimum_days: 365,
      maximum_days: 365,
      currency_type: 'NGN',
      interest_rate: '11.20',
      product_ref: 'PROD_KPS_001',
    },
    interest: {
      investment_subscription_id: '8a1b2c3d-4e5f-6789-abcd-333333333333',
      source: 'indicative',
      as_of: '2026-10-19',
      start_date: '2025-10-19',
      maturity_date: '2026-10-19',
      annual_rate_pct: 11.2,
      wht_rate_pct: 10,
      days_accrued: 365,
      tenor_days: 365,
      matured: true,
      principal: 382000,
      daily_interest: 117.22,
      gross_interest: 42784,
      withholding_tax: 4278.4,
      net_interest: 38505.6,
      projected_gross_interest_at_maturity: 42784,
      projected_withholding_tax_at_maturity: 4278.4,
      projected_net_interest_at_maturity: 38505.6,
      projected_net_value_at_maturity: 420505.6,
    },
  },
];

const MOCK_INVESTMENTS: Investment[] = MOCK_SUBSCRIPTIONS.map(mapInvestmentSubscriptionDto);

export function isLiveInvestmentsApi(): boolean {
  return true;
}

export async function getInvestments(params: InvestmentListParams = {}): Promise<PaginatedInvestments> {
  const page = params.page && params.page > 0 ? params.page : 1;
  const perPage =
    params.per_page && params.per_page > 0 ? params.per_page : DEFAULT_INVESTMENTS_PER_PAGE;

  if (isLiveInvestmentsApi()) {
    const query = buildInvestmentQueryString({ ...params, page, per_page: perPage });
    const response = await authenticatedServerFetch(`/api/save-invest/investment/subscriptions?${query}`);
    if (!response.ok) {
      throw new Error('Unable to load investments. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load investments. Please try again.');
    }

    return parseInvestmentsResponse(payload, page, perPage);
  }

  const total = MOCK_INVESTMENTS.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    data: MOCK_INVESTMENTS.slice(start, start + perPage),
    meta: {
      total,
      page,
      perPage,
      lastPage,
    },
  };
}

/**
 * Fetches every investment subscription (across all pages), so the UI can
 * filter/paginate client-side — there is no backend param to filter by
 * product, and only RUNNING/ENDED to filter by status.
 */
export async function getAllInvestments(): Promise<Investment[]> {
  if (!isLiveInvestmentsApi()) {
    return MOCK_INVESTMENTS;
  }

  const perPage = 100;
  const firstPage = await getInvestments({ page: 1, per_page: perPage });
  const allInvestments = [...firstPage.data];

  if (firstPage.meta.lastPage > 1) {
    const remainingPages = Array.from(
      { length: firstPage.meta.lastPage - 1 },
      (_, index) => getInvestments({ page: index + 2, per_page: perPage }),
    );
    const results = await Promise.all(remainingPages);
    for (const pageResult of results) {
      allInvestments.push(...pageResult.data);
    }
  }

  return allInvestments;
}

export async function getInvestmentsSummary(): Promise<InvestmentProductSummary[]> {
  if (!isLiveInvestmentsApi()) {
    return buildInvestmentProductSummaries(MOCK_INVESTMENTS);
  }

  const response = await authenticatedServerFetch('/api/user/admin/reports/investments');
  if (!response.ok) {
    throw new Error('Unable to load investments summary. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load investments summary. Please try again.');
  }

  return parseInvestmentsReportResponse(payload);
}
