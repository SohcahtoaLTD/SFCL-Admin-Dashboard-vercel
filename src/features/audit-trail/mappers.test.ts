import { describe, expect, it } from 'vitest';
import {
  buildAuditEventsQueryString,
  buildHoldFiltersFromEventFilters,
  classifyAuditEventFull404,
  formatAuditTimestamp,
  humanizeAuditAction,
  isOwnAuditHoldRequest,
  parseAuditEventFullResponse,
  parseAuditEventsResponse,
  parseAuditHoldResponse,
  parseAuditHoldsListResponse,
  resolveAuditEventsDateWindow,
  summarizeUserAgent,
  toExclusiveUtcIsoRange,
  validateAuditDateWindow,
} from './mappers';
import { DEFAULT_AUDIT_EVENTS_FILTERS } from './types/audit-trail';

describe('audit-trail mappers', () => {
  it('formats timestamps deterministically in UTC', () => {
    expect(formatAuditTimestamp('2026-12-07T14:22:05.311Z')).toBe('07 Dec 2026, 14:22');
    expect(formatAuditTimestamp('')).toBe('—');
  });

  it('humanizes action names and summarizes SFCL mobile & browser user agents', () => {
    expect(humanizeAuditAction('TransferFunds')).toBe('Transfer funds');
    expect(humanizeAuditAction('GetAccount')).toBe('Get account');
    expect(summarizeUserAgent('SFCL/3.4.1 (iOS 18.2)')).toBe('SFCL 3.4.1 · iOS 18.2');
    expect(
      summarizeUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome · macOS');
    expect(summarizeUserAgent('axios/1.7.9')).toBe('Gateway proxy');
    expect(summarizeUserAgent('node')).toBe('Node.js');
  });

  it('validates 31-day event windows and 366-day legal hold windows and produces exclusive UTC `to`', () => {
    expect(validateAuditDateWindow('2026-12-01', '2026-12-31', 31)).toBeUndefined();
    expect(validateAuditDateWindow('2026-12-01', '2027-01-01', 31)).toMatch(/at most 31 days/i);
    expect(validateAuditDateWindow('2026-01-01', '2026-12-31', 366)).toBeUndefined();
    expect(validateAuditDateWindow('2026-12-08', '2026-12-01', 31)).toMatch(/cannot be earlier/i);

    expect(toExclusiveUtcIsoRange('2026-12-01', '2026-12-07')).toEqual({
      fromIso: '2026-12-01T00:00:00.000Z',
      toIso: '2026-12-08T00:00:00.000Z',
    });

    const pastYearWindow = resolveAuditEventsDateWindow({
      dateRange: 'thirty_days',
      reportingYear: 2025,
      now: new Date('2026-12-15T10:00:00Z'),
    });
    expect(pastYearWindow.fromIso).toBe('2025-12-02T00:00:00.000Z');
    expect(pastYearWindow.toIso).toBe('2026-01-01T00:00:00.000Z');
  });

  it('builds exact GET /events query parameters and caps per_page at 200', () => {
    const qs = buildAuditEventsQueryString({
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-08T00:00:00Z',
      actor_id: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f',
      status_code: 403,
      owner_mismatch: true,
      page: 2,
      per_page: 500,
    });

    expect(qs).toBe(
      'from=2026-12-01T00%3A00%3A00Z&to=2026-12-08T00%3A00%3A00Z&actor_id=8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f&status_code=403&owner_mismatch=true&page=2&per_page=200',
    );
  });

  it('parses GET /events response with snake_case items and camelCase pagination.perPage', () => {
    const parsed = parseAuditEventsResponse({
      success: true,
      data: {
        items: [
          {
            event_id: '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c',
            created_at: '2026-12-07T14:22:05.311Z',
            service: 'account-service',
            actor_id: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f',
            actor_role: 'CUSTOMER',
            ip: '102.89.34.10',
            user_agent: 'SFCL/3.4.1 (iOS 18.2)',
            method: 'GET',
            route: '/api/accounts/:id',
            path: '/api/accounts/5d2e7f9a-1b3c-4d5e-8f6a-7b8c9d0e1f2a',
            action: 'GetAccount',
            target_id: '5d2e7f9a-1b3c-4d5e-8f6a-7b8c9d0e1f2a',
            status_code: 403,
            success: false,
            duration_ms: 42,
            owner_mismatch: false,
            service_call: false,
            correlation_id: 'c7a1e2b3-4d5f-6a7b-8c9d-0e1f2a3b4c5d',
            retention_class: 'routine',
            archive_key: 'events/2026/12/07/14/account-service-01.ndjson.gz',
          },
        ],
        pagination: { page: 1, perPage: 50, total: 1 },
      },
      meta: { timestamp: '2026-12-15T10:04:11.902Z', statusCode: 200 },
    });

    expect(parsed.page).toBe(1);
    expect(parsed.perPage).toBe(50);
    expect(parsed.total).toBe(1);
    expect(parsed.items[0]).toMatchObject({
      eventId: '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c',
      shortEventId: '3b9e6c1a',
      service: 'account-service',
      actorRole: 'Customer',
      actionLabel: 'Get account',
      statusCode: 403,
      durationMs: 42,
      deviceSummary: 'SFCL 3.4.1 · iOS 18.2',
    });
  });

  it('parses GET /events/:eventId/full and classifies summary-only 404 reasons', () => {
    const detail = parseAuditEventFullResponse({
      success: true,
      data: {
        event: {
          id: '918273',
          created_at: '2026-12-07T14:22:05.311Z',
          event_id: '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c',
          service: 'transactions-service',
          instance: 'transactions-service-7f9c-abcde',
          actor_id: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f',
          actor_role: 'CUSTOMER',
          jti: 'f0e1d2c3-b4a5-4968-8776-655443322110',
          ip: '102.89.34.10',
          user_agent: 'SFCL/3.4.1 (iOS 18.2)',
          method: 'POST',
          route: '/api/transactions/transfer',
          path: '/api/transactions/transfer',
          action: 'TransferFunds',
          target_id: null,
          status_code: 201,
          success: true,
          duration_ms: 812,
          owner_mismatch: false,
          service_call: false,
          correlation_id: 'c7a1e2b3-4d5f-6a7b-8c9d-0e1f2a3b4c5d',
          retention_class: 'money',
          payload_bytes: 1284,
          payload_hash: '9a4ce71f',
          archive_key: 'events/2026/12/07/14/transactions-service-01.ndjson.gz',
          prev_hash: '51b03c2d',
          hash: 'd8e2a940',
        },
        source: 'audit_logger',
        record: {
          event_id: '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c',
          actor_email: 'ada@example.com',
          handler: 'TransactionsController.transfer',
          attributes: {},
          request: {
            query: {},
            params: {},
            body: { amount: 25000, txn_pin: '[REDACTED]', bvn: '*******3456' },
            headers: { 'content-type': 'application/json' },
          },
          response: { success: true, data: { reference: 'TRF-20261207-88412' } },
          truncated: false,
        },
      },
    });

    expect(detail.source).toBe('audit_logger');
    expect(detail.record.actorEmail).toBe('ada@example.com');
    expect(detail.event.payloadBytes).toBe(1284);
    expect(detail.event.hash).toBe('d8e2a940');

    expect(
      classifyAuditEventFull404(
        'The full record has expired from the archive; only the summary is kept',
      ).reason,
    ).toBe('expired');
    expect(
      classifyAuditEventFull404(
        'No full record yet: batches are archived every few minutes, and the gateway keeps only the summary',
      ).reason,
    ).toBe('pending_batch');
    expect(
      classifyAuditEventFull404('The archive is off in this environment; only the summary is kept')
        .reason,
    ).toBe('archive_off');
  });

  it('parses legal holds list, approval jobId fallback, filter conversion, and self-review check', () => {
    const hold = parseAuditHoldResponse({
      success: true,
      data: {
        id: 'a4f1c9e2-6b3d-4e7a-9c8b-1d2e3f4a5b6c',
        case_id: 'INC-2026-0042',
        reason: 'Suspected account takeover',
        status: 'ACTIVE',
        from_at: '2026-11-01T00:00:00.000Z',
        to_at: '2026-12-08T00:00:00.000Z',
        filters: { actor_id: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f' },
        requested_by: '2c4e6a8b-0d1f-4a3c-9e5b-7d9f1b3d5f7a',
        requested_by_email: 'auditor@example.com',
        approved_by: 'staff-2',
        approved_at: '2026-12-15T10:20:00.000Z',
        reviewed_by_email: 'lead@example.com',
        review_note: 'Scope checked with Legal',
        copy_job_id: null,
        jobId: '17',
        created_at: '2026-12-15T10:10:00.000Z',
        updated_at: '2026-12-15T10:20:00.000Z',
      },
    });

    expect(hold.caseId).toBe('INC-2026-0042');
    expect(hold.status).toBe('ACTIVE');
    expect(hold.copyJobId).toBe('17');
    expect(hold.filters.actor_id).toBe('8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f');

    expect(
      isOwnAuditHoldRequest(hold, '2c4e6a8b-0d1f-4a3c-9e5b-7d9f1b3d5f7a', 'other@example.com'),
    ).toBe(true);
    expect(isOwnAuditHoldRequest(hold, 'different-id', 'AUDITOR@example.com')).toBe(true);
    expect(isOwnAuditHoldRequest(hold, 'different-id', 'lead@example.com')).toBe(false);

    const list = parseAuditHoldsListResponse({ success: true, data: [ { id: 'h1', case_id: 'C-1', status: 'REQUESTED' } ] });
    expect(list).toHaveLength(1);

    const convertedFilters = buildHoldFiltersFromEventFilters(
      { ...DEFAULT_AUDIT_EVENTS_FILTERS, service: 'transactions-service' },
      'owner_mismatch',
    );
    expect(convertedFilters).toEqual({
      service: 'transactions-service',
      owner_mismatch: true,
    });
  });
});
