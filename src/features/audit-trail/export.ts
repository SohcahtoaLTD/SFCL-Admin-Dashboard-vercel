import { csvEscape } from '@/lib/csv';
import { formatAuditTimestamp, formatHoldStatusLabel } from './mappers';
import type { AuditEventSummary, AuditHoldRecord } from './types/audit-trail';

export function buildAuditEventsCsv(events: readonly AuditEventSummary[]): string {
  const headers = [
    'Event ID',
    'Created At (UTC)',
    'Service',
    'Actor Role',
    'Actor ID',
    'Method',
    'Action',
    'Route',
    'Path',
    'Target ID',
    'Status Code',
    'Success',
    'Duration (ms)',
    'Owner Mismatch',
    'Service Call',
    'Correlation ID',
    'Retention Class',
    'IP Address',
    'User Agent',
  ];

  const rows = events.map((event) =>
    [
      event.eventId,
      formatAuditTimestamp(event.createdAt),
      event.service,
      event.actorRole,
      event.actorId ?? '',
      event.method,
      event.action || event.actionLabel,
      event.route,
      event.path,
      event.targetId ?? '',
      String(event.statusCode),
      event.success ? 'true' : 'false',
      event.durationMs !== null ? String(event.durationMs) : '',
      event.ownerMismatch ? 'true' : 'false',
      event.serviceCall ? 'true' : 'false',
      event.correlationId ?? '',
      event.retentionClass,
      event.ip,
      event.userAgent,
    ]
      .map(csvEscape)
      .join(','),
  );

  return [headers.map(csvEscape).join(','), ...rows].join('\n');
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAuditEventsCsv(events: readonly AuditEventSummary[], year?: number): void {
  const csv = buildAuditEventsCsv(events);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = year
    ? `sfcl-audit-events-${year}-${dateStamp}.csv`
    : `sfcl-audit-events-${dateStamp}.csv`;
  triggerCsvDownload(csv, filename);
}

export function buildAuditHoldsCsv(holds: readonly AuditHoldRecord[]): string {
  const headers = [
    'Hold ID',
    'Case ID',
    'Status',
    'Reason',
    'From (UTC)',
    'To (UTC)',
    'Requested By',
    'Reviewed By',
    'Review Note',
    'Copied Objects',
    'Missing Objects',
    'Created At (UTC)',
  ];

  const rows = holds.map((hold) =>
    [
      hold.id,
      hold.caseId,
      formatHoldStatusLabel(hold.status),
      hold.reason,
      formatAuditTimestamp(hold.fromAt),
      formatAuditTimestamp(hold.toAt),
      hold.requestedByEmail || hold.requestedBy,
      hold.reviewedByEmail ?? '',
      hold.reviewNote ?? '',
      hold.copiedObjects !== null ? String(hold.copiedObjects) : '',
      hold.missingObjects !== null ? String(hold.missingObjects) : '',
      formatAuditTimestamp(hold.createdAt),
    ]
      .map(csvEscape)
      .join(','),
  );

  return [headers.map(csvEscape).join(','), ...rows].join('\n');
}

export function exportAuditHoldsCsv(holds: readonly AuditHoldRecord[]): void {
  const csv = buildAuditHoldsCsv(holds);
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(csv, `sfcl-audit-legal-holds-${dateStamp}.csv`);
}
