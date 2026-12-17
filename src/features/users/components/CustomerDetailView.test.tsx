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
    tier: 'Tier 2',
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

function openActionsMenu() {
  const trigger = screen.getByRole('button', { name: 'Customer actions' });
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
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

  it('shows independent Frozen and status badges, exposes top-bar Unfreeze account to ADMIN and SUPER_ADMIN (not STAFF), and preserves status on unfreeze', async () => {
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
        canFreeze={false}
        isSuperAdmin={false}
      />,
    );

    expect(screen.getByText('Inactive')).toBeTruthy();
    expect(screen.getByText('Frozen')).toBeTruthy();
    expect(
      screen.getByText("This account is deactivated. The customer can't sign in or transact."),
    ).toBeTruthy();
    expect(screen.getByText('Account frozen')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Unfreeze account' })).toBeNull();

    openActionsMenu();
    expect(screen.queryByRole('menuitem', { name: /Edit details/i })).toBeNull();
    expect(screen.getByRole('menuitem', { name: /KYC documents/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Activate user/i })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Freeze account/i })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Unfreeze account/i })).toBeNull();
    expect(screen.getByRole('menuitem', { name: /Status history/i })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    // Now render as ADMIN (canFreeze=true, isSuperAdmin=false)
    const unfreezeSpy = vi.spyOn(usersClient, 'unfreezeCustomerClient').mockResolvedValue({
      id: 'h-1',
      userId: 'u-1',
      action: 'UNFREEZE',
      actorType: 'ADMIN',
      fromStatus: null,
      toStatus: null,
      reason: 'Called the customer; phone recovered and identity confirmed',
      changedBy: 'admin-1',
      changedByEmail: 'admin@sfcl.com',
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
        isSuperAdmin={false}
      />,
    );

    // Top-bar Unfreeze account button is visible for ADMIN as well as SUPER_ADMIN
    fireEvent.click(screen.getByRole('button', { name: 'Unfreeze account' }));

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

    // Unfreezing clears the Frozen badge and top-bar button without altering account status.
    expect(screen.queryByText('Frozen')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unfreeze account' })).toBeNull();
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('allows ADMIN / SUPER_ADMIN to freeze an active customer using reason chips', async () => {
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

    openActionsMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Freeze account/i }));

    expect(screen.getByRole('heading', { name: "Freeze Ada Obi's account?" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reported lost or stolen phone' }));
    fireEvent.change(screen.getByLabelText(/Reason for freezing account/i), {
      target: { value: 'Customer called from registered number; ticket #1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Freeze account' }));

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

  it('opens Edit customer details and submits a KYC correction request via POST /api/user/admin/kyc-corrections/users/:id, then lists it in Correction history', async () => {
    const requestSpy = vi.spyOn(usersClient, 'requestKycCorrectionClient').mockResolvedValue({
      id: 'corr-99',
      userId: 'u-1',
      customerName: 'Ada Obi',
      status: 'PENDING',
      previousValues: { address: '12 Broad Street, Lagos' },
      newValues: { address: '12 Adeola Odeku Street, Victoria Island' },
      reason: 'Customer moved house; confirmed on call',
      evidenceRef: 'Utility bill, ticket SUP-1301',
      requestedBy: 'staff-1',
      requestedByEmail: 'admin@sfcl.com',
      reviewedBy: null,
      reviewedByEmail: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: '2026-12-07T10:00:00.000Z',
      updatedAt: '2026-12-07T10:00:00.000Z',
    });

    render(
      <CustomerDetailView
        profile={PROFILE}
        transactions={[]}
        investments={[]}
        loans={[]}
        canChangeStatus
        canFreeze
        canRequestKycCorrection
        currentStaffId="staff-1"
      />,
    );

    openActionsMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Edit details/i }));
    expect(screen.getByRole('heading', { name: 'Edit customer details' })).toBeTruthy();

    // BVN is verified on PROFILE, so identity fields are locked while address is editable
    expect((screen.getByLabelText(/First Name/i) as HTMLInputElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Residential Address/i), {
      target: { value: '12 Adeola Odeku Street, Victoria Island' },
    });
    fireEvent.change(screen.getByLabelText(/Evidence Reference/i), {
      target: { value: 'Utility bill, ticket SUP-1301' },
    });
    fireEvent.change(screen.getByLabelText(/Reason for correction/i), {
      target: { value: 'Customer moved house; confirmed on call' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith('u-1', {
        address: '12 Adeola Odeku Street, Victoria Island',
        reason: 'Customer moved house; confirmed on call',
        evidence_ref: 'Utility bill, ticket SUP-1301',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Correction history/i }));
    await waitFor(() => {
      expect(screen.getByText('12 Adeola Odeku Street, Victoria Island')).toBeTruthy();
      expect(screen.getByText(/Requested by you/i)).toBeTruthy();
    });

    openActionsMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /KYC documents/i }));
    expect(screen.getByRole('heading', { name: 'KYC documents · Ada Obi' })).toBeTruthy();
  });

  it('shows Activate user (and not Unfreeze) for staff-blocked unfrozen accounts and labels history by action', async () => {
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
    openActionsMenu();
    expect(screen.getByRole('menuitem', { name: /Activate user/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Freeze account/i })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Unfreeze account/i })).toBeNull();

    fireEvent.click(screen.getByRole('menuitem', { name: /Status history/i }));
    await waitFor(() => {
      expect(screen.getByText('Frozen')).toBeTruthy();
      expect(screen.getByText('Blocked')).toBeTruthy();
      expect(screen.getByText(/Lost or stolen device/)).toBeTruthy();
      expect(screen.getByText(/ada@example.com \(Customer\)/)).toBeTruthy();
    });
  });

  it('fills the edit form from the stored name parts, not by splitting the display name', () => {
    const profile: CustomerProfile = {
      ...PROFILE,
      bvnVerified: false,
      user: {
        ...PROFILE.user,
        name: 'Mary Van Dyke',
        firstName: 'Mary',
        otherNames: '',
        lastName: 'Van Dyke',
        tier: 'Tier 0',
      },
    };
    vi.spyOn(usersClient, 'fetchCustomerStatusHistoryClient').mockResolvedValue([]);

    render(
      <CustomerDetailView
        profile={profile}
        transactions={[]}
        investments={[]}
        loans={[]}
        canRequestKycCorrection
      />,
    );

    openActionsMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Edit details/i }));
    expect((screen.getByLabelText(/First Name/i) as HTMLInputElement).value).toBe('Mary');
    expect((screen.getByLabelText(/Last Name/i) as HTMLInputElement).value).toBe('Van Dyke');
  });
});
