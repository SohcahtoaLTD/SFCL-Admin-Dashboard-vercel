import type { TransactionFilters } from './types/filters';
import type {
  ApiTransactionStatus,
  PaginatedTransactions,
  Transaction,
  TransactionDto,
  TransactionListParams,
  TransactionPaginationMeta,
  TransactionStatus,
} from './types/transaction';

export const DEFAULT_TRANSACTIONS_PER_PAGE = 15;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Maps backend uppercase transaction status strings to UI `TransactionStatus`. */
export function normalizeTransactionStatus(status: ApiTransactionStatus | string): TransactionStatus {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'SUCCESSFUL' || normalized === 'SUCCESS') return 'successful';
  if (normalized === 'FAILED' || normalized === 'FAIL') return 'failed';
  return 'pending';
}

/** Maps a `GET /api/transactions/transaction` item DTO to the UI `Transaction` model. */
export function mapTransactionDto(dto: TransactionDto): Transaction {
  const direction = dto.transaction_type === 'CREDIT' ? 'credit' : 'debit';
  const status = normalizeTransactionStatus(dto.transaction_status);
  const recipientName = dto.recipient_Name?.trim() || null;
  const recipientAccount = dto.recipient_account?.trim() || null;

  return {
    id: dto.id,
    reference: dto.txn_ref,
    customerName: recipientName ?? '—',
    customerEmail: '—',
    accountNumber: recipientAccount ?? '—',
    type: 'transfer',
    narration: direction === 'credit' ? 'Credit transaction' : 'Debit transaction',
    amount: Number.isFinite(Number(dto.amount)) ? Number(dto.amount) : 0,
    fee: 0,
    direction,
    channel: 'web',
    status,
    date: dto.createdAt,
    riskScore: 0,
    fraudFlag: { flagged: false, reason: null },
    beneficiary:
      recipientName || recipientAccount
        ? {
            name: recipientName ?? '—',
            accountNumber: recipientAccount ?? '—',
            bank: '—',
          }
        : null,
    auditTrail: [],
  };
}

function toPositiveInt(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/** Parses and validates the `{ success, data, meta }` envelope from `GET /api/transactions/transaction`. */
export function parseTransactionsResponse(
  payload: unknown,
  fallbackPage = 1,
  fallbackPerPage = DEFAULT_TRANSACTIONS_PER_PAGE,
): PaginatedTransactions {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load transactions. Please try again.');
  }

  const record = payload as Record<string, unknown>;
  if (!Array.isArray(record.data)) {
    throw new Error('Unable to load transactions. Please try again.');
  }

  const rawMeta = record.meta && typeof record.meta === 'object' ? (record.meta as Record<string, unknown>) : {};
  const perPage = toPositiveInt(rawMeta.per_page, fallbackPerPage);
  const page = toPositiveInt(rawMeta.page, fallbackPage);
  const total =
    typeof rawMeta.total === 'number' && Number.isFinite(rawMeta.total) && rawMeta.total >= 0
      ? rawMeta.total
      : record.data.length;
  const lastPage = Math.max(1, toPositiveInt(rawMeta.last_page, Math.ceil(total / perPage) || 1));

  const meta: TransactionPaginationMeta = {
    total,
    page,
    last_page: lastPage,
    per_page: perPage,
  };

  return {
    data: (record.data as TransactionDto[]).map(mapTransactionDto),
    meta,
  };
}

/** Builds a sanitized URL query string for `GET /api/transactions/transaction`. */
export function buildTransactionQueryString(params: TransactionListParams = {}): string {
  const searchParams = new URLSearchParams();

  const page = toPositiveInt(params.page, 1);
  const perPage = toPositiveInt(params.per_page, DEFAULT_TRANSACTIONS_PER_PAGE);
  searchParams.set('page', String(page));
  searchParams.set('per_page', String(perPage));

  if (params.startDate && ISO_DATE_PATTERN.test(params.startDate)) {
    searchParams.set('startDate', params.startDate);
  }
  if (params.endDate && ISO_DATE_PATTERN.test(params.endDate)) {
    searchParams.set('endDate', params.endDate);
  }
  if (params.user_id && UUID_PATTERN.test(params.user_id)) {
    searchParams.set('user_id', params.user_id);
  }
  if (params.transaction_type === 'CREDIT' || params.transaction_type === 'DEBIT') {
    searchParams.set('transaction_type', params.transaction_type);
  }
  if (
    params.transaction_status === 'SUCCESSFUL' ||
    params.transaction_status === 'FAILED' ||
    params.transaction_status === 'PENDING'
  ) {
    searchParams.set('transaction_status', params.transaction_status);
  }

  return searchParams.toString();
}

function formatYyyyMmDd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Converts UI `TransactionFilters` date presets into `YYYY-MM-DD` `startDate`/`endDate` API params. */
export function dateRangeToApiDates(
  filters: Pick<TransactionFilters, 'dateRange' | 'dateFrom' | 'dateTo'>,
  now: Date = new Date(),
): { startDate?: string; endDate?: string } {
  if (filters.dateRange === 'all') return {};

  if (filters.dateRange === 'custom') {
    return {
      ...(filters.dateFrom && ISO_DATE_PATTERN.test(filters.dateFrom) ? { startDate: filters.dateFrom } : {}),
      ...(filters.dateTo && ISO_DATE_PATTERN.test(filters.dateTo) ? { endDate: filters.dateTo } : {}),
    };
  }

  const endDate = formatYyyyMmDd(now);
  const start = new Date(now);
  if (filters.dateRange === 'seven_days') {
    start.setDate(start.getDate() - 7);
  } else if (filters.dateRange === 'thirty_days') {
    start.setDate(start.getDate() - 30);
  }

  return {
    startDate: formatYyyyMmDd(start),
    endDate,
  };
}

function toSummaryNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

function readBucket(record: Record<string, unknown>, key: string): { count: number; amount: number } {
  const raw = record[key];
  if (!raw || typeof raw !== 'object') return { count: 0, amount: 0 };
  const bucket = raw as Record<string, unknown>;
  return {
    count: toSummaryNumber(bucket.count),
    amount: toSummaryNumber(bucket.amount),
  };
}

/** Parses `{ success, data }` from `GET /api/user/admin/reports/transactions`. */
export function parseTransactionsReportResponse(payload: unknown): {
  inflowCount: number;
  totalInflow: number;
  outflowCount: number;
  totalOutflow: number;
  failedCount: number;
  failedAmount: number;
  pendingCount: number;
  pendingAmount: number;
} {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load transactions summary. Please try again.');
  }
  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : root;

  const inflows = readBucket(data, 'inflows');
  const outflows = readBucket(data, 'outflows');
  const failed = readBucket(data, 'failed');
  const pending = readBucket(data, 'pending');

  return {
    inflowCount: inflows.count,
    totalInflow: inflows.amount,
    outflowCount: outflows.count,
    totalOutflow: outflows.amount,
    failedCount: failed.count,
    failedAmount: failed.amount,
    pendingCount: pending.count,
    pendingAmount: pending.amount,
  };
}
