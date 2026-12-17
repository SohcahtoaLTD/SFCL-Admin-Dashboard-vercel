// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as usersClient from '../actions/users.client';
import type { KycCorrectionRecord } from '../types/user';
import { KycCorrectionsModal, keepKnownCustomerNames } from './KycCorrectionsModal';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_CORRECTIONS: KycCorrectionRecord[] = [
  {
    id: 'corr-1',
    userId: 'user-1',
    customerName: 'Tunde Bakare',
    status: 'PENDING',
    previousValues: { phone: '+234 8057604751' },
    newValues: { phone: '+234 812 440 9183' },
    reason: 'Customer updated mobile number before BVN validation',
    evidenceRef: 'Ticket SUP-1301',
    requestedBy: 'staff-other',
    requestedByName: 'Samuel Okon',
    requestedByEmail: 'samuel@sfcl.com',
    reviewedBy: null,
    reviewedByEmail: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: '2026-10-21T14:00:00.000Z',
    updatedAt: '2026-10-21T14:00:00.000Z',
  },
  {
    id: 'corr-2',
    userId: 'user-2',
    customerName: 'Ogunleye Bisi',
    status: 'PENDING',
    previousValues: { address: '1 Old Road, Ikeja' },
    newValues: { address: '12 Adeola Odeku Street, Victoria Island' },
    reason: 'Customer moved house; confirmed on call',
    evidenceRef: 'Utility bill, ticket SUP-1302',
    requestedBy: 'staff-me',
    requestedByName: 'Peter Olugbenga',
    requestedByEmail: 'peter@sfcl.com',
    reviewedBy: null,
    reviewedByEmail: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: '2026-10-22T14:25:00.000Z',
    updatedAt: '2026-10-22T14:25:00.000Z',
  },
];

describe('KycCorrectionsModal', () => {
  it('hides Approve for the request maker, approves another admin request, and requires a note to reject', async () => {
    vi.spyOn(usersClient, 'fetchPendingKycCorrectionsClient').mockResolvedValue(SAMPLE_CORRECTIONS);
    const approveSpy = vi
      .spyOn(usersClient, 'approveKycCorrectionClient')
      .mockResolvedValue({ ...SAMPLE_CORRECTIONS[0], status: 'APPLIED' });
    const rejectSpy = vi
      .spyOn(usersClient, 'rejectKycCorrectionClient')
      .mockResolvedValue({ ...SAMPLE_CORRECTIONS[1], status: 'REJECTED' });
    const onCountChange = vi.fn();

    render(
      <KycCorrectionsModal
        open
        onOpenChange={vi.fn()}
        currentStaffId="staff-me"
        currentStaffEmail="peter@sfcl.com"
        canApprove
        onCountChange={onCountChange}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Tunde Bakare')).toBeTruthy();
      expect(screen.getByText('Ogunleye Bisi')).toBeTruthy();
    });

    // Only one "Approve and apply" button — hidden for corr-2 (requested by staff-me)
    expect(screen.getAllByRole('button', { name: 'Approve and apply' })).toHaveLength(1);
    expect(screen.getByText(/Requested by you — another admin must approve/i)).toBeTruthy();

    // Approve corr-1
    fireEvent.click(screen.getByRole('button', { name: 'Approve and apply' }));
    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('corr-1', undefined);
      expect(screen.queryByText('Tunde Bakare')).toBeNull();
    });

    // Withdraw own request (corr-2) requires a note
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdraw' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('withdrawing');
    });
    expect(rejectSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Withdrawal note/i), {
      target: { value: 'Customer sent a newer utility bill' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdraw' }));
    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith('corr-2', 'Customer sent a newer utility bill');
      expect(screen.getByText('All caught up')).toBeTruthy();
    });
  });

  it('keeps the customer names looked up on the server when the queue is refetched', async () => {
    const unnamed = SAMPLE_CORRECTIONS.map((item) => ({ ...item, customerName: null }));
    vi.spyOn(usersClient, 'fetchPendingKycCorrectionsClient').mockResolvedValue(unnamed);

    render(
      <KycCorrectionsModal
        open
        onOpenChange={vi.fn()}
        initialCorrections={[SAMPLE_CORRECTIONS[0]]}
        currentStaffId="staff-me"
        canApprove
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Tunde Bakare')).toBeTruthy();
      expect(screen.getByText('Customer · user-2')).toBeTruthy();
    });
  });

  it('keepKnownCustomerNames fills only missing names', () => {
    const fetched = [
      { ...SAMPLE_CORRECTIONS[0], customerName: null },
      { ...SAMPLE_CORRECTIONS[1], customerName: 'Fresh Name' },
    ];
    const result = keepKnownCustomerNames(fetched, SAMPLE_CORRECTIONS);
    expect(result.map((item) => item.customerName)).toEqual(['Tunde Bakare', 'Fresh Name']);
  });
});
