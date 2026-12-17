import { describe, expect, it } from 'vitest';
import {
  buildClosureTimeline,
  buildDeclineNote,
  formatClosureReference,
  getDisplayedChecks,
  parseAccountClosureResponse,
  parseAccountClosuresListResponse,
  validateDecline,
  validateRecommendNote,
} from './mappers';

const listPayload = {
  success: true,
  data: {
    success: true,
    data: [
      {
        id: '6f1c2a9e-3b7d-4e2a-9c1f-2d8e5a7b4c10',
        user_id: '85390dc2-669a-4662-825c-d88c28ddee2a',
        status: 'PENDING',
        reason: 'I no longer use the app',
        recommended_by: null,
        recommended_by_email: null,
        recommended_at: null,
        recommend_note: null,
        decided_by: null,
        decided_by_email: null,
        decided_at: null,
        decision_note: null,
        checks: null,
        created_at: '2026-12-17T09:12:45.120Z',
        updated_at: '2026-12-17T09:12:45.120Z',
      },
      { id: 'broken', status: 'UNKNOWN' },
    ],
  },
  meta: { timestamp: '2026-12-17T09:20:00.000Z', statusCode: 200 },
};

const detailPayload = {
  success: true,
  data: {
    success: true,
    data: {
      ...listPayload.data.data[0],
      checks_now: [
        { check: 'loans', ok: true, detail: 'No open loans' },
        { check: 'balance', ok: false, detail: '******4821: balance is not zero' },
      ],
      can_close_now: false,
    },
  },
};

describe('parseAccountClosuresListResponse', () => {
  it('unwraps the double envelope and drops malformed rows', () => {
    const records = parseAccountClosuresListResponse(listPayload);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      userId: '85390dc2-669a-4662-825c-d88c28ddee2a',
      status: 'PENDING',
      reason: 'I no longer use the app',
      checks: null,
      checksNow: null,
      canCloseNow: null,
    });
  });

  it('throws when the payload has no list', () => {
    expect(() => parseAccountClosuresListResponse({ success: true, data: {} })).toThrow();
  });
});

describe('parseAccountClosureResponse', () => {
  it('reads live checks and can_close_now', () => {
    const record = parseAccountClosureResponse(detailPayload);
    expect(record.canCloseNow).toBe(false);
    expect(record.checksNow).toEqual([
      { check: 'loans', ok: true, detail: 'No open loans' },
      { check: 'balance', ok: false, detail: '******4821: balance is not zero' },
    ]);
  });

  it('shows failing checks first', () => {
    const checks = getDisplayedChecks(parseAccountClosureResponse(detailPayload));
    expect(checks.map((check) => check.check)).toEqual(['balance', 'loans']);
  });

  it('reads the approval reminder', () => {
    const record = parseAccountClosureResponse({
      data: {
        data: {
          ...listPayload.data.data[0],
          status: 'APPROVED',
          reminder: 'Operations must also close the account in BankOne.',
        },
      },
    });
    expect(record.reminder).toBe('Operations must also close the account in BankOne.');
  });
});

describe('formatClosureReference', () => {
  it('builds a short reference from the UUID', () => {
    expect(formatClosureReference('6f1c2a9e-3b7d-4e2a-9c1f-2d8e5a7b4c10')).toBe('DEL-6F1C2A');
  });
});

describe('buildClosureTimeline', () => {
  const base = parseAccountClosuresListResponse(listPayload)[0];

  it('marks review as current for a pending request', () => {
    expect(buildClosureTimeline(base).map((step) => step.state)).toEqual([
      'done',
      'current',
      'upcoming',
    ]);
  });

  it('shows who recommended a request and waits for approval', () => {
    const steps = buildClosureTimeline({
      ...base,
      status: 'RECOMMENDED',
      recommendedByEmail: 'reviewer@example.com',
      recommendedAt: '2026-12-17T09:25:00.000Z',
    });
    expect(steps[1]).toMatchObject({ title: 'Recommended', state: 'done' });
    expect(steps[1].description).toContain('reviewer@example.com');
    expect(steps[2].state).toBe('current');
  });

  it('marks the review step declined when declined before a recommendation', () => {
    const steps = buildClosureTimeline({
      ...base,
      status: 'DECLINED',
      decidedByEmail: 'reviewer@example.com',
      decidedAt: '2026-12-17T09:25:00.000Z',
    });
    expect(steps[1].state).toBe('declined');
    expect(steps[2].state).toBe('upcoming');
  });
});

describe('decline note', () => {
  it('uses the reason alone when there is no message', () => {
    expect(buildDeclineNote('Has a running loan', '  ')).toBe('Has a running loan');
  });

  it('adds the message after the reason', () => {
    expect(buildDeclineNote('Has a running loan', 'Repay it first')).toBe(
      'Has a running loan. Repay it first',
    );
  });

  it('requires a reason, and a message for "Something else"', () => {
    expect(validateDecline(null, '')).toBe('Choose a reason.');
    expect(validateDecline('Something else', '')).not.toBeNull();
    expect(validateDecline('Something else', 'Duplicate request')).toBeNull();
    expect(validateDecline('Has a running loan', '')).toBeNull();
    expect(validateDecline('Has a running loan', 'x'.repeat(501))).not.toBeNull();
  });
});

describe('validateRecommendNote', () => {
  it('needs 10 to 1000 characters', () => {
    expect(validateRecommendNote('too short')).not.toBeNull();
    expect(validateRecommendNote('Called them on their number')).toBeNull();
    expect(validateRecommendNote('x'.repeat(1001))).not.toBeNull();
  });
});
