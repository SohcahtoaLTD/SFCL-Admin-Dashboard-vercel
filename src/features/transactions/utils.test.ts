import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Transaction, TransactionDto } from './types/transaction';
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

function makeDto(overrides: Partial<TransactionDto>): TransactionDto {
  return {
    id: 'c1f7b0e1-7489-4fa2-938b-111111111111',
    user_id: '48a57318-e01a-4594-a42b-222222222222',
    txn_ref: 'TXN_001',
    amount: 1000,
    transaction_type: 'CREDIT',
    transaction_status: 'SUCCESSFUL',
    recipient_Name: 'Test User',
    recipient_account: '0123456789',
    createdAt: '2026-11-17T09:15:30.000Z',
    updatedAt: '2026-11-17T09:15:31.000Z',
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

  it('aggregates summary across all pages when live API is paginated', async () => {

    mockAuthenticatedServerFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            makeDto({ id: '1', transaction_type: 'CREDIT', transaction_status: 'SUCCESSFUL', amount: 5000 }),
            makeDto({ id: '2', transaction_type: 'DEBIT', transaction_status: 'FAILED', amount: 2000 }),
          ],
          meta: { total: 3, page: 1, last_page: 2, per_page: 2 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [makeDto({ id: '3', transaction_type: 'DEBIT', transaction_status: 'PENDING', amount: 3000 })],
          meta: { total: 3, page: 2, last_page: 2, per_page: 2 },
        }),
      });

    const { getTransactionsSummary } = await import('./actions/transactions');
    const summary = await getTransactionsSummary();

    expect(mockAuthenticatedServerFetch).toHaveBeenCalledTimes(2);
    expect(mockAuthenticatedServerFetch).toHaveBeenNthCalledWith(
      1,
      '/api/transactions/transaction?page=1&per_page=100',
    );
    expect(mockAuthenticatedServerFetch).toHaveBeenNthCalledWith(
      2,
      '/api/transactions/transaction?page=2&per_page=2',
    );
    expect(summary).toEqual({
      inflowCount: 1,
      totalInflow: 5000,
      outflowCount: 2,
      totalOutflow: 0,
      failedCount: 1,
      failedAmount: 2000,
      pendingCount: 1,
      pendingAmount: 3000,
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
