// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as transactionsClient from '../actions/transactions.client';
import type { Transaction } from '../types/transaction';
import { useTransactionsTable } from './useTransactionsTable';

vi.mock('../actions/transactions.client', () => ({
  fetchTransactionsClient: vi.fn(),
  fetchAllTransactionsClient: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

function makeTransaction(index: number, customerName: string): Transaction {
  return {
    id: `txn_${index}`,
    reference: `REF-${index}`,
    customerName,
    customerEmail: `user${index}@example.com`,
    accountNumber: `01234567${String(index).padStart(2, '0')}`,
    type: 'transfer',
    narration: 'Transfer',
    amount: 25_000,
    fee: 0,
    direction: 'credit',
    channel: 'web',
    status: 'successful',
    date: '2026-11-20T09:00:00Z',
    riskScore: 0,
    fraudFlag: { flagged: false, reason: null },
    beneficiary: null,
    auditTrail: [],
  };
}

describe('useTransactionsTable', () => {
  it('filters across all pages when searching in live API mode and reports accurate totals', async () => {
    const page1 = Array.from({ length: 15 }, (_, i) =>
      makeTransaction(i + 1, i === 2 ? 'Adaeze Match' : `Customer ${i + 1}`),
    );
    const page2 = [makeTransaction(16, 'Adaeze Second')];
    const allTransactions = [...page1, ...page2];

    vi.mocked(transactionsClient.fetchAllTransactionsClient).mockResolvedValue({
      items: allTransactions,
      truncated: false,
    });

    const { result } = renderHook(() =>
      useTransactionsTable({
        initialData: {
          data: page1,
          meta: { total: 16, page: 1, last_page: 2, per_page: 15 },
        },
        isLiveApi: true,
      }),
    );

    expect(result.current.perPage).toBe(15);
    expect(result.current.totalCount).toBe(16);
    expect(result.current.pageCount).toBe(2);

    act(() => {
      result.current.setSearch('Adaeze');
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(transactionsClient.fetchAllTransactionsClient).toHaveBeenCalledTimes(1);
    expect(result.current.page).toBe(1);
    expect(result.current.pageCount).toBe(1);
    expect(result.current.totalCount).toBe(2);
    expect(result.current.visibleRows).toHaveLength(2);
  });
});
