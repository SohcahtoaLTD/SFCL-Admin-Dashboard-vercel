// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { TransactionVolumeByPeriod } from '../types/dashboard';
import { TransactionVolumeChart } from './TransactionVolumeChart';

beforeAll(() => {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(cleanup);

const SAMPLE_DATA: TransactionVolumeByPeriod = {
  '7 days': [
    { day: 'Mon', investment: 45_000, loans: 20_000, lease: 10_000 },
    { day: 'Tue', investment: 75_000, loans: 35_000, lease: 15_000 },
  ],
  '30 days': [
    { day: 'Wk 1', investment: 120_000, loans: 55_000, lease: 25_000 },
    { day: 'Wk 2', investment: 150_000, loans: 80_000, lease: 40_000 },
  ],
  '12 months': [
    { day: 'Jan', investment: 35_000, loans: 25_000, lease: 12_000 },
    { day: 'Feb', investment: 72_000, loans: 45_000, lease: 18_000 },
  ],
};

describe('TransactionVolumeChart', () => {
  it('renders product tabs, period selector, and switches active product tab', () => {
    render(<TransactionVolumeChart dataByPeriod={SAMPLE_DATA} />);

    expect(screen.getByRole('heading', { name: 'Product volume' })).toBeTruthy();
    expect(screen.getAllByText('Last 7 days').length).toBeGreaterThan(0);

    const investmentsTab = screen.getByRole('button', { name: 'Investments' });
    const loansTab = screen.getByRole('button', { name: 'Loans' });
    const leaseTab = screen.getByRole('button', { name: 'Lease' });

    expect(investmentsTab.getAttribute('aria-pressed')).toBe('true');
    expect(loansTab.getAttribute('aria-pressed')).toBe('false');
    expect(leaseTab.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(loansTab);
    expect(loansTab.getAttribute('aria-pressed')).toBe('true');
    expect(investmentsTab.getAttribute('aria-pressed')).toBe('false');
    expect(
      screen.getByRole('img', { name: 'Area chart showing loans volume for last 7 days' }),
    ).toBeTruthy();

    fireEvent.click(leaseTab);
    expect(leaseTab.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('img', { name: 'Area chart showing lease volume for last 7 days' }),
    ).toBeTruthy();
  });

  it('renders zero-filled chart when dataByPeriod is null', () => {
    render(<TransactionVolumeChart dataByPeriod={null} />);

    expect(
      screen.getByRole('img', { name: 'Area chart showing investments volume for last 7 days' }),
    ).toBeTruthy();
    expect(screen.queryByText("We couldn't load transaction volume")).toBeNull();
  });
});
