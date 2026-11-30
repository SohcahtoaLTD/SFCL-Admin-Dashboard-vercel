import { describe, expect, it } from 'vitest';
import type { Investment } from '@/features/investments';
import type { Loan } from '@/features/loans';
import type { AdminUser } from '@/features/users';
import {
  buildTransactionVolumeByPeriod,
  formatChartAxisTick,
  formatDashboardCompactNaira,
  summarizeDashboardInvestments,
  summarizeDashboardLoans,
  summarizeDashboardUsers,
} from './utils';

function makeUser(overrides: Partial<AdminUser>): AdminUser {
  return {
    id: 'usr_1',
    name: 'Test User',
    email: 'test@example.com',
    phone: '+2348000000000',
    role: 'customer',
    status: 'active',
    joinedDate: '2026-10-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeLoan(overrides: Partial<Loan>): Loan {
  return {
    id: 'loan_1',
    customerName: 'Test Customer',
    customerEmail: 'test@example.com',
    reference: 'SHL0001',
    category: 'PERSONAL',
    product: 'Personal',
    amount: 100_000,
    tenor: '10% p.a.',
    status: 'disbursed',
    requested: '01 Oct 2026',
    ...overrides,
  };
}

function makeInvestment(overrides: Partial<Investment>): Investment {
  return {
    id: 'inv_1',
    userId: 'usr_1',
    customerName: 'Test Investor',
    customerEmail: 'test@example.com',
    reference: 'INV0001',
    product: 'Save Wise',
    currency: 'NGN',
    amount: 500_000,
    accruedInterest: 10_000,
    totalBalance: 510_000,
    rate: '10% p.a.',
    annualRatePct: 10,
    tenorName: '180 Days',
    tenorDays: 180,
    status: 'running',
    apiStatus: 'RUNNING',
    startDate: '01 Oct 2026',
    maturity: '01 Apr 2027',
    ...overrides,
  };
}

describe('dashboard formatting helpers', () => {
  it('formats compact naira with a space after the currency symbol and strips trailing .0', () => {
    expect(formatDashboardCompactNaira(172_600_000)).toBe('₦ 172.6M');
    expect(formatDashboardCompactNaira(1_500_000_000)).toBe('₦ 1.5B');
    expect(formatDashboardCompactNaira(45_200)).toBe('₦ 45.2K');
    expect(formatDashboardCompactNaira(400_000)).toBe('₦ 400K');
    expect(formatDashboardCompactNaira(400_040)).toBe('₦ 400K');
    expect(formatDashboardCompactNaira(1_000_000)).toBe('₦ 1M');
    expect(formatDashboardCompactNaira(2_000_000_000)).toBe('₦ 2B');
    expect(formatDashboardCompactNaira(950)).toBe('₦ 950');
    expect(formatDashboardCompactNaira(600_000)).toBe('₦ 600K');
  });

  it('formats chart Y-axis ticks across scales', () => {
    expect(formatChartAxisTick(0)).toBe('0');
    expect(formatChartAxisTick(5_000)).toBe('5k');
    expect(formatChartAxisTick(2_500_000)).toBe('2.5M');
    expect(formatChartAxisTick(1_000_000_000)).toBe('1B');
  });
});

describe('dashboard domain summarizers', () => {
  it('counts total users, active customers, and incomplete registrations', () => {
    const summary = summarizeDashboardUsers([
      makeUser({ id: '1', role: 'customer', status: 'active' }),
      makeUser({ id: '2', role: 'customer', status: 'pending' }),
      makeUser({ id: '3', role: 'customer', status: 'suspended' }),
      makeUser({ id: '4', role: 'admin', status: 'active' }),
      makeUser({ id: '5', role: 'admin', status: 'pending' }),
    ]);

    expect(summary).toEqual({
      totalUsers: 5,
      activeCustomers: 1,
      incompleteRegistrations: 1,
    });
  });

  it('counts active/disbursed loans and leases separately, and counts loans in review', () => {
    const summary = summarizeDashboardLoans([
      makeLoan({ id: '1', status: 'disbursed', amount: 250_000 }),
      makeLoan({ id: '2', status: 'active', amount: 150_000 }),
      makeLoan({ id: '3', status: 'disbursed', category: 'LEASE', product: 'Lease', amount: 350_000 }),
      makeLoan({ id: '4', status: 'in-review', amount: 500_000 }),
      makeLoan({ id: '5', status: 'pending', amount: 100_000 }),
      makeLoan({ id: '6', status: 'declined', amount: 300_000 }),
    ]);

    expect(summary).toEqual({
      activeLoans: 2,
      disbursedLoansAmount: 400_000,
      activeLease: 1,
      disbursedLeaseAmount: 350_000,
      loansInReview: 2,
    });
  });

  it('counts active lease loans separately from other active loans', () => {
    const summary = summarizeDashboardLoans([
      makeLoan({ id: '1', category: 'BUSINESS', status: 'disbursed', amount: 250_000 }),
      makeLoan({ id: '2', category: 'LEASE', status: 'active', amount: 180_000 }),
      makeLoan({ id: '3', category: 'LEASE', status: 'disbursed', amount: 220_000 }),
    ]);

    expect(summary).toEqual({
      activeLoans: 1,
      disbursedLoansAmount: 250_000,
      activeLease: 2,
      disbursedLeaseAmount: 400_000,
      loansInReview: 0,
    });
  });

  it('sums running investment subscriptions for the portfolio', () => {
    const summary = summarizeDashboardInvestments([
      makeInvestment({ id: '1', status: 'running', amount: 500_000 }),
      makeInvestment({ id: '2', status: 'running', amount: 250_000 }),
      makeInvestment({ id: '3', status: 'ended', amount: 900_000 }),
    ]);

    expect(summary).toEqual({
      portfolioTotal: 750_000,
      activeSubscriptions: 2,
    });
  });
});

describe('buildTransactionVolumeByPeriod', () => {
  it('groups investment, loan, and lease amounts across 7 days, 30 days, and 12 months', () => {
    const referenceDate = new Date('2026-10-25T18:00:00.000Z');
    const result = buildTransactionVolumeByPeriod(
      [
        makeInvestment({ id: '1', amount: 120_000, startDate: '25 Oct 2026' }),
        makeInvestment({ id: '3', amount: 999_999, startDate: '25 Oct 2026' }),
      ],
      [
        makeLoan({ id: '2', amount: 80_000, requested: '24 Oct 2026' }),
        makeLoan({ id: '4', amount: 50_000, requested: '10 Oct 2026' }),
        makeLoan({
          id: '5',
          category: 'LEASE',
          product: 'Lease',
          amount: 200_000,
          requested: '25 Oct 2026',
        }),
      ],
      referenceDate,
    );

    expect(result['7 days']).toHaveLength(7);
    expect(result['7 days'][6]).toEqual({ day: 'Sun', investment: 1_119_999, loans: 0, lease: 200_000 });
    expect(result['7 days'][5]).toEqual({ day: 'Sat', investment: 0, loans: 80_000, lease: 0 });

    expect(result['30 days']).toHaveLength(4);
    expect(result['30 days'][3]).toEqual({ day: 'Wk 4', investment: 1_119_999, loans: 80_000, lease: 200_000 });
    expect(result['30 days'][1]).toEqual({ day: 'Wk 2', investment: 0, loans: 50_000, lease: 0 });

    expect(result['12 months']).toHaveLength(12);
    expect(result['12 months'][11]).toEqual({ day: 'Oct', investment: 1_119_999, loans: 130_000, lease: 200_000 });
  });

  it('buckets LEASE-category loans into their own series', () => {
    const referenceDate = new Date('2026-10-25T18:00:00.000Z');
    const result = buildTransactionVolumeByPeriod(
      [],
      [makeLoan({ id: '1', category: 'LEASE', amount: 60_000, requested: '25 Oct 2026' })],
      referenceDate,
    );

    expect(result['7 days'][6]).toEqual({ day: 'Sun', investment: 0, loans: 0, lease: 60_000 });
  });
});
