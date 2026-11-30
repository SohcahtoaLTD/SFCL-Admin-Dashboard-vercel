// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as statementRequestsHook from '../hooks/useStatementRequests';
import { buildLoanSummary } from '../mappers';
import type { Loan } from '../types/loan';
import { LoansView } from './LoansView';

vi.mock('../hooks/useStatementRequests', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useStatementRequests')>();
  return {
    ...actual,
    useStatementRequests: vi.fn(actual.useStatementRequests),
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_LOANS: Loan[] = [
  {
    id: 'loan-1',
    customerName: 'Tunde Bakare',
    customerEmail: 'tunde.bakare@gmail.com',
    reference: 'LN00884284',
    category: 'BUSINESS',
    product: 'SMEs/Businesses',
    productName: 'Distributor Finance',
    amount: 1195000,
    tenor: '12 months',
    status: 'under-review',
    requested: '22 Oct 2026',
  },
  {
    id: 'loan-2',
    customerName: 'Emeka Nwosu',
    customerEmail: 'emeka.nwosu@gmail.com',
    reference: 'LN00884285',
    category: 'PERSONAL',
    product: 'Personal',
    productName: 'Salary Advance',
    amount: 744000,
    tenor: '6 months',
    status: 'disbursed',
    requested: '21 Oct 2026',
  },
];

describe('LoansView', () => {
  it('places Statement requests alongside loan category tabs and switches views cleanly', () => {
    const summary = buildLoanSummary(SAMPLE_LOANS);
    render(
      <LoansView
        initialData={{
          data: SAMPLE_LOANS,
          meta: { total: SAMPLE_LOANS.length, page: 1, perPage: 10, lastPage: 1 },
        }}
        initialSummary={summary}
        mockLoans={SAMPLE_LOANS}
        isLiveApi={false}
      />,
    );

    const categoryGroup = screen.getByRole('group', { name: 'Loan category' });
    const tabs = within(categoryGroup).getAllByRole('button');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'All2',
      'SMEs/Businesses1',
      'Personal1',
      'Lease0',
      'Public sector loans0',
      'Statement requests0',
    ]);

    expect(screen.queryByRole('group', { name: 'Loans view mode' })).toBeNull();
    expect(tabs[0]?.getAttribute('aria-pressed')).toBe('true');

    expect(screen.getByRole('columnheader', { name: 'Requested' }).className).toContain('text-right');
    expect(screen.getAllByText('In review').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(tabs[5]!);
    expect(tabs[5]?.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Statement request status' })).toBeTruthy();
    expect(within(categoryGroup).getAllByRole('button')).toHaveLength(6);

    fireEvent.click(tabs[0]!);
    expect(tabs[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Loan status' })).toBeTruthy();
  });

  it('activates the Statement requests tab when initialViewMode is statement-requests', () => {
    const summary = buildLoanSummary(SAMPLE_LOANS);
    render(
      <LoansView
        initialData={{
          data: SAMPLE_LOANS,
          meta: { total: SAMPLE_LOANS.length, page: 1, perPage: 10, lastPage: 1 },
        }}
        initialSummary={summary}
        mockLoans={SAMPLE_LOANS}
        isLiveApi={false}
        initialViewMode="statement-requests"
      />,
    );

    const categoryGroup = screen.getByRole('group', { name: 'Loan category' });
    const statementTab = within(categoryGroup).getByRole('button', { name: /Statement requests/i });
    expect(statementTab.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Statement request status' })).toBeTruthy();
  });

  it('includes statement requests in the All tab count', () => {
    vi.mocked(statementRequestsHook.useStatementRequests).mockReturnValueOnce({
      status: 'REQUESTED',
      setStatus: vi.fn(),
      page: 1,
      setPage: vi.fn(),
      perPage: 15,
      pageCount: 1,
      totalCount: 1,
      pendingTotal: 1,
      rows: [],
      isLoading: false,
      error: null,
      retry: vi.fn(),
      refresh: vi.fn(),
    });

    const summary = buildLoanSummary([]);
    render(
      <LoansView
        initialData={{
          data: [],
          meta: { total: 0, page: 1, perPage: 15, lastPage: 1 },
        }}
        initialSummary={summary}
        mockLoans={[]}
        isLiveApi={false}
      />,
    );

    const categoryGroup = screen.getByRole('group', { name: 'Loan category' });
    const tabs = within(categoryGroup).getAllByRole('button');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'All1',
      'SMEs/Businesses0',
      'Personal0',
      'Lease0',
      'Public sector loans0',
      'Statement requests1',
    ]);
  });
});
