// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { CustomerProfile } from '../types/user';
import { CustomerDetailView } from './CustomerDetailView';

afterEach(cleanup);

const PROFILE: CustomerProfile = {
  user: {
    id: 'u-1',
    name: 'Ada Obi',
    email: 'ada@example.com',
    phone: '+234 8000000000',
    role: 'customer',
    status: 'active',
    joinedDate: '2026-10-22T09:00:00+01:00',
  },
  customerRef: 'SFCL-0001',
  accountNumber: '2000000001',
  bvnVerified: true,
  lastLogin: '2026-10-22T09:00:00+01:00',
  accountBalance: 0,
  investmentPortfolio: { total: 0, activeCount: 0, totalCount: 0 },
  loans: { total: 0, activeCount: 0, totalCount: 0 },
  lease: { total: 0, activeCount: 0, totalCount: 0 },
  transactionsCount: 0,
  transactionsVolume: 0,
};

function getTab(name: string) {
  const tab = screen
    .getAllByRole('button')
    .find((button) => button.hasAttribute('aria-pressed') && button.textContent?.startsWith(name));
  if (!tab) throw new Error(`No ${name} tab`);
  return tab;
}

describe('CustomerDetailView', () => {
  it('says a section could not load instead of showing it as empty', () => {
    render(
      <CustomerDetailView
        profile={PROFILE}
        transactions={[]}
        investments={[]}
        loans={[]}
        unavailable={{ transactions: false, investments: false, loans: true }}
      />,
    );

    expect(screen.getByText('No transactions yet')).toBeTruthy();

    fireEvent.click(getTab('Loans'));
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load loans");

    fireEvent.click(getTab('Lease'));
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load lease agreements");
  });
});
