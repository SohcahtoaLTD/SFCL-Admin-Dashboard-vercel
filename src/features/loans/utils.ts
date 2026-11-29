import type { Loan, LoanProduct } from './types/loan';

/**
 * The demo data has a category (`product`), a rate string (stored in `tenor`) and an amount.
 * The detail panel also shows loan type, product name, purpose, tenor and repayment figures,
 * so those are derived here until the API returns them.
 */
const LOAN_TYPE: Record<LoanProduct, string> = {
  'SMEs/Businesses': 'Business loans',
  Personal: 'Personal loans',
  'Public sector loans': 'Public sector loans',
  Lease: 'Lease financing',
};

const PRODUCT_NAME: Record<LoanProduct, string> = {
  'SMEs/Businesses': 'Distributor Finance',
  Personal: 'Salary Advance',
  'Public sector loans': 'Civil Servant Loan',
  Lease: 'Equipment Lease',
};

const PURPOSE: Record<LoanProduct, string> = {
  'SMEs/Businesses': 'Equipment purchase',
  Personal: 'Personal expenses',
  'Public sector loans': 'Salary-backed credit',
  Lease: 'Asset lease',
};

const TENOR_MONTHS: Record<LoanProduct, number> = {
  'SMEs/Businesses': 6,
  Personal: 12,
  'Public sector loans': 24,
  Lease: 36,
};

function isMockLoanProduct(product: string): product is LoanProduct {
  return product in TENOR_MONTHS;
}

function roundToKobo(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface LoanTerms {
  loanType: string;
  productName: string;
  purpose: string;
  tenorMonths: number;
  interestRate: string;
  monthlyRepayment: number;
  totalRepayable: number;
}

/** Uses API-supplied loan terms when present; falls back to mock calculations for demo rows. */
export function getLoanTerms(loan: Loan): LoanTerms {
  if (loan.tenorMonths !== undefined && loan.monthlyRepayment !== undefined && loan.totalRepayable !== undefined) {
    return {
      loanType: loan.loanType ?? String(loan.product),
      productName: loan.productName ?? String(loan.product),
      purpose: loan.purpose ?? '—',
      tenorMonths: loan.tenorMonths,
      interestRate: loan.interestRatePct !== undefined ? `${loan.interestRatePct}%` : loan.tenor,
      monthlyRepayment: loan.monthlyRepayment,
      totalRepayable: loan.totalRepayable,
    };
  }

  const productKey: LoanProduct = isMockLoanProduct(loan.product) ? loan.product : 'SMEs/Businesses';
  const tenorMonths = TENOR_MONTHS[productKey];
  const ratePercent = Number.parseFloat(loan.tenor) || 0;
  const isMonthlyRate = /monthly/i.test(loan.tenor);
  const interest = loan.amount * (ratePercent / 100) * (isMonthlyRate ? tenorMonths : tenorMonths / 12);
  const totalRepayable = roundToKobo(loan.amount + interest);

  return {
    loanType: loan.loanType ?? LOAN_TYPE[productKey],
    productName: loan.productName ?? PRODUCT_NAME[productKey],
    purpose: loan.purpose ?? PURPOSE[productKey],
    tenorMonths,
    interestRate: loan.tenor,
    monthlyRepayment: roundToKobo(totalRepayable / tenorMonths),
    totalRepayable,
  };
}

export function formatNaira(value: number): string {
  return `₦${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * A lease is a loan tagged with the `LEASE` category. Loans without a category fall back to
 * their product label, so demo and live data are bucketed the same way everywhere.
 */
export function isLeaseLoan(loan: Pick<Loan, 'category' | 'product'>): boolean {
  if (loan.category) return loan.category === 'LEASE';
  return loan.product === 'Lease';
}
