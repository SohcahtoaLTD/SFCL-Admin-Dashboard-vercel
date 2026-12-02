import { describe, expect, it } from 'vitest';
import {
  buildSupportQueueQueryString,
  parseSupportDetailResponse,
  parseSupportQueueResponse,
  readSupportErrorMessage,
  validateSupportNote,
} from './mappers';

describe('support mappers', () => {
  it('builds support queue query string with optional filters', () => {
    expect(buildSupportQueueQueryString()).toBe('page=1&per_page=20');
    expect(
      buildSupportQueueQueryString({
        status: 'in_progress',
        category: 'LOANS',
        user_id: 'cust-1',
        page: 2,
        per_page: 50,
      }),
    ).toBe('page=2&per_page=50&status=in_progress&category=LOANS&user_id=cust-1');
  });

  it('parses GET /api/user/admin/support-requests queue payload', () => {
    const parsed = parseSupportQueueResponse({
      success: true,
      data: {
        items: [
          {
            id: 'req-1',
            reference: '#SR-204815',
            category: 'TRANSACTION',
            subject: 'Transfer not received',
            status: 'in_progress',
            created_at: '2026-11-30T09:00:00.000Z',
            updated_at: '2026-11-30T09:15:00.000Z',
            closed_at: null,
            transaction_id: 'txn-1',
            loan_id: null,
            investment_id: null,
            customer: {
              id: 'cust-1',
              first_name: 'Tunde',
              last_name: 'Bakare',
              email: 'tunde@example.com',
              phone: '08012345678',
              customer_reference: 'SFCL-001',
            },
          },
        ],
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
      },
    });

    expect(parsed.total).toBe(1);
    expect(parsed.items[0]).toMatchObject({
      id: 'req-1',
      reference: '#SR-204815',
      category: 'TRANSACTION',
      status: 'in_progress',
      customer: {
        id: 'cust-1',
        name: 'Tunde Bakare',
        email: 'tunde@example.com',
      },
    });
  });

  it('parses GET /api/user/admin/support-requests/:id detail payload', () => {
    const detail = parseSupportDetailResponse({
      success: true,
      data: {
        id: 'req-1',
        reference: '#SR-204815',
        category: 'TRANSACTION',
        subject: 'Transfer not received',
        description: 'I sent ₦20,000 yesterday.',
        status: 'resolved',
        resolution_note: 'Reversed to account.',
        resolved_by: 'Ops Admin',
        created_at: '2026-11-30T09:00:00.000Z',
        updated_at: '2026-11-30T10:00:00.000Z',
        closed_at: '2026-11-30T10:00:00.000Z',
        customer: { id: 'cust-1', first_name: 'Tunde', last_name: 'Bakare', email: 't@e.com' },
        history: [
          {
            id: 'h-1',
            action: 'RESOLVED',
            note: 'Reversed to account.',
            actor: { first_name: 'Ops', last_name: 'Admin' },
            created_at: '2026-11-30T10:00:00.000Z',
          },
        ],
      },
    });

    expect(detail.description).toBe('I sent ₦20,000 yesterday.');
    expect(detail.resolutionNote).toBe('Reversed to account.');
    expect(detail.history).toHaveLength(1);
    expect(detail.history[0]?.actor).toBe('Ops Admin');
  });
});

describe('validateSupportNote', () => {
  it('requires 5–2000 characters to resolve or add an internal note, like the API', () => {
    expect(validateSupportNote('RESOLVE', 'Done')).toBe(
      'Resolution note must be between 5 and 2000 characters.',
    );
    expect(validateSupportNote('NOTE', 'ok')).toBe(
      'Internal note must be between 5 and 2000 characters.',
    );
    expect(validateSupportNote('NOTE', '   ')).toBe(
      'Internal note must be between 5 and 2000 characters.',
    );
    expect(validateSupportNote('RESOLVE', 'Refunded on 30 Nov')).toBeNull();
    expect(validateSupportNote('NOTE', 'x'.repeat(2001))).not.toBeNull();
  });

  it('lets a reopen go without a note, but checks one that is given', () => {
    expect(validateSupportNote('REOPEN', '')).toBeNull();
    expect(validateSupportNote('REOPEN', 'oops')).toBe(
      'Reopen note must be between 5 and 2000 characters.',
    );
    expect(validateSupportNote('REOPEN', 'Customer replied')).toBeNull();
  });
});

describe('readSupportErrorMessage', () => {
  it('reads a plain message, a validation list, or a wrapped error', () => {
    expect(readSupportErrorMessage({ message: 'Already resolved' })).toBe('Already resolved');
    expect(
      readSupportErrorMessage({ statusCode: 400, message: ['note must be at least 5 characters'] }),
    ).toBe('note must be at least 5 characters');
    expect(readSupportErrorMessage({ success: false, error: { message: 'Not allowed' } })).toBe(
      'Not allowed',
    );
    expect(readSupportErrorMessage({ message: [] })).toBeNull();
    expect(readSupportErrorMessage('nope')).toBeNull();
  });
});
