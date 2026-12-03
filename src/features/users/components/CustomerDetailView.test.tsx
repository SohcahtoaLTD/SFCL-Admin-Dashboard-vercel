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

  it('shows independent Frozen and status badges, keeps Activate available, and restricts Unfreeze to SUPER_ADMIN without changing status', async () => {
    const frozenAndBlockedProfile: CustomerProfile = {
      ...PROFILE,
      user: {
        ...PROFILE.user,
        status: 'suspended',
        rawStatus: 'BLOCKED',
        isFrozen: true,
        frozenByCustomer: true,
        frozenAt: '2026-12-01T09:14:22.000Z',
      },
    };

    const { rerender } = render(
      <CustomerDetailView
        profile={frozenAndBlockedProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        canFreeze
        isSuperAdmin={false}
      />,
    );

    expect(screen.getByText('Inactive')).toBeTruthy();
    expect(screen.getByText('Frozen')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Customer actions' }));
    expect(screen.getByRole('menuitem', { name: 'Activate customer' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Freeze customer' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Unfreeze customer' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Status history' })).toBeTruthy();

    // Now render as SUPER_ADMIN
    const unfreezeSpy = vi.spyOn(usersClient, 'unfreezeCustomerClient').mockResolvedValue({
      id: 'h-1',
      userId: 'u-1',
      action: 'UNFREEZE',
      actorType: 'ADMIN',
      fromStatus: null,
      toStatus: null,
      reason: 'Called the customer; phone recovered and identity confirmed',
      changedBy: 'admin-1',
      changedByEmail: 'super@sfcl.com',
      createdAt: '2026-12-02T12:00:00.000Z',
    });
    vi.spyOn(usersClient, 'fetchCustomerStatusHistoryClient').mockResolvedValue([]);

    rerender(
      <CustomerDetailView
        profile={frozenAndBlockedProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        canFreeze
        isSuperAdmin
      />,
    );

    expect(screen.getByRole('menuitem', { name: 'Activate customer' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Unfreeze customer' }));

    expect(screen.getByRole('heading', { name: 'Unfreeze customer?' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Reason/i), {
      target: { value: 'Called the customer; phone recovered and identity confirmed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Unfreeze customer' }));

    await waitFor(() => {
      expect(unfreezeSpy).toHaveBeenCalledWith('u-1', {
        reason: 'Called the customer; phone recovered and identity confirmed',
      });
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    // Unfreezing clears the Frozen badge without altering account status.
    expect(screen.queryByText('Frozen')).toBeNull();
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('allows ADMIN / SUPER_ADMIN to freeze an active customer on their behalf', async () => {
    const freezeSpy = vi.spyOn(usersClient, 'freezeCustomerClient').mockResolvedValue({
      id: 'h-freeze-1',
      userId: 'u-1',
      action: 'FREEZE',
      actorType: 'ADMIN',
      reasonCode: 'LOST_DEVICE',
      fromStatus: null,
      toStatus: null,
      reason: 'Customer called from registered number; ticket #1234',
      changedBy: 'admin-1',
      changedByEmail: 'admin@sfcl.com',
      createdAt: '2026-12-02T10:00:00.000Z',
      frozenAt: '2026-12-02T10:00:00.000Z',
    });
    vi.spyOn(usersClient, 'fetchCustomerStatusHistoryClient').mockResolvedValue([]);

    render(
      <CustomerDetailView
        profile={PROFILE}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        canFreeze
        isSuperAdmin={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Customer actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Freeze customer' }));

    expect(screen.getByRole('heading', { name: 'Freeze customer?' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Reason category/i), {
      target: { value: 'LOST_DEVICE' },
    });
    fireEvent.change(screen.getByLabelText(/^Reason \(/i), {
      target: { value: 'Customer called from registered number; ticket #1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Freeze customer' }));

    await waitFor(() => {
      expect(freezeSpy).toHaveBeenCalledWith('u-1', {
        reason_code: 'LOST_DEVICE',
        reason: 'Customer called from registered number; ticket #1234',
      });
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Frozen')).toBeTruthy();
  });

  it('shows Activate customer (and not Unfreeze) for staff-blocked unfrozen accounts and labels history by action', async () => {
    const staffBlockedProfile: CustomerProfile = {
      ...PROFILE,
      user: {
        ...PROFILE.user,
        status: 'suspended',
        rawStatus: 'BLOCKED',
        isFrozen: false,
        frozenByCustomer: false,
        frozenAt: null,
      },
    };
    vi.spyOn(usersClient, 'fetchCustomerStatusHistoryClient').mockResolvedValue([
      {
        id: 'ev-1',
        action: 'FREEZE',
        actorType: 'CUSTOMER',
        reasonCode: 'LOST_DEVICE',
        oldStatus: 'ACTIVE',
        newStatus: 'ACTIVE',
        reason: 'Phone stolen at bus stop',
        changedBy: 'ada@example.com',
        changedAt: '2026-12-02T10:00:00.000Z',
      },
      {
        id: 'ev-2',
        action: 'BLOCK',
        actorType: 'ADMIN',
        reasonCode: null,
        oldStatus: 'ACTIVE',
        newStatus: 'BLOCKED',
        reason: 'Compliance review hold',
        changedBy: 'admin@sfcl.com',
        changedAt: '2026-12-02T11:00:00.000Z',
      },
    ]);

    render(
      <CustomerDetailView
        profile={staffBlockedProfile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        canFreeze
        isSuperAdmin
      />,
    );

    expect(screen.queryByText('Frozen')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Customer actions' }));
    expect(screen.getByRole('menuitem', { name: 'Activate customer' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Freeze customer' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Unfreeze customer' })).toBeNull();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Status history' }));
    await waitFor(() => {
      expect(screen.getByText('Frozen')).toBeTruthy();
      expect(screen.getByText('Blocked')).toBeTruthy();
      expect(screen.getByText(/Lost or stolen device/)).toBeTruthy();
      expect(screen.getByText(/ada@example.com \(Customer\)/)).toBeTruthy();
    });
  });
});
