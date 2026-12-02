// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FilterPanel,
  FilterTextField,
  FilterTriggerButton,
} from '@/components/ui/filter-panel';
import { matchesDateRangeFilter, validateCustomDateRange } from '@/lib/filters';

afterEach(() => {
  cleanup();
});

describe('FilterTriggerButton & FilterPanel', () => {
  it('renders active styling and count badge when activeCount > 0', () => {
    render(<FilterTriggerButton activeCount={3} />);
    const button = screen.getByRole('button', { name: /Filter/i });
    expect(button.className).toContain('border-primary-500');
    const badge = button.querySelector('[data-slot="filter-count-badge"]');
    expect(badge?.textContent).toBe('3');
  });

  it('applies consistent min-height and currency prefix inside FilterPanel', () => {
    render(
      <FilterPanel
        title="Filter test"
        open
        onOpenChange={vi.fn()}
        onReset={vi.fn()}
        onApply={vi.fn()}
        trigger={<FilterTriggerButton open />}
      >
        <FilterTextField
          label="Min amount (₦)"
          prefix="₦"
          placeholder="0.00"
          value=""
          onChange={vi.fn()}
        />
      </FilterPanel>,
    );

    const heading = screen.getByRole('heading', { name: 'Filter test' });
    const dialog = heading.closest('[data-mobile-sheet]');
    expect(dialog?.className).toContain('min-h-[min(420px,85dvh)]');
    expect(dialog?.className).toContain(
      'md:min-h-[min(460px,var(--radix-popover-content-available-height))]',
    );
    expect(screen.getByPlaceholderText('0.00')).toBeTruthy();
  });
});

describe('filter utilities', () => {
  it('validates custom date ranges and parses display dates', () => {
    expect(validateCustomDateRange({ dateRange: 'all', dateFrom: '', dateTo: '' })).toBeNull();
    expect(validateCustomDateRange({ dateRange: 'custom', dateFrom: '', dateTo: '' })).toBe(
      'Choose both a From and To date.',
    );
    expect(
      validateCustomDateRange({ dateRange: 'custom', dateFrom: '2026-10-25', dateTo: '2026-10-20' }),
    ).toBe('From date cannot be after To date.');

    expect(
      matchesDateRangeFilter('22 Oct 2026', {
        dateRange: 'custom',
        dateFrom: '2026-10-20',
        dateTo: '2026-10-25',
      }),
    ).toBe(true);
    expect(
      matchesDateRangeFilter('10 Oct 2026', {
        dateRange: 'custom',
        dateFrom: '2026-10-20',
        dateTo: '2026-10-25',
      }),
    ).toBe(false);
  });
});
