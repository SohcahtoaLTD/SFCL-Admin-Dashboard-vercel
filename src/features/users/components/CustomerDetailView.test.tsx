// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as usersClient from '../actions/users.client';
import type { CustomerProfile } from '../types/user';
import { CustomerDetailView } from './CustomerDetailView';

const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  refreshMock.mockReset();
});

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

  it('shows Frozen by customer badge, hides Activate, and restricts Unfreeze to SUPER_ADMIN', async () => {
    const frozenProfile: CustomerProfile = {
      ...PROFILE,
      user: {
        ...PROFILE.user,
        status: 'suspended',
        rawStatus: 'BLOCKED',
        frozenByCustomer: true,
        frozenAt: '2026-12-01T09:14:22.000Z',
      },
    };

    const { rerender } = render(
      <CustomerDetailView
        profile={frozenProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        isSuperAdmin={false}
      />,
    );

    expect(screen.getByText('Frozen by customer')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Customer actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Activate customer' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Unfreeze customer' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Status history' })).toBeTruthy();

    // Now render as SUPER_ADMIN
    const unfreezeSpy = vi.spyOn(usersClient, 'unfreezeCustomerClient').mockResolvedValue({
      id: 'h-1',
      userId: 'u-1',
      fromStatus: 'BLOCKED',
      toStatus: 'ACTIVE',
      reason: 'Called the customer; phone recovered and identity confirmed',
      changedBy: 'admin-1',
      changedByEmail: 'super@sfcl.com',
      createdAt: '2026-12-02T12:00:00.000Z',
    });
    vi.spyOn(usersClient, 'fetchCustomerStatusHistoryClient').mockResolvedValue([]);

    rerender(
      <CustomerDetailView
        profile={frozenProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        isSuperAdmin
      />,
    );

    // Menu is still open from the previous click; close before re-opening or query directly.
    expect(screen.queryByRole('menuitem', { name: 'Activate customer' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Unfreeze customer' }));

    expect(screen.getByRole('heading', { name: 'Unfreeze customer?' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Called the customer; phone recovered and identity confirmed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Unfreeze customer' }));

    await waitFor(() => {
      expect(unfreezeSpy).toHaveBeenCalledWith('u-1', {
        reason: 'Called the customer; phone recovered and identity confirmed',
      });
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it('shows Activate customer (and not Unfreeze) for staff-blocked accounts', () => {
    const staffBlockedProfile: CustomerProfile = {
      ...PROFILE,
      user: {
        ...PROFILE.user,
        status: 'suspended',
        rawStatus: 'BLOCKED',
        frozenByCustomer: false,
        frozenAt: null,
      },
    };

    render(
      <CustomerDetailView
        profile={staffBlockedProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        isSuperAdmin
      />,
    );

    expect(screen.queryByText('Frozen by customer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Customer actions' }));
    expect(screen.getByRole('menuitem', { name: 'Activate customer' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Unfreeze customer' })).toBeNull();
  });
});
