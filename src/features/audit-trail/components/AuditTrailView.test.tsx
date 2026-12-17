// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditTrailView } from './AuditTrailView';
import type { AuditHoldRecord, PaginatedAuditEvents } from '../types/audit-trail';

const SAMPLE_EVENTS: PaginatedAuditEvents = {
  items: [
    {
      eventId: '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c',
      shortEventId: '3b9e6c1a',
      createdAt: '2026-12-07T14:22:05.311Z',
      service: 'account-service',
      actorId: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f',
      shortActorId: '8f1c2d3e',
      actorRole: 'Customer',
      actorDisplayLabel: 'Customer · 8f1c2d3e',
      ip: '102.89.34.10',
      userAgent: 'SFCL/3.4.1 (iOS 18.2)',
      deviceSummary: 'SFCL 3.4.1 · iOS 18.2',
      method: 'GET',
      route: '/api/accounts/:id',
      path: '/api/accounts/5d2e7f9a-1b3c-4d5e-8f6a-7b8c9d0e1f2a',
      action: 'GetAccount',
      actionLabel: 'Get account',
      targetId: '5d2e7f9a-1b3c-4d5e-8f6a-7b8c9d0e1f2a',
      shortTargetId: '5d2e7f9a',
      statusCode: 403,
      success: false,
      durationMs: 42,
      ownerMismatch: true,
      serviceCall: false,
      correlationId: 'c7a1e2b3-4d5f-6a7b-8c9d-0e1f2a3b4c5d',
      shortCorrelationId: 'c7a1e2b3',
      retentionClass: 'routine',
      archiveKey: 'events/2026/12/07/14/account-service-01.ndjson.gz',
    },
  ],
  page: 1,
  perPage: 50,
  total: 1,
  totalPages: 1,
};

const SAMPLE_HOLDS: AuditHoldRecord[] = [
  {
    id: 'a4f1c9e2-6b3d-4e7a-9c8b-1d2e3f4a5b6c',
    caseId: 'INC-2026-0042',
    reason: 'Suspected account takeover reported by the customer on 2026-12-07',
    status: 'REQUESTED',
    fromAt: '2026-11-01T00:00:00.000Z',
    toAt: '2026-12-08T00:00:00.000Z',
    filters: { actor_id: '8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f' },
    requestedBy: 'staff-1',
    requestedByEmail: 'heritageayomide2017@gmail.com',
    approvedBy: null,
    approvedAt: null,
    releasedBy: null,
    releasedAt: null,
    reviewedByEmail: null,
    reviewNote: null,
    copyJobId: null,
    copiedObjects: null,
    missingObjects: null,
    copiedAt: null,
    createdAt: '2026-12-15T10:10:00.000Z',
    updatedAt: '2026-12-15T10:10:00.000Z',
  },
];

describe('AuditTrailView', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            success: false,
            error: {
              message:
                'No full record yet: batches are archived every few minutes, and the gateway keeps only the summary',
            },
            meta: { statusCode: 404 },
          },
          { status: 404 },
        ),
      ),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders audit events, opens detail sheet with summary-only 404 callout, and switches to legal holds with dual-control guard', async () => {
    render(
      <AuditTrailView
        initialEvents={SAMPLE_EVENTS}
        initialHolds={SAMPLE_HOLDS}
        canReadEvents
        canRequestHold
        canApproveHold
        currentStaffId="staff-1"
        currentStaffEmail="heritageayomide2017@gmail.com"
      />,
    );

    expect(screen.getByText('Get account')).toBeTruthy();
    expect(screen.getByText('Mismatch')).toBeTruthy();

    fireEvent.click(screen.getByRole('row', { name: /View audit event Get account/i }));

    await waitFor(() => {
      expect(screen.getByText('Summary record only')).toBeTruthy();
    });
    expect(screen.getByText(/batches are archived every few minutes/i)).toBeTruthy();
    expect(screen.getByText('Owner mismatch detected')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close audit event details' }));

    const holdsTab = screen.getByRole('tab', { name: /Legal holds/i });
    fireEvent.click(holdsTab);

    expect(screen.getByText('INC-2026-0042')).toBeTruthy();
    expect(screen.getByText(/Dual-control required/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('row', { name: /View legal hold INC-2026-0042/i }));
    expect(
      screen.getByText(/Requested by you — another admin with legal hold approval permission/i),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve hold' })).toBeNull();
  });

  it('lands directly on Legal holds when admin lacks audit-log:read but has hold permission', () => {
    render(
      <AuditTrailView
        initialHolds={SAMPLE_HOLDS}
        canReadEvents={false}
        canRequestHold={false}
        canApproveHold
        currentStaffId="staff-2"
        currentStaffEmail="reviewer@example.com"
      />,
    );

    expect(screen.queryByRole('tab', { name: 'Audit events' })).toBeNull();
    expect(screen.getByText('INC-2026-0042')).toBeTruthy();

    fireEvent.click(screen.getByRole('row', { name: /View legal hold INC-2026-0042/i }));
    expect(screen.getByRole('button', { name: 'Approve hold' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeTruthy();
  });
});
