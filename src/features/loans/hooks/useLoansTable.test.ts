// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as loansClient from '../actions/loans.client';
import { buildLoanSummary } from '../mappers';
import type { Loan } from '../types/loan';
import { useLoansTable } from './useLoansTable';

vi.mock('../actions/loans.client', () => ({
  fetchLoansClient: vi.fn(),
  fetchAllLoansClient: vi.fn(),
  fetchLoansSummaryClient: vi.fn(),
  updateLoanStatusClient: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

function makeLoan(index: number, customerName: string): Loan {
  return {
    id: `loan_${index}`,
    customerName,
    customerEmail: `user${index}@example.com`,
    reference: `LN000${index}`,
    category: 'PERSONAL',
    product: 'Personal',
    productName: 'Salary Advance',
    amount: 500_000,
    tenor: '6 months',
    status: 'under-review',
    requested: '20 Nov 2026',
  };
}

describe('useLoansTable', () => {
  it('collects all matching loans when searching in live API mode and paginates accurately', async () => {
    const page1Loans = Array.from({ length: 15 }, (_, i) =>
      makeLoan(i + 1, i === 0 ? 'Peter Alpha' : `Other User ${i + 1}`),
    );
    const page2Loans = [makeLoan(16, 'Peter Beta'), makeLoan(17, 'Peter Gamma')];
    const allLoans = [...page1Loans, ...page2Loans];
    const summary = buildLoanSummary(allLoans);

    vi.mocked(loansClient.fetchLoansSummaryClient).mockResolvedValue(summary);
    vi.mocked(loansClient.fetchAllLoansClient).mockResolvedValue({
      items: allLoans,
      truncated: false,
    });

    const { result } = renderHook(() =>
      useLoansTable({
        initialData: {
          data: page1Loans,
          meta: { total: 17, page: 1, perPage: 15, lastPage: 2 },
        },
        initialSummary: summary,
        isLiveApi: true,
      }),
    );

    expect(result.current.totalCount).toBe(17);
    expect(result.current.pageCount).toBe(2);

    act(() => {
      result.current.setSearch('Peter');
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(loansClient.fetchAllLoansClient).toHaveBeenCalledTimes(1);
    expect(result.current.page).toBe(1);
    expect(result.current.pageCount).toBe(1);
    expect(result.current.totalCount).toBe(3);
    expect(result.current.visibleRows).toHaveLength(3);
  });
});
