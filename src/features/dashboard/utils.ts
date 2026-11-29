import type { Investment } from '@/features/investments';
import { isLeaseLoan, type Loan } from '@/features/loans';
import type { AdminUser } from '@/features/users';
import type { TransactionVolumeByPeriod, TransactionVolumePoint } from './types/dashboard';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const COMPACT_NAIRA_UNITS = [
  { threshold: 1_000_000_000, suffix: 'B' },
  { threshold: 1_000_000, suffix: 'M' },
  { threshold: 1_000, suffix: 'K' },
] as const;

export function formatDashboardCompactNaira(value: number): string {
  const abs = Math.abs(value);
  for (const { threshold, suffix } of COMPACT_NAIRA_UNITS) {
    if (abs >= threshold) {
      const scaled = (value / threshold).toFixed(1).replace(/\.0$/, '');
      return `₦ ${scaled}${suffix}`;
    }
  }
  return `₦ ${value.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;
}

export function formatChartAxisTick(value: number): string {
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    const scaled = value / 1_000_000_000;
    return `${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}B`;
  }
  if (abs >= 1_000_000) {
    const scaled = value / 1_000_000;
    return `${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const scaled = value / 1_000;
    return `${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}k`;
  }
  return String(Math.round(value));
}

export function summarizeDashboardUsers(users: AdminUser[]) {
  let activeCustomers = 0;
  let incompleteRegistrations = 0;

  for (const user of users) {
    if (user.role !== 'customer') continue;
    if (user.status === 'active') activeCustomers += 1;
    if (user.status === 'pending') incompleteRegistrations += 1;
  }

  return {
    totalUsers: users.length,
    activeCustomers,
    incompleteRegistrations,
  };
}

const IN_REVIEW_LOAN_STATUSES = new Set<Loan['status']>([
  'in-review',
  'initialized',
  'pending',
  'under-review',
]);

export function summarizeDashboardLoans(loans: Loan[]) {
  let activeLoans = 0;
  let disbursedLoansAmount = 0;
  let activeLease = 0;
  let disbursedLeaseAmount = 0;
  let loansInReview = 0;

  for (const loan of loans) {
    if (loan.status === 'disbursed' || loan.status === 'active') {
      if (isLeaseLoan(loan)) {
        activeLease += 1;
        disbursedLeaseAmount += loan.amount;
      } else {
        activeLoans += 1;
        disbursedLoansAmount += loan.amount;
      }
    }
    if (IN_REVIEW_LOAN_STATUSES.has(loan.status)) {
      loansInReview += 1;
    }
  }

  return {
    activeLoans,
    disbursedLoansAmount,
    activeLease,
    disbursedLeaseAmount,
    loansInReview,
  };
}

export function summarizeDashboardInvestments(investments: Investment[]) {
  let portfolioTotal = 0;
  let activeSubscriptions = 0;

  for (const investment of investments) {
    if (investment.status === 'running') {
      activeSubscriptions += 1;
      portfolioTotal += investment.amount;
    }
  }

  return {
    portfolioTotal,
    activeSubscriptions,
  };
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function toDayKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function toMonthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Parses a "D Mon YYYY" display date (e.g. `formatInvestmentDate`/`formatLoanDate` output) in UTC. */
function parseDisplayDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const parts = value.trim().split(/\s+/);
  if (parts.length !== 3) return null;

  const [day, month, year] = parts;
  const monthIndex = MONTH_LABELS.indexOf(month as (typeof MONTH_LABELS)[number]);
  const dayNum = Number(day);
  const yearNum = Number(year);
  if (monthIndex < 0 || !Number.isFinite(dayNum) || !Number.isFinite(yearNum)) return null;

  const parsed = new Date(Date.UTC(yearNum, monthIndex, dayNum));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Aggregates investment subscription and loan amounts into 7-day, 30-day,
 * and 12-month series anchored at `referenceDate`, for the Product volume chart.
 */
export function buildTransactionVolumeByPeriod(
  investments: Investment[],
  loans: Loan[],
  referenceDate: Date = new Date(),
): TransactionVolumeByPeriod {
  const anchorDay = startOfUtcDay(referenceDate);

  // 7 days: 7 daily buckets ending on anchorDay
  const sevenDayBuckets: TransactionVolumePoint[] = [];
  const sevenDayIndex = new Map<string, TransactionVolumePoint>();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(anchorDay);
    dayDate.setUTCDate(dayDate.getUTCDate() - offset);
    const point: TransactionVolumePoint = {
      day: WEEKDAY_LABELS[dayDate.getUTCDay()],
      investment: 0,
      loans: 0,
      lease: 0,
    };
    sevenDayBuckets.push(point);
    sevenDayIndex.set(toDayKey(dayDate), point);
  }

  // 30 days: 4 weekly buckets ending on anchorDay (Wk 4 = most recent 7 days, Wk 1 = oldest)
  const thirtyDayBuckets: TransactionVolumePoint[] = [
    { day: 'Wk 1', investment: 0, loans: 0, lease: 0 },
    { day: 'Wk 2', investment: 0, loans: 0, lease: 0 },
    { day: 'Wk 3', investment: 0, loans: 0, lease: 0 },
    { day: 'Wk 4', investment: 0, loans: 0, lease: 0 },
  ];

  // 12 months: 12 monthly buckets ending on anchorDay's month
  const twelveMonthBuckets: TransactionVolumePoint[] = [];
  const twelveMonthIndex = new Map<string, TransactionVolumePoint>();
  for (let offset = 11; offset >= 0; offset -= 1) {
    const monthDate = new Date(Date.UTC(anchorDay.getUTCFullYear(), anchorDay.getUTCMonth() - offset, 1));
    const point: TransactionVolumePoint = {
      day: MONTH_LABELS[monthDate.getUTCMonth()],
      investment: 0,
      loans: 0,
      lease: 0,
    };
    twelveMonthBuckets.push(point);
    twelveMonthIndex.set(toMonthKey(monthDate), point);
  }

  const MS_PER_DAY = 86_400_000;

  function addToBuckets(
    dateValue: string | undefined | null,
    amount: number,
    field: 'investment' | 'loans' | 'lease',
  ) {
    const parsed = parseDisplayDate(dateValue);
    if (!parsed) return;

    const safeAmount = Number.isFinite(amount) ? amount : 0;
    const itemDay = startOfUtcDay(parsed);
    const dayDiff = Math.floor((anchorDay.getTime() - itemDay.getTime()) / MS_PER_DAY);

    const dayPoint = sevenDayIndex.get(toDayKey(itemDay));
    if (dayPoint) dayPoint[field] += safeAmount;

    if (dayDiff >= 0 && dayDiff < 30) {
      // 0..6 -> Wk 4 (index 3), 7..13 -> Wk 3 (index 2), 14..20 -> Wk 2 (index 1), 21..29 -> Wk 1 (index 0)
      const weekIndex = Math.max(0, 3 - Math.floor(dayDiff / 7));
      thirtyDayBuckets[weekIndex][field] += safeAmount;
    }

    const monthPoint = twelveMonthIndex.get(toMonthKey(parsed));
    if (monthPoint) monthPoint[field] += safeAmount;
  }

  for (const investment of investments) {
    addToBuckets(investment.startDate, investment.amount, 'investment');
  }

  for (const loan of loans) {
    addToBuckets(loan.requested, loan.amount, isLeaseLoan(loan) ? 'lease' : 'loans');
  }

  return {
    '7 days': sevenDayBuckets,
    '30 days': thirtyDayBuckets,
    '12 months': twelveMonthBuckets,
  };
}
