import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Transaction } from './types/transaction';
import {
  EMPTY_TRANSACTION_SUMMARY,
  getTransactionCustomerDisplay,
  summarizeTransactions,
} from './utils';

const mockAuthenticatedServerFetch = vi.fn();

vi.mock('@/lib/server/auth-session', () => ({
  authenticatedServerFetch: (...args: unknown[]) => mockAuthenticatedServerFetch(...args),
}));

function makeTransaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'txn_1',
    reference: 'SHL000001',
    customerName: 'Test User',
    customerEmail: 'test@example.com',
    accountNumber: '0123456789',
    type: 'transfer',
    narration: 'Transfer',
    amount: 1000,
    fee: 0,
    direction: 'credit',
    channel: 'web',
    status: 'successful',
    date: '2026-11-17T09:15:30.000Z',
    riskScore: 0,
    fraudFlag: { flagged: false, reason: null },
    beneficiary: null,
    auditTrail: [],
    ...overrides,
  };
}

describe('summarizeTransactions', () => {
  it('returns zeroed summary for an empty list', () => {
    expect(summarizeTransactions([])).toEqual(EMPTY_TRANSACTION_SUMMARY);
  });

  it('computes counts and amounts for inflows, outflows, failed, and pending transactions', () => {
    const transactions: Transaction[] = [
      makeTransaction({ id: '1', direction: 'credit', status: 'successful', amount: 150_000 }),
      makeTransaction({ id: '2', direction: 'credit', status: 'pending', amount: 50_000 }),
      makeTransaction({ id: '3', direction: 'debit', status: 'successful', amount: 80_000 }),
      makeTransaction({ id: '4', direction: 'debit', status: 'failed', amount: 25_000 }),
      makeTransaction({ id: '5', direction: 'debit', status: 'failed', amount: 15_000 }),
      makeTransaction({ id: '6', direction: 'credit', status: 'pending', amount: 10_000 }),
    ];

    expect(summarizeTransactions(transactions)).toEqual({
      inflowCount: 3,
      totalInflow: 150_000,
      outflowCount: 3,
      totalOutflow: 80_000,
      failedCount: 2,
      failedAmount: 40_000,
      pendingCount: 2,
      pendingAmount: 60_000,
    });
  });
});

describe('getTransactionsSummary', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetches pre-aggregated summary from GET /api/user/admin/reports/transactions', async () => {
    mockAuthenticatedServerFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          from: '2026-11-01',
          to: '2026-11-30',
          totalTransactions: 1240,
          inflows: { count: 610, amount: 48200000 },
          outflows: { count: 540, amount: 39100000 },
          failed: { count: 41, amount: 2100000 },
          pending: { count: 12, amount: 640000 },
          reversed: { count: 3 },
        },
      }),
    });

    const { getTransactionsSummary } = await import('./actions/transactions');
    const summary = await getTransactionsSummary({ from: '2026-11-01', to: '2026-11-30' });

    expect(mockAuthenticatedServerFetch).toHaveBeenCalledTimes(1);
    expect(mockAuthenticatedServerFetch).toHaveBeenCalledWith(
      '/api/user/admin/reports/transactions?from=2026-11-01&to=2026-11-30',
    );
    expect(summary).toEqual({
      inflowCount: 610,
      totalInflow: 48200000,
      outflowCount: 540,
      totalOutflow: 39100000,
      failedCount: 41,
      failedAmount: 2100000,
      pendingCount: 12,
      pendingAmount: 640000,
    });
  });
});

describe('getTransactionCustomerDisplay', () => {
  it('returns the customer name and email when both are present', () => {
    expect(
      getTransactionCustomerDisplay({
        customerName: 'Joshua Peter',
        customerEmail: 'joshua@example.com',
        accountNumber: '0123456789',
      }),
    ).toEqual({
      name: 'Joshua Peter',
      hasName: true,
      subtitle: 'joshua@example.com',
    });
  });

  it('falls back to accountNumber for subtitle when email is a dash placeholder', () => {
    expect(
      getTransactionCustomerDisplay({
        customerName: 'Joshua Peter',
        customerEmail: '—',
        accountNumber: '0123456789',
      }),
    ).toEqual({
      name: 'Joshua Peter',
      hasName: true,
      subtitle: '0123456789',
    });
  });

  it('returns Unknown customer and null subtitle when all customer fields are placeholders', () => {
    expect(
      getTransactionCustomerDisplay({
        customerName: '—',
        customerEmail: '—',
        accountNumber: '—',
      }),
    ).toEqual({
      name: 'Unknown customer',
      hasName: false,
      subtitle: null,
    });
  });
});
