// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ActivateCustomerModal,
  DeactivateCustomerModal,
  FreezeCustomerModal,
  UnfreezeCustomerModal,
} from './CustomerStatusConfirmModal';

afterEach(cleanup);

describe('CustomerStatusConfirmModal', () => {
  it('renders DeactivateCustomerModal with confirmation layout and destructive button', () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <DeactivateCustomerModal
        open
        onOpenChange={onOpenChange}
        customerName="EMILOLA MOLAJOYE"
        reason="Customer reported a lost phone; ticket #1234"
        onReasonChange={vi.fn()}
        error={null}
        submitting={false}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Deactivate customer?' })).toBeTruthy();
    expect(
      screen.getByText(
        "This will block EMILOLA MOLAJOYE's account and sign them out on all devices immediately.",
      ),
    ).toBeTruthy();

    const confirmButton = screen.getByRole('button', { name: 'Deactivate customer' });
    expect(confirmButton.getAttribute('data-variant')).toBe('destructive');

    const cancelButton = screen.getByRole('button', { name: 'Cancel' });
    expect(cancelButton.getAttribute('data-variant')).toBe('white');

    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(cancelButton);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders ActivateCustomerModal with confirmation layout and orange primary button', () => {
    const onConfirm = vi.fn();

    render(
      <ActivateCustomerModal
        open
        onOpenChange={vi.fn()}
        customerName="EMILOLA MOLAJOYE"
        reason="Verified customer identity by phone; lifting freeze."
        onReasonChange={vi.fn()}
        error={null}
        submitting={false}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Activate customer?' })).toBeTruthy();
    expect(
      screen.getByText(
        "This will restore EMILOLA MOLAJOYE's account to active so they can sign in again.",
      ),
    ).toBeTruthy();

    const confirmButton = screen.getByRole('button', { name: 'Activate customer' });
    expect(confirmButton.getAttribute('data-variant')).toBe('primary');

    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('focuses the reason textarea when submitting an invalid reason and exposes error alert', () => {
    const onConfirm = vi.fn();

    render(
      <DeactivateCustomerModal
        open
        onOpenChange={vi.fn()}
        customerName="EMILOLA MOLAJOYE"
        reason="short"
        onReasonChange={vi.fn()}
        error="Reason must be between 10 and 1000 characters."
        submitting={false}
        onConfirm={onConfirm}
      />,
    );

    const textarea = screen.getByLabelText(/Reason/i);
    expect(textarea.getAttribute('aria-invalid')).toBe('true');

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Reason must be between 10 and 1000 characters.');
    expect(textarea.getAttribute('aria-describedby')).toBe(alert.id);

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate customer' }));
    expect(document.activeElement).toBe(textarea);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('disables actions and prevents closing while submitting', () => {
    const onOpenChange = vi.fn();

    render(
      <ActivateCustomerModal
        open
        onOpenChange={onOpenChange}
        customerName="EMILOLA MOLAJOYE"
        reason="Verified customer identity by phone; lifting freeze."
        onReasonChange={vi.fn()}
        error={null}
        submitting
        onConfirm={vi.fn()}
      />,
    );

    const submitButton = screen.getByRole('button', { name: 'Activating…' });
    const cancelButton = screen.getByRole('button', { name: 'Cancel' });
    const textarea = screen.getByLabelText(/Reason/i);

    expect(submitButton.hasAttribute('disabled')).toBe(true);
    expect(submitButton.getAttribute('aria-busy')).toBe('true');
    expect(cancelButton.hasAttribute('disabled')).toBe(true);
    expect(textarea.hasAttribute('disabled')).toBe(true);

    fireEvent.click(cancelButton);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders UnfreezeCustomerModal with confirmation layout and orange primary button', () => {
    const onConfirm = vi.fn();

    render(
      <UnfreezeCustomerModal
        open
        onOpenChange={vi.fn()}
        customerName="EMILOLA MOLAJOYE"
        reason="Called the customer; phone recovered and identity confirmed"
        onReasonChange={vi.fn()}
        error={null}
        submitting={false}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Unfreeze customer?' })).toBeTruthy();
    expect(
      screen.getByText(
        "This will lift EMILOLA MOLAJOYE's account freeze so transfers, withdrawals, and new applications are available again. Their account status will not change.",
      ),
    ).toBeTruthy();

    const confirmButton = screen.getByRole('button', { name: 'Unfreeze customer' });
    expect(confirmButton.getAttribute('data-variant')).toBe('primary');

    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders FreezeCustomerModal with quick-select reason chips, counter, and destructive button', () => {
    const onConfirm = vi.fn();
    const onReasonCodeChange = vi.fn();
    const onReasonChange = vi.fn();

    render(
      <FreezeCustomerModal
        open
        onOpenChange={vi.fn()}
        customerName="EMILOLA MOLAJOYE"
        reasonCode="SUSPECTED_FRAUD"
        onReasonCodeChange={onReasonCodeChange}
        reason=""
        onReasonChange={onReasonChange}
        error={null}
        submitting={false}
        onConfirm={onConfirm}
      />,
    );

    expect(
      screen.getByRole('heading', { name: "Freeze EMILOLA MOLAJOYE's account?" }),
    ).toBeTruthy();
    expect(screen.getByText('0/500')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reported lost or stolen phone' }));
    expect(onReasonCodeChange).toHaveBeenCalledWith('LOST_DEVICE');
    expect(onReasonChange).toHaveBeenCalledWith('Reported lost or stolen phone');

    const confirmButton = screen.getByRole('button', { name: 'Freeze account' });
    expect(confirmButton.getAttribute('data-variant')).toBe('destructive');
    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
