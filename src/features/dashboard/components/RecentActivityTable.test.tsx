// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Investment } from '@/features/investments';
import type { Loan } from '@/features/loans';
import { RecentActivityTable } from './RecentActivityTable';

vi.mock('@/features/investments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/investments')>();
  return {
    ...actual,
    InvestmentDetailSheet: () => null,
  };
});

vi.mock('@/features/loans', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/loans')>();
  return {
    ...actual,
    LoanDetailSheet: () => null,
  };
});

afterEach(cleanup);

const SAMPLE_INVESTMENTS: Investment[] = [
  {
    id: 'inv-1',
    userId: 'u-1',
    customerName: 'Chinedu Okafor',
    customerEmail: 'chinedu@example.com',
    reference: 'INV00884210',
    product: 'Save My Rent',
    currency: 'NGN',
    amount: 195000,
    accruedInterest: 1000,
    totalBalance: 196000,
    rate: '11% p.a.',
    annualRatePct: 11,
    tenorName: '12 Months',
    tenorDays: 365,
    startDate: '22 Oct 2025',
    maturity: '22 Oct 2026',
    status: 'running',
    apiStatus: 'RUNNING',
  },
  {
    id: 'inv-2',
    userId: 'u-2',
    customerName: 'Ngozi Eze',
    customerEmail: 'ngozi@example.com',
    reference: 'INV00884214',
    product: 'Fixed deposit',
    currency: 'NGN',
    amount: 374000,
    accruedInterest: 2000,
    totalBalance: 376000,
    rate: '11.6% p.a.',
    annualRatePct: 11.6,
    tenorName: '6 Months',
    tenorDays: 180,
    startDate: '17 Apr 2026',
    maturity: '17 Oct 2026',
    status: 'ended',
    apiStatus: 'ENDED',
  },
];

const SAMPLE_LOANS: Loan[] = [
  {
    id: 'loan-1',
    customerName: 'Funmi Adeyemi',
    customerEmail: 'funmi@example.com',
    reference: 'LN00884292',
    product: 'Personal',
    productName: 'Public sector loan',
    amount: 744000,
    tenor: '10.5% p.a.',
    status: 'in-review',
    requested: '22 Oct 2026',
  },
];

describe('RecentActivityTable', () => {
  it('renders Investment, Loans, and Lease tabs without an All tab, defaulting to Investment', () => {
    render(<RecentActivityTable investments={SAMPLE_INVESTMENTS} loans={SAMPLE_LOANS} />);

    expect(screen.queryByRole('button', { name: 'All' })).toBeNull();

    const investmentTab = screen.getByRole('button', { name: 'Investment' });
    const loansTab = screen.getByRole('button', { name: 'Loans' });
    const leaseTab = screen.getByRole('button', { name: 'Lease' });

    expect(investmentTab.getAttribute('aria-pressed')).toBe('true');
    expect(loansTab.getAttribute('aria-pressed')).toBe('false');
    expect(leaseTab.getAttribute('aria-pressed')).toBe('false');

    expect(screen.getByText('Chinedu Okafor')).toBeTruthy();
    expect(screen.getByText('Ngozi Eze')).toBeTruthy();
    expect(screen.queryByText('Funmi Adeyemi')).toBeNull();
  });

  it('switches to Loans and Lease tabs properly', () => {
    render(<RecentActivityTable investments={SAMPLE_INVESTMENTS} loans={SAMPLE_LOANS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Loans' }));
    expect(screen.getByText('Funmi Adeyemi')).toBeTruthy();
    expect(screen.queryByText('Chinedu Okafor')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lease' }));
    expect(screen.getByText('No lease transactions yet')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Export CSV' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('filters rows client-side by search query and resets filters when requested', () => {
    render(<RecentActivityTable investments={SAMPLE_INVESTMENTS} loans={SAMPLE_LOANS} />);

    const searchInput = screen.getByPlaceholderText('Search');
    fireEvent.change(searchInput, { target: { value: 'Ngozi' } });

    expect(screen.getByText('Ngozi Eze')).toBeTruthy();
    expect(screen.queryByText('Chinedu Okafor')).toBeNull();

    fireEvent.change(searchInput, { target: { value: 'NoSuchCustomer' } });
    expect(screen.getByText('No matching transactions')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('Chinedu Okafor')).toBeTruthy();
    expect(screen.getByText('Ngozi Eze')).toBeTruthy();
  });

  it('scrolls table items inside a bounded container with sticky headings', () => {
    render(<RecentActivityTable investments={SAMPLE_INVESTMENTS} loans={SAMPLE_LOANS} />);

    const table = screen.getByRole('table');
    const scrollWrapper = table.parentElement;
    expect(scrollWrapper?.className).toContain('overflow-auto');
    expect(scrollWrapper?.className).toContain('max-h-[420px]');
    expect(scrollWrapper?.className).toContain('pb-3');

    const thead = table.querySelector('thead');
    expect(thead?.className).toContain('sticky');
    expect(thead?.className).toContain('top-0');

    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(8);
  });

  it('truncates long loan references, maps loan rate and maturity, and filters Lease rows into the Lease tab', () => {
    const loansWithLease: Loan[] = [
      {
        id: 'loan-long',
        customerName: 'Mary Olabode',
        customerEmail: 'mary@example.com',
        reference: 'LOAN-806A7AFA8A7E48549B38318C311F8788',
        category: 'PERSONAL',
        product: 'Personal',
        productName: 'Personal / Payday',
        amount: 200000,
        tenor: '12 months',
        tenorMonths: 12,
        interestRatePct: 24,
        status: 'active',
        requested: '27 Nov 2026',
      },
      {
        id: 'lease-1',
        customerName: 'Damilola Ogunjimi',
        customerEmail: 'damilola@example.com',
        reference: 'LOAN-00AE3659035A4A7C89D4C909171E6BA0',
        category: 'LEASE',
        product: 'Lease',
        productName: 'Vehicle Financing',
        amount: 18000000,
        tenor: '11 months',
        tenorMonths: 11,
        interestRatePct: 18,
        status: 'initialized',
        requested: '27 Nov 2026',
      },
    ];

    render(<RecentActivityTable investments={[]} loans={loansWithLease} />);

    fireEvent.click(screen.getByRole('button', { name: 'Loans' }));
    const loanRefCell = screen.getByText('LOAN-806A7AFA8A7E48549B38318C311F8788');
    expect(loanRefCell.className).toContain('truncate');
    expect(screen.getByText('24% p.a.')).toBeTruthy();
    expect(screen.getByText('27 Nov 2027')).toBeTruthy();
    expect(screen.queryByText('Damilola Ogunjimi')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lease' }));
    expect(screen.getByText('Damilola Ogunjimi')).toBeTruthy();
    expect(screen.getByText('18% p.a.')).toBeTruthy();
    // Not disbursed yet, so no maturity date is shown.
    expect(screen.queryByText('27 Oct 2027')).toBeNull();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('clamps month-end maturity dates instead of rolling into the next month', () => {
    const monthEndLoan: Loan = {
      id: 'loan-month-end',
      customerName: 'Kemi Ade',
      customerEmail: 'kemi@example.com',
      reference: 'LN-MONTH-END',
      category: 'PERSONAL',
      product: 'Personal',
      productName: 'Personal / Payday',
      amount: 50000,
      tenor: '1 month',
      tenorMonths: 1,
      interestRatePct: 24,
      status: 'disbursed',
      requested: '31 Jan 2027',
    };

    render(<RecentActivityTable investments={[]} loans={[monthEndLoan]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Loans' }));
    expect(screen.getByText('28 Feb 2027')).toBeTruthy();
    expect(screen.queryByText('3 Mar 2027')).toBeNull();
  });
});
