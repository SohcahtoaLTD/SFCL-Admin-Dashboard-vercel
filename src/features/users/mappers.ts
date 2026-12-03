import type {
  AdminStaffDto,
  AdminUser,
  CustomerAccountDto,
  CustomerFreezeReasonCode,
  CustomerListParams,
  CustomerOverviewSummary,
  CustomerPaginationMetaDto,
  CustomerProfile,
  CustomerRestrictionAction,
  CustomerRestrictionActorType,
  CustomerRestrictionEventResult,
  CustomerStatusHistoryItem,
  CustomerTabPage,
  FreezeCustomerResult,
  PaginatedCustomers,
  UnfreezeCustomerResult,
  UserStatus,
} from './types/user';
import type { Investment, InvestmentStatus } from '@/features/investments';
import type { Loan, LoanStatus } from '@/features/loans';
import type { Transaction, TransactionStatus } from '@/features/transactions';

export const DEFAULT_CUSTOMERS_PER_PAGE = 15;
const MAX_CUSTOMERS_PER_PAGE = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unwrapDataEnvelope(payload: Record<string, unknown>): Record<string, unknown> {
  let envelope: Record<string, unknown> = payload;
  while (isRecord(envelope.data)) {
    envelope = envelope.data;
  }
  return envelope;
}

function toPositiveInt(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
  }
  return fallback;
}

function normalizeCustomerStatus(dto: CustomerAccountDto): UserStatus {
  const status = dto.account_status?.trim().toUpperCase();
  if (status === 'ACTIVE') return 'active';
  if (
    status === 'BLOCKED' ||
    status === 'LOCKED' ||
    status === 'BANNED' ||
    status === 'SUSPENDED' ||
    status === 'DEACTIVATED' ||
    status === 'DISABLED'
  ) {
    return 'suspended';
  }
  if (status === 'INACTIVE' || status === 'PENDING' || status === 'INCOMPLETE') {
    return 'pending';
  }
  if (dto.documents_verified?.trim().toUpperCase() === 'PENDING') {
    return 'pending';
  }
  return 'active';
}

function deriveCustomerTier(dto: CustomerAccountDto): string | null {
  const hasBvn = Boolean(dto.bvn?.trim());
  const hasNin = Boolean(dto.nin?.trim());
  const docsVerified = dto.documents_verified?.trim().toUpperCase() === 'VERIFIED';

  if (docsVerified && hasBvn) return 'Tier 2';
  if (hasBvn || hasNin) return 'Tier 1';
  return null;
}

export function buildCustomersQueryString(params: CustomerListParams = {}): string {
  const query = new URLSearchParams();
  const page = toPositiveInt(params.page, 1);
  const perPage = Math.min(
    MAX_CUSTOMERS_PER_PAGE,
    toPositiveInt(params.per_page, DEFAULT_CUSTOMERS_PER_PAGE),
  );

  query.set('page', String(page));
  query.set('per_page', String(perPage));
  return query.toString();
}

export function mapCustomerAccountDto(dto: CustomerAccountDto): AdminUser {
  const fullName = [dto.first_name?.trim(), dto.last_name?.trim()].filter(Boolean).join(' ');
  const email = dto.email?.trim() || '—';

  return {
    id: dto.id,
    name: fullName || 'N/A',
    email,
    phone: dto.phone?.trim() || '—',
    role: 'customer',
    status: normalizeCustomerStatus(dto),
    tier: deriveCustomerTier(dto),
    walletBalance: null,
    joinedDate: dto.created_at ?? dto.data_joined ?? '',
    lastLogin: dto.last_login ?? null,
    customerRef: dto.user_txn_ref ?? null,
    bvnVerified: Boolean(dto.bvn?.trim()),
  };
}

export function mapAdminStaffDto(dto: AdminStaffDto): AdminUser {
  const fullName = [dto.staffFirstName?.trim(), dto.staffLastName?.trim()].filter(Boolean).join(' ');
  const email = dto.staffEmail?.trim() || '—';
  const accountStatus = dto.account_status?.trim().toUpperCase();
  const isSuspended =
    dto.activationStatus === false ||
    accountStatus === 'SUSPENDED' ||
    accountStatus === 'INACTIVE' ||
    accountStatus === 'DEACTIVATED' ||
    accountStatus === 'DISABLED';

  return {
    id: dto.staffId,
    name: fullName || email,
    email,
    phone: '—',
    role: 'admin',
    status: isSuspended ? 'suspended' : 'active',
    tier: null,
    walletBalance: null,
    joinedDate: dto.createdAt ?? '',
    lastLogin: dto.last_login ?? null,
  };
}

export function parseCustomersResponse(
  payload: unknown,
  requestedPage = 1,
  requestedPerPage = DEFAULT_CUSTOMERS_PER_PAGE,
): PaginatedCustomers {
  const safePage = toPositiveInt(requestedPage, 1);
  const safePerPage = toPositiveInt(requestedPerPage, DEFAULT_CUSTOMERS_PER_PAGE);

  if (!isRecord(payload)) {
    return {
      data: [],
      meta: { total: 0, page: safePage, perPage: safePerPage, lastPage: 1 },
    };
  }

  const envelope = unwrapDataEnvelope(payload);
  const rawItems = Array.isArray(envelope.data) ? envelope.data : [];

  const items = rawItems.filter(isRecord).map((item) => mapCustomerAccountDto(item as unknown as CustomerAccountDto));
  const rawMeta = isRecord(envelope.meta) ? (envelope.meta as CustomerPaginationMetaDto) : undefined;

  const total =
    typeof rawMeta?.total === 'number' && Number.isFinite(rawMeta.total) && rawMeta.total >= 0
      ? rawMeta.total
      : items.length;
  const page = toPositiveInt(rawMeta?.page, safePage);
  const lastPage = Math.max(
    1,
    toPositiveInt(rawMeta?.last_page, Math.ceil(total / safePerPage) || 1),
  );

  return {
    data: items,
    meta: {
      total,
      page,
      perPage: safePerPage,
      lastPage,
    },
  };
}

export function parseAdminUsersResponse(payload: unknown): AdminUser[] {
  let rawItems: unknown[] = [];
  if (Array.isArray(payload)) {
    rawItems = payload;
  } else if (isRecord(payload)) {
    const envelope = unwrapDataEnvelope(payload);
    if (Array.isArray(envelope.data)) {
      rawItems = envelope.data;
    }
  }

  return rawItems
    .filter(isRecord)
    .map((item) => mapAdminStaffDto(item as unknown as AdminStaffDto));
}

export function buildCustomerOverviewSummary(
  customers: AdminUser[],
  admins: AdminUser[],
): CustomerOverviewSummary {
  const activeCustomers = customers.filter((user) => user.status === 'active').length;
  const incompleteRegistrations = customers.filter((user) => user.status === 'pending').length;
  const inactiveCustomers = customers.filter((user) => user.status === 'suspended').length;
  const adminUsers = admins.length;
  const activeAdmins = admins.filter((admin) => admin.status === 'active').length;

  return {
    activeCustomers,
    incompleteRegistrations,
    inactiveCustomers,
    adminUsers,
    activeAdmins,
  };
}

function toCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

/** Parses `{ success, data }` from `GET /api/user/admin/reports/customers`. */
export function parseCustomerOverviewReportResponse(payload: unknown): CustomerOverviewSummary {
  if (!isRecord(payload)) {
    throw new Error('Unable to load customer overview. Please try again.');
  }

  const data = unwrapDataEnvelope(payload);

  return {
    activeCustomers: toCount(data.activeCustomers),
    incompleteRegistrations: toCount(data.incompleteRegistrations),
    inactiveCustomers: toCount(data.inactiveCustomers),
    adminUsers: toCount(data.adminUsers),
    activeAdmins: toCount(data.activeAdminUsers ?? data.activeAdmins),
  };
}

function readStr(record: Record<string, unknown>, key: string, fallback = ''): string {
  const val = record[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function formatKycTier(kycLevel: unknown, kycLevelName: unknown): string | null {
  if (typeof kycLevelName === 'string' && kycLevelName.trim()) {
    return kycLevelName.trim();
  }
  if (typeof kycLevel === 'number' && Number.isFinite(kycLevel)) {
    return `Tier ${kycLevel}`;
  }
  return null;
}

/** Parses `{ success, data }` from `GET /api/user/admin/customers/:id`. */
export function parseCustomerDetailResponse(payload: unknown): CustomerProfile {
  if (!isRecord(payload)) {
    throw new Error('Unable to load customer profile. Please try again.');
  }

  const data = unwrapDataEnvelope(payload);
  const profile = isRecord(data.profile) ? data.profile : {};
  const accounts = Array.isArray(data.accounts) ? data.accounts.filter(isRecord) : [];
  const summary = isRecord(data.summary) ? data.summary : {};

  const id = readStr(profile, 'id');
  const firstName = readStr(profile, 'first_name');
  const otherNames = readStr(profile, 'other_names');
  const lastName = readStr(profile, 'last_name');
  const fullName = [firstName, otherNames, lastName].filter(Boolean).join(' ') || 'N/A';
  const rawStatus = readStr(profile, 'account_status', 'ACTIVE').toUpperCase();
  const status = normalizeCustomerStatus({
    id,
    account_status: rawStatus,
  });

  const primaryAccount = accounts[0];
  const accountNumber = primaryAccount ? readStr(primaryAccount, 'account_number', '—') : '—';
  const customerRef = readStr(profile, 'customer_reference') || '—';

  const invSummary = isRecord(summary.investments) ? summary.investments : {};
  const loansSummary = isRecord(summary.loans) ? summary.loans : {};
  const leaseSummary = isRecord(summary.lease) ? summary.lease : {};
  const txnSummary = isRecord(summary.transactions) ? summary.transactions : {};
  const inflows = isRecord(txnSummary.inflows) ? txnSummary.inflows : {};
  const outflows = isRecord(txnSummary.outflows) ? txnSummary.outflows : {};

  return {
    user: {
      id,
      name: fullName,
      email: readStr(profile, 'email', '—'),
      phone: readStr(profile, 'phone', '—'),
      role: 'customer',
      status,
      rawStatus,
      isFrozen:
        typeof profile.is_frozen === 'boolean'
          ? profile.is_frozen
          : profile.frozen_by_customer === true,
      frozenByCustomer: profile.frozen_by_customer === true,
      frozenAt: readStr(profile, 'frozen_at') || null,
      frozenBy: readStr(profile, 'frozen_by') || null,
      frozenReason: readStr(profile, 'frozen_reason') || null,
      tier: formatKycTier(profile.kyc_level, profile.kyc_level_name),
      walletBalance: null,
      joinedDate: readStr(profile, 'created_at'),
      lastLogin: readStr(profile, 'last_login') || null,
      customerRef: customerRef === '—' ? null : customerRef,
      bvnVerified: Boolean(profile.bvn_provided),
    },
    customerRef,
    accountNumber,
    bvnVerified: Boolean(profile.bvn_provided),
    lastLogin: readStr(profile, 'last_login') || readStr(profile, 'created_at'),
    accountBalance: 0,
    investmentPortfolio: {
      total: toCount(invSummary.runningBalance),
      activeCount: toCount(invSummary.running),
      totalCount: toCount(invSummary.subscriptions),
    },
    loans: {
      total: toCount(loansSummary.activeAmount),
      activeCount: toCount(loansSummary.active),
      totalCount: toCount(loansSummary.applications),
    },
    lease: {
      total: toCount(leaseSummary.activeAmount),
      activeCount: toCount(leaseSummary.active),
      totalCount: toCount(leaseSummary.applications),
    },
    transactionsCount: toCount(txnSummary.totalTransactions),
    transactionsVolume: toCount(inflows.amount) + toCount(outflows.amount),
  };
}

function parseCustomerTabEnvelope<T>(
  payload: unknown,
  mapItem: (item: Record<string, unknown>) => T,
): CustomerTabPage<T> {
  if (!isRecord(payload)) {
    throw new Error('Unable to load customer activity. Please try again.');
  }
  const data = unwrapDataEnvelope(payload);
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.data)
      ? data.data
      : [];

  const items = rawItems.filter(isRecord).map(mapItem);
  const page = toPositiveInt(data.page, 1);
  const perPage = toPositiveInt(data.per_page, 20);
  const total = typeof data.total === 'number' && data.total >= 0 ? data.total : items.length;
  const totalPages = Math.max(1, toPositiveInt(data.total_pages, Math.ceil(total / perPage) || 1));

  return { items, page, perPage, total, totalPages };
}

function mapCustomerTransactionItem(
  item: Record<string, unknown>,
  customer: { name: string; email: string },
): Transaction {
  const rawType = readStr(item, 'transaction_type', 'DEBIT').toUpperCase();
  const direction: Transaction['direction'] = rawType === 'CREDIT' ? 'credit' : 'debit';
  const rawStatus = readStr(item, 'transaction_status', 'PENDING').toUpperCase();
  const status: TransactionStatus =
    rawStatus === 'COMPLETED' || rawStatus === 'PAID' || rawStatus === 'SUCCESSFUL'
      ? 'successful'
      : rawStatus === 'FAILED' || rawStatus === 'REVERSED'
        ? 'failed'
        : 'pending';

  const serviceCode = readStr(item, 'txn_service_code').toUpperCase();
  const type: Transaction['type'] = serviceCode.includes('AIRTIME')
    ? 'airtime'
    : serviceCode.includes('BILL') || serviceCode.includes('ELECTRICITY')
      ? 'electricity'
      : 'transfer';

  return {
    id: readStr(item, 'id'),
    reference: readStr(item, 'txn_ref', '—'),
    customerName: customer.name,
    customerEmail: customer.email,
    accountNumber: readStr(item, 'recipient_account', '—'),
    type,
    narration: readStr(item, 'narration', '—'),
    amount: toCount(item.amount),
    fee: 0,
    direction,
    channel: 'mobile',
    status,
    date: readStr(item, 'txn_date'),
    riskScore: 0,
    fraudFlag: { flagged: false, reason: null },
    beneficiary: {
      name: readStr(item, 'recipient_name', '—'),
      bank: readStr(item, 'recipient_institution_name', '—'),
      accountNumber: readStr(item, 'recipient_account', '—'),
    },
    auditTrail: [],
  };
}

/** Parses `GET /api/user/admin/customers/:id/transactions`. */
export function parseCustomerTransactionsTabResponse(
  payload: unknown,
  customer: { name: string; email: string } = { name: 'Customer', email: '—' },
): CustomerTabPage<Transaction> {
  return parseCustomerTabEnvelope(payload, (item) => mapCustomerTransactionItem(item, customer));
}

function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapCustomerInvestmentItem(
  item: Record<string, unknown>,
  customer: { id: string; name: string; email: string },
): Investment {
  const rawStatus = readStr(item, 'subscription_status', 'RUNNING').toUpperCase();
  const status: InvestmentStatus =
    rawStatus === 'ENDED' || rawStatus === 'MATURED' || rawStatus === 'LIQUIDATED'
      ? 'ended'
      : 'running';

  return {
    id: readStr(item, 'id'),
    userId: customer.id,
    reference: readStr(item, 'id').slice(0, 8).toUpperCase(),
    customerName: customer.name,
    customerEmail: customer.email,
    product: readStr(item, 'product_name', 'Investment'),
    currency: 'NGN',
    subscriptionType: readStr(item, 'subscription_type', 'ONE_TIME'),
    amount: toCount(item.subscription_amount),
    accruedInterest: toCount(item.accrued_interest),
    totalBalance: toCount(item.total_balance),
    rate: '—',
    annualRatePct: 0,
    tenorName: '—',
    tenorDays: 0,
    maturity: formatShortDate(readStr(item, 'end_date')),
    startDate: readStr(item, 'start_date'),
    status,
    apiStatus: status === 'ended' ? 'ENDED' : 'RUNNING',
  };
}

/** Parses `GET /api/user/admin/customers/:id/investments`. */
export function parseCustomerInvestmentsTabResponse(
  payload: unknown,
  customer: { id: string; name: string; email: string } = { id: '', name: 'Customer', email: '—' },
): CustomerTabPage<Investment> {
  return parseCustomerTabEnvelope(payload, (item) => mapCustomerInvestmentItem(item, customer));
}

function mapCustomerLoanItem(
  item: Record<string, unknown>,
  customer: { name: string; email: string },
): Loan {
  const rawStatus = readStr(item, 'status', 'PENDING').toUpperCase();
  const statusMap: Record<string, LoanStatus> = {
    INITIALIZED: 'pending',
    PENDING: 'pending',
    UNDER_REVIEW: 'in-review',
    APPROVED: 'approved',
    REJECTED: 'declined',
    DISBURSED: 'disbursed',
    CLOSED: 'closed',
    DEFAULTED: 'defaulted',
    WITHDRAWN: 'withdrawn',
  };
  const category = readStr(item, 'category', 'PERSONAL').toUpperCase() as NonNullable<Loan['category']>;
  const loanType = readStr(item, 'loan_type', 'Loan').replaceAll('_', ' ');
  const tenorMonths = toCount(item.loan_tenor_in_months);

  return {
    id: readStr(item, 'id'),
    reference: readStr(item, 'application_reference', '—'),
    customerName: customer.name,
    customerEmail: customer.email,
    product: loanType,
    productName: loanType,
    loanType,
    category,
    amount: toCount(item.loan_amount),
    tenor: tenorMonths > 0 ? `${tenorMonths} months` : '—',
    tenorMonths,
    requested: formatShortDate(readStr(item, 'created_at')),
    totalRepayable: toCount(item.total_repayment_amount),
    status: statusMap[rawStatus] ?? 'pending',
  };
}

/** Parses `GET /api/user/admin/customers/:id/loans`. */
export function parseCustomerLoansTabResponse(
  payload: unknown,
  customer: { name: string; email: string } = { name: 'Customer', email: '—' },
): CustomerTabPage<Loan> {
  return parseCustomerTabEnvelope(payload, (item) => mapCustomerLoanItem(item, customer));
}

function parseRestrictionAction(value: string): CustomerRestrictionAction | null {
  const normalized = value.trim().toUpperCase();
  if (
    normalized === 'FREEZE' ||
    normalized === 'UNFREEZE' ||
    normalized === 'BLOCK' ||
    normalized === 'UNBLOCK'
  ) {
    return normalized;
  }
  return null;
}

function parseRestrictionActorType(value: string): CustomerRestrictionActorType | null {
  const normalized = value.trim().toUpperCase();
  if (normalized === 'CUSTOMER' || normalized === 'ADMIN' || normalized === 'SYSTEM') {
    return normalized;
  }
  return null;
}

function parseFreezeReasonCode(value: string): CustomerFreezeReasonCode | null {
  const normalized = value.trim().toUpperCase();
  if (
    normalized === 'LOST_DEVICE' ||
    normalized === 'SUSPECTED_FRAUD' ||
    normalized === 'OTHER'
  ) {
    return normalized;
  }
  return null;
}

/** Parses `GET /api/user/admin/customers/:id/status-history`. */
export function parseCustomerStatusHistoryResponse(payload: unknown): CustomerStatusHistoryItem[] {
  if (!isRecord(payload)) return [];
  const data = unwrapDataEnvelope(payload);
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.data)
        ? data.data
        : [];

  return rawList.filter(isRecord).map((item, idx) => ({
    id: readStr(item, 'id', `status-${idx}`),
    action: parseRestrictionAction(readStr(item, 'action')),
    actorType: parseRestrictionActorType(readStr(item, 'actor_type')),
    reasonCode: parseFreezeReasonCode(readStr(item, 'reason_code')),
    oldStatus: readStr(item, 'old_status') || readStr(item, 'from_status', '—'),
    newStatus: readStr(item, 'new_status') || readStr(item, 'to_status', '—'),
    reason: readStr(item, 'reason', '—'),
    changedBy: readStr(item, 'changed_by_email') || readStr(item, 'changed_by', 'System'),
    changedAt: readStr(item, 'created_at') || readStr(item, 'changed_at'),
  }));
}

function parseRestrictionEventResponse(payload: unknown): CustomerRestrictionEventResult | null {
  if (!isRecord(payload)) return null;
  const data = unwrapDataEnvelope(payload);
  const id = readStr(data, 'id');
  const action = parseRestrictionAction(readStr(data, 'action'));
  const toStatusRaw = readStr(data, 'to_status') || readStr(data, 'new_status');
  const fromStatusRaw = readStr(data, 'from_status') || readStr(data, 'old_status');
  const createdAt = readStr(data, 'created_at');
  const frozenAt = readStr(data, 'frozen_at') || createdAt || null;

  if (!id && !action && !toStatusRaw && !createdAt && typeof data.frozen !== 'boolean') {
    return null;
  }

  return {
    id,
    userId: readStr(data, 'user_id'),
    action,
    actorType: parseRestrictionActorType(readStr(data, 'actor_type')),
    reasonCode: parseFreezeReasonCode(readStr(data, 'reason_code')),
    fromStatus: fromStatusRaw ? fromStatusRaw.toUpperCase() : null,
    toStatus: toStatusRaw ? toStatusRaw.toUpperCase() : null,
    reason: readStr(data, 'reason'),
    changedBy: readStr(data, 'changed_by'),
    changedByEmail: readStr(data, 'changed_by_email') || null,
    createdAt,
    frozenAt,
  };
}

/** Parses `POST /api/user/admin/customers/:id/freeze` response. */
export function parseFreezeCustomerResponse(payload: unknown): FreezeCustomerResult | null {
  return parseRestrictionEventResponse(payload);
}

/** Parses `POST /api/user/admin/customers/:id/unfreeze` response. */
export function parseUnfreezeCustomerResponse(payload: unknown): UnfreezeCustomerResult | null {
  return parseRestrictionEventResponse(payload);
}
