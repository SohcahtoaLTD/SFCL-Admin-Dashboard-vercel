import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INVESTMENTS_PER_PAGE,
  buildInvestmentQueryString,
  formatInvestmentDate,
  mapInvestmentSubscriptionDto,
  parseInvestmentsReportResponse,
  parseInvestmentsResponse,
} from './mappers';
import { buildInvestmentProductSummaries, formatCompactNaira } from './utils';
import type { InvestmentSubscriptionDto } from './types/investment';

const SAMPLE_SUBSCRIPTION: InvestmentSubscriptionDto = {
  id: '8a1b2c3d-4e5f-6789-abcd-111111111111',
  user_id: '00000000-0000-4000-8000-000000000001',
  subscription_amount: 500000,
  accrued_interest: 3150.68,
  total_balance: 503150.68,
  subscription_status: 'RUNNING',
  type: 'INVESTMENT',
  hidden: false,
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
    email: 'tunde@example.com',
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
};

describe('investments mappers', () => {
  it('builds query string with defaults and SearchInvSubsDto filters', () => {
    expect(buildInvestmentQueryString()).toBe(`page=1&per_page=${DEFAULT_INVESTMENTS_PER_PAGE}`);

    expect(
      buildInvestmentQueryString({
        page: 2,
        per_page: 25,
        subscription_status: 'ENDED',
        subscription_amount: 500000,
        accrued_interest: 3150.68,
      }),
    ).toBe('page=2&per_page=25&subscription_status=ENDED&subscription_amount=500000&accrued_interest=3150.68');
  });

  it('formats ISO and YYYY-MM-DD dates in UTC', () => {
    expect(formatInvestmentDate('2026-11-08')).toBe('08 Nov 2026');
    expect(formatInvestmentDate('2027-11-08T10:00:00.000Z')).toBe('08 Nov 2027');
    expect(formatInvestmentDate('')).toBe('—');
  });

  it('maps subscription DTO with customer, product, and API interest fields', () => {
    const mapped = mapInvestmentSubscriptionDto(SAMPLE_SUBSCRIPTION);

    expect(mapped.customerName).toBe('Tunde Bakare');
    expect(mapped.customerEmail).toBe('tunde@example.com');
    expect(mapped.customerPhone).toBe('08012345678');
    expect(mapped.reference).toBe('1400012345');
    expect(mapped.product).toBe('Fixed Fund Placement (FFP)');
    expect(mapped.amount).toBe(500000);
    expect(mapped.accruedInterest).toBe(3150.68);
    expect(mapped.totalBalance).toBe(503150.68);
    expect(mapped.rate).toBe('23% p.a.');
    expect(mapped.tenorName).toBe('365 Days (12 Months)');
    expect(mapped.startDate).toBe('08 Nov 2026');
    expect(mapped.maturity).toBe('08 Nov 2027');
    expect(mapped.status).toBe('running');
    expect(mapped.apiStatus).toBe('RUNNING');
    expect(mapped.interest?.projectedNetValueAtMaturity).toBe(603500);
    expect(mapped.interest?.withholdingTax).toBe(315.07);
  });

  it('falls back to id when bankone_account_number is missing and combines first/last name', () => {
    const mapped = mapInvestmentSubscriptionDto({
      ...SAMPLE_SUBSCRIPTION,
      bankone_account_number: null,
      subscription_status: 'ENDED',
      customer: {
        id: 'cust-1',
        firstName: 'Ada',
        lastName: 'Obi',
        fullName: null,
        email: null,
      },
    });

    expect(mapped.reference).toBe(SAMPLE_SUBSCRIPTION.id);
    expect(mapped.customerName).toBe('Ada Obi');
    expect(mapped.customerEmail).toBe('—');
    expect(mapped.status).toBe('ended');
    expect(mapped.apiStatus).toBe('ENDED');
  });

  it('parses triple-nested StandardApiResponse payload with pagination meta', () => {
    const payload = {
      success: true,
      data: {
        data: {
          data: [SAMPLE_SUBSCRIPTION],
          meta: {
            total: 1,
            page: 1,
            perPage: 15,
            lastPage: 1,
          },
        },
      },
      meta: {
        timestamp: '2026-11-18T18:47:00.000Z',
        statusCode: 200,
      },
    };

    const parsed = parseInvestmentsResponse(payload);
    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0]?.id).toBe(SAMPLE_SUBSCRIPTION.id);
    expect(parsed.meta).toEqual({
      total: 1,
      page: 1,
      perPage: 15,
      lastPage: 1,
    });
  });

  it('throws on invalid response payloads', () => {
    expect(() => parseInvestmentsResponse(null)).toThrow('Unable to load investments');
    expect(() => parseInvestmentsResponse({ success: true, data: {} })).toThrow('Unable to load investments');
  });

  it('aggregates product summaries only for products present in investments', () => {
    const first = mapInvestmentSubscriptionDto(SAMPLE_SUBSCRIPTION);
    const second = mapInvestmentSubscriptionDto({
      ...SAMPLE_SUBSCRIPTION,
      id: 'sub-2',
      subscription_amount: 1_200_000,
    });
    const third = mapInvestmentSubscriptionDto({
      ...SAMPLE_SUBSCRIPTION,
      id: 'sub-3',
      subscription_amount: 250_000,
      investment_product: {
        id: 'prod-2',
        product_ref: 'PROD_SW_001',
        product_name: 'Save Wise',
        currency_type: 'NGN',
        minimum_amount: 50_000,
      },
    });

    const summaries = buildInvestmentProductSummaries([first, second, third]);
    expect(summaries).toEqual([
      {
        product: 'Fixed Fund Placement (FFP)',
        productRef: 'PROD_FFP_001',
        totalAmount: 1_700_000,
        count: 2,
      },
      {
        product: 'Save Wise',
        productRef: 'PROD_SW_001',
        totalAmount: 250_000,
        count: 1,
      },
    ]);

    expect(formatCompactNaira(1_700_000)).toBe('₦ 1.7M');
    expect(formatCompactNaira(250_000)).toBe('₦ 250.0K');
    expect(formatCompactNaira(1_500_000_000)).toBe('₦ 1.5B');
  });

  it('parses GET /api/user/admin/reports/investments response envelope', () => {
    const products = parseInvestmentsReportResponse({
      success: true,
      data: {
        totals: { runningSubscriptions: 86, principal: 160000000, portfolioValue: 172600000 },
        products: [
          {
            productId: 'prod-1',
            productName: 'Fixed Income Note',
            subscriptions: 120,
            running: 86,
            runningPrincipal: 160000000,
            runningBalance: 172600000,
            customers: 74,
          },
        ],
      },
    });

    expect(products).toEqual([
      {
        product: 'Fixed Income Note',
        productRef: 'prod-1',
        totalAmount: 172600000,
        count: 86,
      },
    ]);
  });
});
