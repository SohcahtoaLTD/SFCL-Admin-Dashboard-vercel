import type { SharedDateRangePreset } from '@/lib/filters';

export type ApiInvestmentSubscriptionStatus = 'RUNNING' | 'ENDED';

export type InvestmentStatus = 'running' | 'ended';

export type InvestmentTenorFilter = 'all' | '90' | '180' | '270' | '365';

export interface InvestmentFilters {
  dateRange: SharedDateRangePreset;
  dateFrom: string;
  dateTo: string;
  product: string;
  tenor: InvestmentTenorFilter;
  subscriptionAmount: string;
  accruedInterest: string;
}

export const DEFAULT_INVESTMENT_FILTERS: InvestmentFilters = {
  dateRange: 'all',
  dateFrom: '',
  dateTo: '',
  product: 'all',
  tenor: 'all',
  subscriptionAmount: '',
  accruedInterest: '',
};

export interface InvestmentCustomerDto {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface InvestmentProductDto {
  id: string;
  product_ref: string;
  product_name: string;
  currency_type: string;
  minimum_amount: number;
}

export interface InvestmentTenorDto {
  id: string;
  tenor_name: string;
  minimum_days: number;
  maximum_days: number;
  currency_type: string;
  interest_rate: string;
  product_ref: string;
}

export interface InvestmentInterestDto {
  investment_subscription_id: string;
  source: string;
  as_of: string;
  start_date: string;
  maturity_date: string;
  annual_rate_pct: number;
  wht_rate_pct: number;
  days_accrued: number;
  tenor_days: number;
  matured: boolean;
  principal: number;
  daily_interest: number;
  gross_interest: number;
  withholding_tax: number;
  net_interest: number;
  projected_gross_interest_at_maturity: number;
  projected_withholding_tax_at_maturity: number;
  projected_net_interest_at_maturity: number;
  projected_net_value_at_maturity: number;
  disclaimer?: string;
}

export interface InvestmentSubscriptionDto {
  id: string;
  user_id: string;
  subscription_amount: number;
  accrued_interest: number;
  total_balance: number;
  subscription_status: ApiInvestmentSubscriptionStatus | string;
  type?: string;
  hidden?: boolean;
  subscription_type?: string;
  start_date: string;
  locked_until?: string;
  end_date: string;
  term_and_condition?: string;
  term_and_condition_accepted?: boolean;
  termination_clause?: string;
  termination_clause_accepted?: boolean;
  agreed_interest_rate_pct: number;
  principal_version?: number;
  bankone_account_number?: string | null;
  createdAt?: string;
  updatedAt?: string;
  customer?: InvestmentCustomerDto | null;
  investment_product?: InvestmentProductDto | null;
  investment_tenor?: InvestmentTenorDto | null;
  interest?: InvestmentInterestDto | null;
}

export interface InvestmentInterest {
  source: string;
  asOf: string;
  startDate: string;
  maturityDate: string;
  annualRatePct: number;
  whtRatePct: number;
  daysAccrued: number;
  tenorDays: number;
  matured: boolean;
  dailyInterest: number;
  grossInterest: number;
  withholdingTax: number;
  netInterest: number;
  projectedGrossInterestAtMaturity: number;
  projectedWithholdingTaxAtMaturity: number;
  projectedNetInterestAtMaturity: number;
  projectedNetValueAtMaturity: number;
  disclaimer?: string;
}

export interface Investment {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  reference: string;
  bankoneAccountNumber?: string;
  product: string;
  productRef?: string;
  currency: string;
  amount: number;
  accruedInterest: number;
  totalBalance: number;
  rate: string;
  annualRatePct: number;
  tenorName: string;
  tenorDays: number;
  startDate: string;
  maturity: string;
  lockedUntil?: string;
  subscriptionType?: string;
  status: InvestmentStatus;
  apiStatus: ApiInvestmentSubscriptionStatus;
  interest?: InvestmentInterest;
}

export interface InvestmentPaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface PaginatedInvestments {
  data: Investment[];
  meta: InvestmentPaginationMeta;
}

export interface InvestmentListParams {
  page?: number;
  per_page?: number;
  subscription_status?: ApiInvestmentSubscriptionStatus;
  subscription_amount?: number;
  accrued_interest?: number;
}

export interface InvestmentProductSummary {
  product: string;
  productRef?: string;
  totalAmount: number;
  count: number;
}
