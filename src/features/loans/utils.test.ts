import { describe, expect, it } from 'vitest';
import { isLeaseLoan } from './utils';

describe('isLeaseLoan', () => {
  it('uses the category when the loan has one', () => {
    expect(isLeaseLoan({ category: 'LEASE', product: 'Lease' })).toBe(true);
    expect(isLeaseLoan({ category: 'PERSONAL', product: 'Personal' })).toBe(false);
  });

  it('falls back to the product label when there is no category', () => {
    expect(isLeaseLoan({ product: 'Lease' })).toBe(true);
    expect(isLeaseLoan({ product: 'Personal' })).toBe(false);
  });
});
