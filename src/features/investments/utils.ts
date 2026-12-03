import { matchesDateRangeFilter } from '@/lib/filters';
import type {
  Investment,
  InvestmentFilters,
  InvestmentProductSummary,
} from './types/investment';

export type InvestmentStatusBucket = 'all' | 'active' | 'matured' | 'liquidated';

/**
 * Buckets a RUNNING investment further into active/matured using the real
 * `interest.matured` flag, since the backend itself only tracks RUNNING/ENDED.
 */
export function getInvestmentStatusBucket(investment: Investment): Exclude<InvestmentStatusBucket, 'all'> {
  if (investment.status === 'ended') return 'liquidated';
  return investment.interest?.matured ? 'matured' : 'active';
}

export function formatNaira(value: number): string {
  return `₦${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatInvestmentCurrency(value: number): string {
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCompactNaira(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `₦ ${(value / 1_000_000_000).toFixed(1)}B`;
  }
  if (abs >= 1_000_000) {
    return `₦ ${(value / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `₦ ${(value / 1_000).toFixed(1)}K`;
  }
  return `₦ ${value.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export const EMPTY_INVESTMENT_PRODUCT_SUMMARIES: InvestmentProductSummary[] = [
  { product: 'Fixed Fund Placement', productRef: 'PROD_FFP_001', totalAmount: 0, count: 0 },
  { product: 'Save Wise', productRef: 'PROD_SW_001', totalAmount: 0, count: 0 },
  { product: 'Save My Rent', productRef: 'PROD_SMR_001', totalAmount: 0, count: 0 },
  { product: 'Kiddies Piggy Save', productRef: 'PROD_KPS_001', totalAmount: 0, count: 0 },
];

export function buildInvestmentProductSummaries(investments: Investment[]): InvestmentProductSummary[] {
  const grouped = new Map<string, InvestmentProductSummary>();

  for (const investment of investments) {
    const name = investment.product.trim();
    if (!name || name === '—') continue;

    const existing = grouped.get(name);
    if (existing) {
      existing.totalAmount += investment.amount;
      existing.count += 1;
    } else {
      grouped.set(name, {
        product: name,
        ...(investment.productRef ? { productRef: investment.productRef } : {}),
        totalAmount: investment.amount,
        count: 1,
      });
    }
  }

  return Array.from(grouped.values());
}

export function parseOptionalFilterNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalized = trimmed.replaceAll(',', '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function filterInvestments(
  investments: Investment[],
  {
    statusBucket,
    product,
    search,
    filters,
  }: {
    statusBucket: InvestmentStatusBucket;
    product: string;
    search: string;
    filters: InvestmentFilters;
  },
): Investment[] {
  const query = search.trim().toLowerCase();
  const amountFilter = parseOptionalFilterNumber(filters.subscriptionAmount);
  const accruedFilter = parseOptionalFilterNumber(filters.accruedInterest);
  const activeProduct = product !== 'all' ? product : filters.product;
  const targetTenorDays = filters.tenor === 'all' ? undefined : Number(filters.tenor);

  return investments.filter((investment) => {
    const matchesStatus = statusBucket === 'all' || getInvestmentStatusBucket(investment) === statusBucket;
    const matchesProduct = activeProduct === 'all' || investment.product === activeProduct;
    const matchesTenor = targetTenorDays === undefined || investment.tenorDays === targetTenorDays;
    const matchesDateRange = matchesDateRangeFilter(investment.startDate, filters);
    const matchesAmount = amountFilter === undefined || investment.amount === amountFilter;
    const matchesAccrued = accruedFilter === undefined || investment.accruedInterest === accruedFilter;
    const matchesSearch =
      query.length === 0 ||
      investment.customerName.toLowerCase().includes(query) ||
      investment.customerEmail.toLowerCase().includes(query) ||
      investment.reference.toLowerCase().includes(query) ||
      investment.product.toLowerCase().includes(query);

    return (
      matchesStatus &&
      matchesProduct &&
      matchesTenor &&
      matchesDateRange &&
      matchesAmount &&
      matchesAccrued &&
      matchesSearch
    );
  });
}

export function paginateInvestments(investments: Investment[], page: number, pageSize = 15) {
  const pageCount = Math.max(1, Math.ceil(investments.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const visibleRows = investments.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startItem = investments.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, investments.length);

  return { page: safePage, pageCount, visibleRows, startItem, endItem };
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAY_MS = 86_400_000;

/** Parses a "D Mon YYYY" display date (e.g. `formatInvestmentDate` output) in UTC. */
function parseDisplayDate(value: string | undefined | null): number | null {
  if (!value) return null;
  const parts = value.trim().split(/\s+/);
  if (parts.length !== 3) return null;

  const [day, month, year] = parts;
  const monthIndex = MONTH_LABELS.indexOf(month as (typeof MONTH_LABELS)[number]);
  const dayNum = Number(day);
  const yearNum = Number(year);
  if (monthIndex < 0 || !Number.isFinite(dayNum) || !Number.isFinite(yearNum)) return null;

  const parsed = Date.UTC(yearNum, monthIndex, dayNum);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatDisplayDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(timestamp),
  );
}

function roundToKobo(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface RepaymentInstallment {
  date: string;
  amount: number;
  paid: boolean;
}

/** Synthesizes a monthly payout schedule from the investment's start/maturity dates. */
export function getRepaymentSchedule(investment: Investment): RepaymentInstallment[] {
  const payout = investment.interest?.projectedNetValueAtMaturity;
  if (payout === undefined) return [];

  const start = parseDisplayDate(investment.startDate);
  const maturity = parseDisplayDate(investment.maturity);
  if (start === null || maturity === null || maturity <= start) return [];

  const months = Math.max(1, Math.round((maturity - start) / (30 * DAY_MS)));
  const installmentAmount = roundToKobo(payout / months);
  const today = Date.now();

  return Array.from({ length: months }, (_, index) => {
    const dueDate = start + ((index + 1) * (maturity - start)) / months;
    return { date: formatDisplayDate(dueDate), amount: installmentAmount, paid: dueDate <= today };
  });
}
