import { describe, expect, it } from 'vitest';
import { getClosureActions } from './closure-actions';
import type { AccountClosureRecord } from './types/account-closure';

function record(overrides: Partial<AccountClosureRecord> = {}): AccountClosureRecord {
  return {
    id: '6f1c2a9e-3b7d-4e2a-9c1f-2d8e5a7b4c10',
    userId: '85390dc2-669a-4662-825c-d88c28ddee2a',
    status: 'PENDING',
    reason: null,
    recommendedBy: null,
    recommendedByEmail: null,
    recommendedAt: null,
    recommendNote: null,
    decidedBy: null,
    decidedByEmail: null,
    decidedAt: null,
    decisionNote: null,
    checks: null,
    checksNow: null,
    canCloseNow: true,
    reminder: null,
    createdAt: '2026-12-17T09:12:45.120Z',
    updatedAt: '2026-12-17T09:12:45.120Z',
    ...overrides,
  };
}

const reviewer = { canReview: true, canApprove: false, staffEmail: 'reviewer@example.com' };
const approver = { canReview: false, canApprove: true, staffEmail: 'approver@example.com' };

describe('getClosureActions', () => {
  it('lets a reviewer recommend a pending request when every check passes', () => {
    const actions = getClosureActions(record(), reviewer);
    expect(actions).toMatchObject({ primary: 'recommend', primaryEnabled: true, canDecline: true });
  });

  it('disables recommend when a live check fails', () => {
    const actions = getClosureActions(record({ canCloseNow: false }), reviewer);
    expect(actions.primary).toBe('recommend');
    expect(actions.primaryEnabled).toBe(false);
    expect(actions.hint).toMatch(/checks didn’t pass/);
  });

  it('offers an approver only decline on a pending request', () => {
    const actions = getClosureActions(record(), approver);
    expect(actions.primary).toBeNull();
    expect(actions.canDecline).toBe(true);
  });

  it('lets a different admin approve a recommended request', () => {
    const actions = getClosureActions(
      record({ status: 'RECOMMENDED', recommendedByEmail: 'reviewer@example.com' }),
      approver,
    );
    expect(actions).toMatchObject({ primary: 'approve', primaryEnabled: true });
  });

  it('blocks approving your own recommendation, even with both permissions', () => {
    const superAdmin = { canReview: true, canApprove: true, staffEmail: 'Reviewer@Example.com' };
    const actions = getClosureActions(
      record({ status: 'RECOMMENDED', recommendedByEmail: 'reviewer@example.com' }),
      superAdmin,
    );
    expect(actions.primary).toBe('approve');
    expect(actions.primaryEnabled).toBe(false);
    expect(actions.isOwnRecommendation).toBe(true);
    expect(actions.canDecline).toBe(true);
  });

  it('matches your own recommendation by staff id too', () => {
    const actions = getClosureActions(record({ status: 'RECOMMENDED', recommendedBy: 'staff-1' }), {
      canReview: false,
      canApprove: true,
      staffId: 'staff-1',
    });
    expect(actions.primaryEnabled).toBe(false);
  });

  it('offers no actions on a decided request', () => {
    for (const status of ['APPROVED', 'DECLINED'] as const) {
      const actions = getClosureActions(record({ status, canCloseNow: null }), {
        canReview: true,
        canApprove: true,
      });
      expect(actions).toMatchObject({ primary: null, canDecline: false });
    }
  });
});
