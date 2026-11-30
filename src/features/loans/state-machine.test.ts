import { describe, expect, it } from 'vitest';
import {
  canTransitionLoanStatus,
  getAllowedLoanTransitions,
  isAdminOnlyLoanTransition,
  toApiLoanStatus,
} from './state-machine';

describe('loan status state machine', () => {
  it('maps UI statuses (including legacy mock aliases) to ApiLoanStatus', () => {
    expect(toApiLoanStatus('initialized')).toBe('INITIALIZED');
    expect(toApiLoanStatus('pending')).toBe('PENDING');
    expect(toApiLoanStatus('under-review')).toBe('UNDER_REVIEW');
    expect(toApiLoanStatus('in-review')).toBe('UNDER_REVIEW');
    expect(toApiLoanStatus('approved')).toBe('APPROVED');
    expect(toApiLoanStatus('rejected')).toBe('REJECTED');
    expect(toApiLoanStatus('declined')).toBe('REJECTED');
    expect(toApiLoanStatus('disbursed')).toBe('DISBURSED');
    expect(toApiLoanStatus('active')).toBe('DISBURSED');
    expect(toApiLoanStatus('closed')).toBe('CLOSED');
    expect(toApiLoanStatus('repay')).toBe('CLOSED');
    expect(toApiLoanStatus('defaulted')).toBe('DEFAULTED');
    expect(toApiLoanStatus('withdrawn')).toBe('WITHDRAWN');
  });

  it('returns allowed transitions per backend state-machine.ts', () => {
    expect(getAllowedLoanTransitions('INITIALIZED')).toEqual(['PENDING', 'WITHDRAWN']);
    expect(getAllowedLoanTransitions('PENDING')).toEqual(['UNDER_REVIEW', 'REJECTED', 'WITHDRAWN']);
    expect(getAllowedLoanTransitions('UNDER_REVIEW')).toEqual(['APPROVED', 'REJECTED', 'WITHDRAWN']);
    expect(getAllowedLoanTransitions('APPROVED')).toEqual(['DISBURSED', 'REJECTED']);
    expect(getAllowedLoanTransitions('DISBURSED')).toEqual(['CLOSED', 'DEFAULTED']);
    expect(getAllowedLoanTransitions('DEFAULTED')).toEqual(['UNDER_REVIEW']);
    expect(getAllowedLoanTransitions('REJECTED')).toEqual([]);
    expect(getAllowedLoanTransitions('CLOSED')).toEqual([]);
    expect(getAllowedLoanTransitions('WITHDRAWN')).toEqual([]);
  });

  it('validates permitted and disallowed transitions', () => {
    expect(canTransitionLoanStatus('in-review', 'APPROVED')).toBe(true);
    expect(canTransitionLoanStatus('pending', 'APPROVED')).toBe(false);
    expect(canTransitionLoanStatus('approved', 'REJECTED')).toBe(true);
    expect(canTransitionLoanStatus('closed', 'UNDER_REVIEW')).toBe(false);
  });

  it('flags DEFAULTED -> UNDER_REVIEW as admin-only', () => {
    expect(isAdminOnlyLoanTransition('defaulted', 'UNDER_REVIEW')).toBe(true);
    expect(isAdminOnlyLoanTransition('pending', 'UNDER_REVIEW')).toBe(false);
  });
});
