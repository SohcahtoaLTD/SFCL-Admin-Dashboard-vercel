import type {
  ApiInvestmentSubscriptionStatus,
  Investment,
  InvestmentInterest,
  InvestmentInterestDto,
  InvestmentListParams,
  InvestmentPaginationMeta,
  InvestmentProductSummary,
  InvestmentStatus,
  InvestmentSubscriptionDto,
  PaginatedInvestments,
} from './types/investment';

export const DEFAULT_INVESTMENTS_PER_PAGE = 15;
const MAX_INVESTMENTS_PER_PAGE = 100;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function normalizeInvestmentStatus(status: string | undefined | null): InvestmentStatus {
  return status?.trim().toUpperCase() === 'ENDED' ? 'ended' : 'running';
}

export function normalizeApiInvestmentStatus(status: string | undefined | null): ApiInvestmentSubscriptionStatus {
  return status?.trim().toUpperCase() === 'ENDED' ? 'ENDED' : 'RUNNING';
}

/**
 * Formats an ISO date or `YYYY-MM-DD` string in UTC (e.g. `08 Nov 2026`)
 * so displayed dates do not shift across timezones.
 */
export function formatInvestmentDate(value: string | undefined | null): string {
  if (!value) return '—';
  const trimmed = value.trim();
  if (!trimmed) return '—';

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const monthIndex = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    if (monthIndex >= 0 && monthIndex < 12 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${MONTHS[monthIndex]} ${year}`;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;

  return `${String(parsed.getUTCDate()).padStart(2, '0')} ${MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function formatCustomerName(dto: InvestmentSubscriptionDto): string {
  const fullName = dto.customer?.fullName?.trim();
  if (fullName) return fullName;

  const combined = [dto.customer?.firstName?.trim(), dto.customer?.lastName?.trim()]
    .filter(Boolean)
    .join(' ');
  if (combined) return combined;

  return '—';
}

function mapInterestDto(dto: InvestmentInterestDto | null | undefined): InvestmentInterest | undefined {
  if (!dto) return undefined;

  return {
    source: dto.source,
    asOf: formatInvestmentDate(dto.as_of),
    startDate: formatInvestmentDate(dto.start_date),
    maturityDate: formatInvestmentDate(dto.maturity_date),
    annualRatePct: toFiniteNumber(dto.annual_rate_pct),
    whtRatePct: toFiniteNumber(dto.wht_rate_pct),
    daysAccrued: toFiniteNumber(dto.days_accrued),
    tenorDays: toFiniteNumber(dto.tenor_days),
    matured: Boolean(dto.matured),
    dailyInterest: toFiniteNumber(dto.daily_interest),
    grossInterest: toFiniteNumber(dto.gross_interest),
    withholdingTax: toFiniteNumber(dto.withholding_tax),
    netInterest: toFiniteNumber(dto.net_interest),
    projectedGrossInterestAtMaturity: toFiniteNumber(dto.projected_gross_interest_at_maturity),
    projectedWithholdingTaxAtMaturity: toFiniteNumber(dto.projected_withholding_tax_at_maturity),
    projectedNetInterestAtMaturity: toFiniteNumber(dto.projected_net_interest_at_maturity),
    projectedNetValueAtMaturity: toFiniteNumber(dto.projected_net_value_at_maturity),
    ...(dto.disclaimer ? { disclaimer: dto.disclaimer } : {}),
  };
}

export function mapInvestmentSubscriptionDto(dto: InvestmentSubscriptionDto): Investment {
  const apiStatus = normalizeApiInvestmentStatus(dto.subscription_status);
  const status = normalizeInvestmentStatus(dto.subscription_status);
  const annualRatePct = toFiniteNumber(
    dto.agreed_interest_rate_pct ?? dto.interest?.annual_rate_pct ?? dto.investment_tenor?.interest_rate,
  );
  const tenorDays = toFiniteNumber(dto.interest?.tenor_days ?? dto.investment_tenor?.minimum_days);
  const bankoneAccountNumber = dto.bankone_account_number?.trim() || undefined;
  const interest = mapInterestDto(dto.interest);

  return {
    id: dto.id,
    userId: dto.user_id,
    customerName: formatCustomerName(dto),
    customerEmail: dto.customer?.email?.trim() || '—',
    ...(dto.customer?.phone?.trim() ? { customerPhone: dto.customer.phone.trim() } : {}),
    reference: bankoneAccountNumber ?? dto.id,
    ...(bankoneAccountNumber ? { bankoneAccountNumber } : {}),
    product: dto.investment_product?.product_name?.trim() || '—',
    ...(dto.investment_product?.product_ref ? { productRef: dto.investment_product.product_ref } : {}),
    currency: dto.investment_product?.currency_type || 'NGN',
    amount: toFiniteNumber(dto.subscription_amount),
    accruedInterest: toFiniteNumber(dto.accrued_interest),
    totalBalance: toFiniteNumber(dto.total_balance),
    rate: `${annualRatePct}% p.a.`,
    annualRatePct,
    tenorName: dto.investment_tenor?.tenor_name?.trim() || (tenorDays > 0 ? `${tenorDays} days` : '—'),
    tenorDays,
    startDate: interest?.startDate ?? formatInvestmentDate(dto.start_date),
    maturity: interest?.maturityDate ?? formatInvestmentDate(dto.end_date),
    ...(dto.locked_until ? { lockedUntil: formatInvestmentDate(dto.locked_until) } : {}),
    ...(dto.subscription_type ? { subscriptionType: dto.subscription_type } : {}),
    status,
    apiStatus,
    ...(interest ? { interest } : {}),
  };
}

export function buildInvestmentQueryString(params: InvestmentListParams = {}): string {
  const searchParams = new URLSearchParams();
  const page = params.page && params.page > 0 ? Math.floor(params.page) : 1;
  const perPage =
    params.per_page && params.per_page > 0
      ? Math.min(MAX_INVESTMENTS_PER_PAGE, Math.floor(params.per_page))
      : DEFAULT_INVESTMENTS_PER_PAGE;

  searchParams.set('page', String(page));
  searchParams.set('per_page', String(perPage));

  if (params.subscription_status) {
    searchParams.set('subscription_status', params.subscription_status);
  }
  if (typeof params.subscription_amount === 'number' && Number.isFinite(params.subscription_amount)) {
    searchParams.set('subscription_amount', String(params.subscription_amount));
  }
  if (typeof params.accrued_interest === 'number' && Number.isFinite(params.accrued_interest)) {
    searchParams.set('accrued_interest', String(params.accrued_interest));
  }

  return searchParams.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseMeta(
  rawMeta: unknown,
  itemCount: number,
  fallbackPage: number,
  fallbackPerPage: number,
): InvestmentPaginationMeta {
  if (!isRecord(rawMeta)) {
    return {
      total: itemCount,
      page: fallbackPage,
      perPage: fallbackPerPage,
      lastPage: Math.max(1, Math.ceil(itemCount / fallbackPerPage)),
    };
  }

  const page = Math.max(1, toFiniteNumber(rawMeta.page, fallbackPage));
  const perPage = Math.max(1, toFiniteNumber(rawMeta.perPage ?? rawMeta.per_page, fallbackPerPage));
  const total = Math.max(0, toFiniteNumber(rawMeta.total, itemCount));
  const lastPage = Math.max(1, toFiniteNumber(rawMeta.lastPage ?? rawMeta.last_page, Math.ceil(total / perPage) || 1));

  return { total, page, perPage, lastPage };
}

/**
 * Parses the investments response.
 * Supports `StandardApiResponse` wrapping `{ data: subs, meta }` at `response.data.data.{data, meta}`
 * as well as direct `{ data, meta }` payloads.
 */
export function parseInvestmentsResponse(
  payload: unknown,
  fallbackPage = 1,
  fallbackPerPage = DEFAULT_INVESTMENTS_PER_PAGE,
): PaginatedInvestments {
  if (Array.isArray(payload)) {
    const data = (payload as InvestmentSubscriptionDto[]).map(mapInvestmentSubscriptionDto);
    return {
      data,
      meta: parseMeta(undefined, data.length, fallbackPage, fallbackPerPage),
    };
  }

  if (!isRecord(payload)) {
    throw new Error('Unable to load investments. Please try again.');
  }

  // Unwrap outer StandardApiResponse.data -> { data: subs, meta } or { data: { data: subs, meta } }
  let container: Record<string, unknown> = payload;
  for (let depth = 0; depth < 3; depth += 1) {
    if (Array.isArray(container.data)) {
      const data = (container.data as InvestmentSubscriptionDto[]).map(mapInvestmentSubscriptionDto);
      return {
        data,
        meta: parseMeta(container.meta, data.length, fallbackPage, fallbackPerPage),
      };
    }
    if (isRecord(container.data)) {
      container = container.data;
    } else {
      break;
    }
  }

  throw new Error('Unable to load investments. Please try again.');
}

function toCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

/** Parses `{ success, data }` from `GET /api/user/admin/reports/investments`. */
export function parseInvestmentsReportResponse(payload: unknown): InvestmentProductSummary[] {
  if (!isRecord(payload)) {
    throw new Error('Unable to load investments summary. Please try again.');
  }

  let data: Record<string, unknown> = payload;
  while (isRecord(data.data)) {
    data = data.data;
  }
  const rawProducts = Array.isArray(data.products) ? data.products : [];

  return rawProducts
    .filter(isRecord)
    .map((item) => {
      const product =
        typeof item.productName === 'string' && item.productName.trim()
          ? item.productName.trim()
          : '';
      if (!product) return null;

      return {
        product,
        ...(typeof item.productId === 'string' && item.productId.trim()
          ? { productRef: item.productId.trim() }
          : {}),
        totalAmount: toCount(item.runningBalance ?? item.runningPrincipal),
        count: toCount(item.running ?? item.subscriptions),
      };
    })
    .filter((item): item is InvestmentProductSummary => item !== null);
}
