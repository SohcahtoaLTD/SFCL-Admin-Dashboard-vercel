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
  it('places Loan statements as a pill option on loans and switches views cleanly', () => {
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
    ]);

    expect(screen.queryByRole('group', { name: 'Loans view mode' })).toBeNull();
    expect(tabs[0]?.getAttribute('aria-pressed')).toBe('true');

    const statusGroup = screen.getByRole('group', { name: 'Loan status' });
    const pills = within(statusGroup).getAllByRole('button');
    expect(pills.map((pill) => pill.textContent)).toEqual([
      'All',
      'In review',
      'Approved',
      'Active',
      'Declined',
      'Withdrawn',
      'Matured',
      'Loan statements0, 0 pending',
    ]);
    expect(pills[0]?.getAttribute('aria-pressed')).toBe('true');

    expect(screen.getByRole('columnheader', { name: 'Requested' }).className).toContain('text-right');
    expect(screen.getAllByText('In review').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(2);

    const statementsPill = within(statusGroup).getByRole('button', { name: /^Loan statements/ });
    fireEvent.click(statementsPill);
    expect(statementsPill.getAttribute('aria-pressed')).toBe('true');
    expect(pills[0]?.getAttribute('aria-pressed')).toBe('false');
    // The statement list is not filtered by category, so no category tab looks selected.
    expect(tabs.every((tab) => tab.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(screen.getByRole('group', { name: 'Statement request status' })).toBeTruthy();

    fireEvent.click(pills[0]!);
    expect(pills[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(statementsPill.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('group', { name: 'Statement request status' })).toBeNull();
  });

  it('activates the Loan statements pill when initialViewMode is statement-requests', () => {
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

    const statusGroup = screen.getByRole('group', { name: 'Loan status' });
    const statementsPill = within(statusGroup).getByRole('button', { name: /^Loan statements/ });
    expect(statementsPill.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Statement request status' })).toBeTruthy();
  });

  it('keeps All category tab count scoped to loan applications', () => {
    vi.mocked(statementRequestsHook.useStatementRequests).mockReturnValueOnce({
      status: 'REQUESTED',
      setStatus: vi.fn(),
      search: '',
      setSearch: vi.fn(),
      page: 1,
      setPage: vi.fn(),
      perPage: 15,
      pageCount: 1,
      totalCount: 1,
      pendingTotal: 1,
      rows: [],
      isLoading: false,
      error: null,
      isTruncated: false,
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
      'All0',
      'SMEs/Businesses0',
      'Personal0',
      'Lease0',
      'Public sector loans0',
    ]);
  });

  it('shows the pending count on the Loan statements pill and keeps it reachable with no loans', () => {
    vi.mocked(statementRequestsHook.useStatementRequests).mockReturnValue({
      status: 'REQUESTED',
      setStatus: vi.fn(),
      search: '',
      setSearch: vi.fn(),
      page: 1,
      setPage: vi.fn(),
      perPage: 15,
      pageCount: 1,
      totalCount: 3,
      pendingTotal: 3,
      rows: [],
      isLoading: false,
      error: null,
      isTruncated: false,
      retry: vi.fn(),
      refresh: vi.fn(),
    });

    render(
      <LoansView
        initialData={{ data: [], meta: { total: 0, page: 1, perPage: 15, lastPage: 1 } }}
        initialSummary={buildLoanSummary([])}
        mockLoans={[]}
        isLiveApi={false}
      />,
    );

    const statusGroup = screen.getByRole('group', { name: 'Loan status' });
    const statementsPill = within(statusGroup).getByRole('button', {
      name: 'Loan statements, 3 pending',
    });
    expect(statementsPill.textContent).toContain('3');
    fireEvent.click(statementsPill);
    expect(screen.getByRole('group', { name: 'Statement request status' })).toBeTruthy();
  });

  it('keeps table headings in the scroll, like the other tables', () => {
    render(
      <LoansView
        initialData={{
          data: SAMPLE_LOANS,
          meta: { total: SAMPLE_LOANS.length, page: 1, perPage: 15, lastPage: 1 },
        }}
        initialSummary={buildLoanSummary(SAMPLE_LOANS)}
        mockLoans={SAMPLE_LOANS}
        isLiveApi={false}
      />,
    );

    const head = screen.getByRole('table').querySelector('thead');
    expect(head?.className ?? '').not.toContain('sticky');
  });
});
