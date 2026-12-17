export type ChartPeriod = '7 days' | '30 days' | '12 months';

export type ProductVolumeTab = 'investment' | 'loans' | 'lease';

export interface TransactionVolumePoint {
  day: string;
  from?: string;
  to?: string;
  investment: number;
  loans: number;
  lease: number;
}

export type TransactionVolumeByPeriod = Record<ChartPeriod, TransactionVolumePoint[]>;

export interface DashboardStats {
  totalUsers: number | null;
  activeCustomers: number | null;
  activeLoans: number | null;
  disbursedLoansAmount: number | null;
  activeLease?: number | null;
  disbursedLeaseAmount?: number | null;
  investmentPortfolioTotal: number | null;
  activeSubscriptions: number | null;
}

export interface NeedsAttentionCounts {
  loansInReview: number | null;
  incompleteRegistrations: number | null;
  loanStatementRequests: number | null;
  kycCorrectionsPending?: number | null;
  legalHoldsPending?: number | null;
  /** Account deletion requests waiting for review or approval. */
  accountClosuresOpen?: number | null;
  loanWithdrawalRequests?: number | null;
  frozenAccounts?: number | null;
  openSupportRequests?: number | null;
  unassignedSupportRequests?: number | null;
  failedTransactions?: number | null;
}

export interface DashboardData {
  stats: DashboardStats;
  needsAttention: NeedsAttentionCounts;
  volumeByPeriod: TransactionVolumeByPeriod | null;
  generatedAt?: string;
}
