import type { RiskLevel, Transaction, TransactionChannel, TransactionType } from './types/transaction';

export const TYPE_LABEL: Record<TransactionType, string> = {
  transfer: 'Transfer',
  airtime: 'Airtime',
  data: 'Data',
  electricity: 'Electricity',
  cable_tv: 'Cable TV',
  investment: 'Investment',
  loan: 'Loan',
};

export const CHANNEL_LABEL: Record<TransactionChannel, string> = {
  mobile: 'Mobile',
  web: 'Web',
};

/** Low: 0-49 (no highlight), Medium: 50-74 (amber), High: 75-100 (red). */
export function getRiskLevel(riskScore: number): RiskLevel {
  if (riskScore >= 75) return 'high';
  if (riskScore >= 50) return 'medium';
  return 'low';
}

export function formatSignedAmount(transaction: Pick<Transaction, 'amount' | 'direction'>) {
  const formatted = `₦${Math.abs(transaction.amount).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  return transaction.direction === 'debit' ? `-${formatted}` : formatted;
}

export function formatCompactNaira(value: number) {
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${(value / 1_000).toFixed(1)}K`;
  return `₦${value.toLocaleString('en-NG')}`;
}

export function formatDisplayDate(iso: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day}, ${time}`;
}

export interface TransactionSummary {
  inflowCount: number;
  totalInflow: number;
  outflowCount: number;
  totalOutflow: number;
  failedCount: number;
  failedAmount: number;
  pendingCount: number;
  pendingAmount: number;
}

export const EMPTY_TRANSACTION_SUMMARY: TransactionSummary = {
  inflowCount: 0,
  totalInflow: 0,
  outflowCount: 0,
  totalOutflow: 0,
  failedCount: 0,
  failedAmount: 0,
  pendingCount: 0,
  pendingAmount: 0,
};

export function summarizeTransactions(transactions: Transaction[]): TransactionSummary {
  return transactions.reduce<TransactionSummary>(
    (summary, transaction) => {
      if (transaction.direction === 'credit') {
        summary.inflowCount += 1;
        if (transaction.status === 'successful') {
          summary.totalInflow += transaction.amount;
        }
      }
      if (transaction.direction === 'debit') {
        summary.outflowCount += 1;
        if (transaction.status === 'successful') {
          summary.totalOutflow += transaction.amount;
        }
      }
      if (transaction.status === 'failed') {
        summary.failedCount += 1;
        summary.failedAmount += transaction.amount;
      }
      if (transaction.status === 'pending') {
        summary.pendingCount += 1;
        summary.pendingAmount += transaction.amount;
      }
      return summary;
    },
    { ...EMPTY_TRANSACTION_SUMMARY },
  );
}

function cleanDisplayValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed !== '—' ? trimmed : null;
}

/** Resolves customer display name and optional subtitle for transaction table rows. */
export function getTransactionCustomerDisplay(
  transaction: Pick<Transaction, 'customerName' | 'customerEmail' | 'accountNumber'>,
): {
  name: string;
  hasName: boolean;
  subtitle: string | null;
} {
  const name = cleanDisplayValue(transaction.customerName);
  const subtitle =
    cleanDisplayValue(transaction.customerEmail) ?? cleanDisplayValue(transaction.accountNumber);

  return {
    name: name ?? 'Unknown customer',
    hasName: name !== null,
    subtitle,
  };
}
