// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOAN_ADVANCED_FILTERS } from '../hooks/useLoansTable';
import { LoansFilterPanel } from './LoansFilterPanel';

afterEach(() => {
  cleanup();
});

describe('LoansFilterPanel', () => {
  it('applies product, amount, and status filters', () => {
    const onApply = vi.fn();
    render(
      <LoansFilterPanel
        filters={{ ...DEFAULT_LOAN_ADVANCED_FILTERS, category: 'all', status: 'all' }}
        onApply={onApply}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Filter/i }));
    fireEvent.change(screen.getByLabelText('Min amount (₦)'), { target: { value: '100000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Business loans' }));
    fireEvent.click(screen.getByRole('button', { name: 'Active' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply filter' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        minAmount: '100000',
        category: 'BUSINESS',
        status: 'DISBURSED',
      }),
    );
  });
});
