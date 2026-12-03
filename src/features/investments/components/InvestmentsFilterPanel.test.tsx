// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Investment } from '../types/investment';
import { filterInvestments } from '../utils';
import { DEFAULT_INVESTMENT_FILTERS, InvestmentsFilterPanel } from './InvestmentsFilterPanel';

afterEach(() => {
  cleanup();
});

describe('InvestmentsFilterPanel', () => {
  it('applies product and tenor filters and filters investments accordingly', () => {
    const onApply = vi.fn();
    render(<InvestmentsFilterPanel filters={DEFAULT_INVESTMENT_FILTERS} onApply={onApply} />);

    fireEvent.click(screen.getByRole('button', { name: /Filter/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Wise' }));
    fireEvent.click(screen.getByRole('button', { name: '180 days' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply filter' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        product: 'Save Wise',
        tenor: '180',
      }),
    );

    const sampleInvestments: Investment[] = [
      {
        id: 'inv-1',
        userId: 'u-1',
        customerName: 'Ada Obi',
        customerEmail: 'ada@example.com',
        reference: 'REF-1',
        product: 'Save Wise',
        currency: 'NGN',
        amount: 500_000,
        accruedInterest: 10_000,
        totalBalance: 510_000,
        rate: '15% p.a.',
        annualRatePct: 15,
        tenorName: '180 days',
        tenorDays: 180,
        startDate: '22 Oct 2026',
        maturity: '20 Apr 2027',
        status: 'running',
        apiStatus: 'RUNNING',
      },
      {
        id: 'inv-2',
        userId: 'u-2',
        customerName: 'Bola Ade',
        customerEmail: 'bola@example.com',
        reference: 'REF-2',
        product: 'Save My Rent',
        currency: 'NGN',
        amount: 250_000,
        accruedInterest: 5_000,
        totalBalance: 255_000,
        rate: '14% p.a.',
        annualRatePct: 14,
        tenorName: '90 days',
        tenorDays: 90,
        startDate: '22 Oct 2026',
        maturity: '20 Jan 2027',
        status: 'running',
        apiStatus: 'RUNNING',
      },
    ];

    const filtered = filterInvestments(sampleInvestments, {
      statusBucket: 'all',
      product: 'all',
      search: '',
      filters: { ...DEFAULT_INVESTMENT_FILTERS, product: 'Save Wise', tenor: '180' },
    });
    expect(filtered.map((item) => item.id)).toEqual(['inv-1']);
  });
});
