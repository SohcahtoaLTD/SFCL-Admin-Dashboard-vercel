// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as client from '../actions/loans.client';
import { buildLoanSummary } from '../mappers';
import { useLoansTable } from './useLoansTable';

vi.mock('../actions/loans.client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../actions/loans.client')>()),
  fetchLoansSummaryClient: vi.fn(() => new Promise(() => {})),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const options = {
  initialData: { data: [], meta: { total: 0, page: 1, perPage: 10, lastPage: 1 } },
  initialSummary: buildLoanSummary([]),
  isLiveApi: true,
};

describe('useLoansTable summary', () => {
  it('does not refetch a summary the server already loaded', () => {
    renderHook(() => useLoansTable({ ...options, hasInitialSummary: true }));
    expect(client.fetchLoansSummaryClient).not.toHaveBeenCalled();
  });

  it('fetches the summary when the server render could not', () => {
    renderHook(() => useLoansTable(options));
    expect(client.fetchLoansSummaryClient).toHaveBeenCalledTimes(1);
  });
});
