import type {
  ChartPeriod,
  DashboardData,
  TransactionVolumeByPeriod,
  TransactionVolumePoint,
} from './types/dashboard';

const CHART_PERIODS: readonly ChartPeriod[] = ['7 days', '30 days', '12 months'];

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toCount(value: unknown): number {
  const num = toFiniteNumber(value);
  return num !== null && num >= 0 ? num : 0;
}

function parseVolumePoint(item: unknown): TransactionVolumePoint | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const day = typeof record.day === 'string' ? record.day : '';
  if (!day) return null;

  return {
    day,
    ...(typeof record.from === 'string' && record.from ? { from: record.from } : {}),
    ...(typeof record.to === 'string' && record.to ? { to: record.to } : {}),
    investment: toCount(record.investment),
    loans: toCount(record.loans),
    lease: toCount(record.lease),
  };
}

function parseVolumeByPeriod(raw: unknown): TransactionVolumeByPeriod | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const result = {} as TransactionVolumeByPeriod;
  for (const period of CHART_PERIODS) {
    const rawList = record[period];
    if (!Array.isArray(rawList)) return null;
    result[period] = rawList
      .map(parseVolumePoint)
      .filter((point): point is TransactionVolumePoint => point !== null);
  }

  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unwrapDataEnvelope(payload: Record<string, unknown>): Record<string, unknown> {
  let envelope: Record<string, unknown> = payload;
  while (isRecord(envelope.data)) {
    envelope = envelope.data;
  }
  return envelope;
}

/** Parses `{ success, data }` from `GET /api/user/admin/dashboard`. */
export function parseDashboardResponse(payload: unknown): DashboardData {
  if (!isRecord(payload)) {
    throw new Error('Unable to load dashboard data. Please try again.');
  }

  const data = unwrapDataEnvelope(payload);

  const rawStats =
    data.stats && typeof data.stats === 'object' ? (data.stats as Record<string, unknown>) : {};
  const rawNeedsAttention =
    data.needsAttention && typeof data.needsAttention === 'object'
      ? (data.needsAttention as Record<string, unknown>)
      : {};

  const loanWithdrawalRequests = toFiniteNumber(rawNeedsAttention.loanWithdrawalRequests);
  const frozenAccounts = toFiniteNumber(rawNeedsAttention.frozenAccounts);
  const openSupportRequests = toFiniteNumber(rawNeedsAttention.openSupportRequests);
  const unassignedSupportRequests = toFiniteNumber(rawNeedsAttention.unassignedSupportRequests);
  const failedTransactions = toFiniteNumber(rawNeedsAttention.failedTransactions);
  const legalHoldsPending = toFiniteNumber(rawNeedsAttention.legalHoldsPending);

  return {
    stats: {
      totalUsers: toFiniteNumber(rawStats.totalUsers),
      activeCustomers: toFiniteNumber(rawStats.activeCustomers),
      investmentPortfolioTotal: toFiniteNumber(rawStats.investmentPortfolioTotal),
      activeSubscriptions: toFiniteNumber(rawStats.activeSubscriptions),
      activeLoans: toFiniteNumber(rawStats.activeLoans),
      disbursedLoansAmount: toFiniteNumber(rawStats.disbursedLoansAmount),
      activeLease: toFiniteNumber(rawStats.activeLease),
      disbursedLeaseAmount: toFiniteNumber(rawStats.disbursedLeaseAmount),
    },
    needsAttention: {
      loansInReview: toFiniteNumber(rawNeedsAttention.loansInReview),
      incompleteRegistrations: toFiniteNumber(rawNeedsAttention.incompleteRegistrations),
      loanStatementRequests: toFiniteNumber(rawNeedsAttention.loanStatementRequests),
      ...(loanWithdrawalRequests !== null ? { loanWithdrawalRequests } : {}),
      ...(frozenAccounts !== null ? { frozenAccounts } : {}),
      ...(openSupportRequests !== null ? { openSupportRequests } : {}),
      ...(unassignedSupportRequests !== null ? { unassignedSupportRequests } : {}),
      ...(failedTransactions !== null ? { failedTransactions } : {}),
      ...(legalHoldsPending !== null ? { legalHoldsPending } : {}),
    },
    volumeByPeriod: parseVolumeByPeriod(data.volumeByPeriod),
    ...(typeof data.generatedAt === 'string' ? { generatedAt: data.generatedAt } : {}),
  };
}
