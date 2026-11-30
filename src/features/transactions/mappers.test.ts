import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TRANSACTIONS_PER_PAGE,
  buildTransactionQueryString,
  dateRangeToApiDates,
  mapTransactionDto,
  normalizeTransactionStatus,
  parseTransactionsResponse,
} from './mappers';
import { buildServerParams } from './hooks/useTransactionsTable';
import { DEFAULT_TRANSACTION_FILTERS } from './types/filters';
import type { TransactionDto } from './types/transaction';

const SAMPLE_DTO: TransactionDto = {
  id: 'c1f7b0e1-7489-4fa2-938b-111111111111',
  user_id: '48a57318-e01a-4594-a42b-222222222222',
  txn_ref: 'TXN_1794834995273',
  amount: 25000,
  transaction_type: 'CREDIT',
  transaction_status: 'SUCCESSFUL',
  recipient_Name: 'Joshua Peter',
  recipient_account: '0123456789',
  createdAt: '2026-11-17T09:15:30.000Z',
  updatedAt: '2026-11-17T09:15:31.000Z',
};

describe('transactions mappers', () => {
  it('normalizes backend transaction statuses', () => {
    expect(normalizeTransactionStatus('SUCCESSFUL')).toBe('successful');
    expect(normalizeTransactionStatus('FAILED')).toBe('failed');
    expect(normalizeTransactionStatus('PENDING')).toBe('pending');
    expect(normalizeTransactionStatus('UNKNOWN')).toBe('pending');
  });

  it('maps TransactionDto to UI Transaction view model', () => {
    const mapped = mapTransactionDto(SAMPLE_DTO);
    expect(mapped.id).toBe(SAMPLE_DTO.id);
    expect(mapped.reference).toBe('TXN_1794834995273');
    expect(mapped.customerName).toBe('Joshua Peter');
    expect(mapped.accountNumber).toBe('0123456789');
    expect(mapped.direction).toBe('credit');
    expect(mapped.status).toBe('successful');
    expect(mapped.amount).toBe(25000);
    expect(mapped.date).toBe('2026-11-17T09:15:30.000Z');
    expect(mapped.beneficiary).toEqual({
      name: 'Joshua Peter',
      accountNumber: '0123456789',
      bank: '—',
    });
  });

  it('handles null recipient fields gracefully', () => {
    const mapped = mapTransactionDto({
      ...SAMPLE_DTO,
      transaction_type: 'DEBIT',
      transaction_status: 'FAILED',
      recipient_Name: null,
      recipient_account: null,
    });
    expect(mapped.customerName).toBe('—');
    expect(mapped.accountNumber).toBe('—');
    expect(mapped.direction).toBe('debit');
    expect(mapped.status).toBe('failed');
    expect(mapped.beneficiary).toBeNull();
  });

  it('parses paginated API response envelope and preserves meta', () => {
    const parsed = parseTransactionsResponse({
      success: true,
      data: [SAMPLE_DTO],
      meta: {
        total: 450,
        page: 2,
        last_page: 30,
        per_page: 15,
      },
    });

    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].reference).toBe('TXN_1794834995273');
    expect(parsed.meta).toEqual({
      total: 450,
      page: 2,
      last_page: 30,
      per_page: 15,
    });
  });

  it('throws on malformed API payloads', () => {
    expect(() => parseTransactionsResponse(null)).toThrow('Unable to load transactions. Please try again.');
    expect(() => parseTransactionsResponse({ success: true })).toThrow('Unable to load transactions. Please try again.');
  });

  it('builds sanitized query strings with defaults', () => {
    expect(buildTransactionQueryString()).toBe(`page=1&per_page=${DEFAULT_TRANSACTIONS_PER_PAGE}`);

    const query = buildTransactionQueryString({
      page: 3,
      per_page: 15,
      startDate: '2026-11-01',
      endDate: '2026-11-17',
      user_id: '48a57318-e01a-4594-a42b-222222222222',
      transaction_type: 'DEBIT',
      transaction_status: 'PENDING',
    });
    expect(query).toBe(
      'page=3&per_page=15&startDate=2026-11-01&endDate=2026-11-17&user_id=48a57318-e01a-4594-a42b-222222222222&transaction_type=DEBIT&transaction_status=PENDING',
    );

    const sanitized = buildTransactionQueryString({
      page: -1,
      startDate: 'invalid-date',
      user_id: 'not-a-uuid',
    });
    expect(sanitized).toBe(`page=1&per_page=${DEFAULT_TRANSACTIONS_PER_PAGE}`);
  });

  it('converts UI dateRange presets to YYYY-MM-DD bounds', () => {
    const now = new Date('2026-11-17T10:00:00Z');
    expect(dateRangeToApiDates({ dateRange: 'all', dateFrom: '', dateTo: '' }, now)).toEqual({});
    expect(dateRangeToApiDates({ dateRange: 'today', dateFrom: '', dateTo: '' }, now)).toEqual({
      startDate: '2026-11-17',
      endDate: '2026-11-17',
    });
    expect(dateRangeToApiDates({ dateRange: 'seven_days', dateFrom: '', dateTo: '' }, now)).toEqual({
      startDate: '2026-11-10',
      endDate: '2026-11-17',
    });
    expect(dateRangeToApiDates({ dateRange: 'custom', dateFrom: '2026-10-01', dateTo: '2026-10-31' }, now)).toEqual({
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    });
  });

  it('builds server params from table hook state', () => {
    expect(
      buildServerParams({
        page: 2,
        category: 'credit',
        status: 'successful',
        filters: { ...DEFAULT_TRANSACTION_FILTERS, dateRange: 'custom', dateFrom: '2026-11-01', dateTo: '2026-11-17' },
      }),
    ).toEqual({
      page: 2,
      per_page: 15,
      transaction_type: 'CREDIT',
      transaction_status: 'SUCCESSFUL',
      startDate: '2026-11-01',
      endDate: '2026-11-17',
    });
  });
});
