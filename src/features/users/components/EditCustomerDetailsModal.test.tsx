// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditCustomerDetailsModal } from './EditCustomerDetailsModal';

afterEach(cleanup);

describe('EditCustomerDetailsModal', () => {
  it('validates reason and evidence, keeps NIN/BVN read-only, and sends changed values for approval', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();

    render(
      <EditCustomerDetailsModal
        open
        onOpenChange={onOpenChange}
        defaultValues={{
          firstName: 'Peter',
          lastName: 'Olugbenga',
          otherName: 'Olasunkanmi',
          phone: '07055630810',
          residentialAddress: '14 Admiralty Way, Lekki Phase 1, Lagos',
          nin: '12345678901',
          bvn: '*******2222',
        }}
        onSave={onSave}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Edit customer details' })).toBeTruthy();

    const addressInput = screen.getByLabelText(/Residential Address/i) as HTMLInputElement;
    const ninInput = screen.getByLabelText(/National ID \(NIN\)/i) as HTMLInputElement;
    const bvnInput = screen.getByLabelText(/Bank Verification Number \(BVN\)/i) as HTMLInputElement;
    expect(addressInput.readOnly).toBe(false);
    expect(ninInput.readOnly).toBe(true);
    expect(bvnInput.readOnly).toBe(true);
    expect(bvnInput.value).toBe('*******2222');

    // Submit without reason/evidence triggers validation
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => {
      expect(screen.getByText('Evidence reference is required')).toBeTruthy();
      expect(screen.getByText('Reason must be at least 10 characters')).toBeTruthy();
    });
    expect(onSave).not.toHaveBeenCalled();

    // Update First Name, Phone Number, Address, Reason, and Evidence Reference
    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Taofeek' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '08012345678' } });
    fireEvent.change(screen.getByLabelText(/Evidence Reference/i), {
      target: { value: 'Utility bill, ticket SUP-1301' },
    });
    fireEvent.change(screen.getByLabelText(/Reason for correction/i), {
      target: { value: 'Customer confirmed corrected spelling on call' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Taofeek',
          lastName: 'Olugbenga',
          otherName: 'Olasunkanmi',
          phone: '08012345678',
          reason: 'Customer confirmed corrected spelling on call',
          evidenceRef: 'Utility bill, ticket SUP-1301',
        }),
      );
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('locks identity fields when BVN is validated while keeping Residential Address editable', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <EditCustomerDetailsModal
        open
        onOpenChange={vi.fn()}
        identityFieldsLocked
        defaultValues={{
          firstName: 'Peter',
          lastName: 'Olugbenga',
          phone: '07055630810',
          residentialAddress: '1 Old Road, Ikeja',
        }}
        onSave={onSave}
      />,
    );

    expect((screen.getByLabelText(/First Name/i) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText(/Phone Number/i) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText(/Residential Address/i) as HTMLInputElement).disabled).toBe(
      false,
    );

    fireEvent.change(screen.getByLabelText(/Residential Address/i), {
      target: { value: '12 Adeola Odeku Street, Victoria Island' },
    });
    fireEvent.change(screen.getByLabelText(/Evidence Reference/i), {
      target: { value: 'Utility bill, ticket SUP-1301' },
    });
    fireEvent.change(screen.getByLabelText(/Reason for correction/i), {
      target: { value: 'Customer moved house and provided utility bill' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          residentialAddress: '12 Adeola Odeku Street, Victoria Island',
        }),
      );
    });
  });

  it('closes when Cancel is clicked', () => {
    const onOpenChange = vi.fn();

    render(<EditCustomerDetailsModal open onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
