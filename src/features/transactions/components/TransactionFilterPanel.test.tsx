// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRANSACTION_FILTERS } from '../types/filters';
import { TransactionFilterPanel } from './TransactionFilterPanel';

afterEach(() => {
  cleanup();
});

describe('TransactionFilterPanel', () => {
  it('applies status filter from the panel', () => {
    const onApply = vi.fn();
    render(<TransactionFilterPanel filters={DEFAULT_TRANSACTION_FILTERS} onApply={onApply} />);

    fireEvent.click(screen.getByRole('button', { name: /Filter/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Success' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply filter' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'successful',
      }),
    );
  });
});
