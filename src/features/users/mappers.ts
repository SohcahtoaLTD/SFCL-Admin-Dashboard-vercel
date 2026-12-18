import type {
  AdminStaffDto,
  AdminUser,
  CustomerAccountDto,
  CustomerFreezeReasonCode,
  CustomerKycDocument,
  CustomerKycDocumentsResult,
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
  KycCorrectionRecord,
  KycCorrectionStatus,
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

/**
 * Whether a customer's account is frozen. Any freeze signal counts: the
 * `is_frozen` flag, a customer self-freeze, a `FROZEN` account status, or a
 * freeze timestamp when the flag itself is missing.
 */
export function isCustomerFrozen(dto: {
  is_frozen?: unknown;
  frozen_by_customer?: unknown;
  frozen_at?: unknown;
  account_status?: unknown;
}): boolean {
  if (dto.is_frozen === true || dto.frozen_by_customer === true) return true;
  if (
    typeof dto.account_status === 'string' &&
    dto.account_status.trim().toUpperCase() === 'FROZEN'
  ) {
    return true;
  }
  if (typeof dto.is_frozen === 'boolean') return false;
  return typeof dto.frozen_at === 'string' && dto.frozen_at.trim().length > 0;
}

function normalizeCustomerStatus(dto: CustomerAccountDto): UserStatus {
  // The customer report counts an unfinished sign-up as incomplete whatever its status.
  if (dto.registration_complete === false) return 'pending';
  const status = dto.account_status?.trim().toUpperCase();
  // A finished sign-up that isn't active is inactive, matching the report's count.
  if (dto.registration_complete === true && status === 'INACTIVE') return 'suspended';
  if (status === 'ACTIVE') return 'active';
  if (
    // Can't sign in: frozen, waiting on a closure decision, or closed.
    status === 'FROZEN' ||
    status === 'DELETION_REQUESTED' ||
    status === 'CLOSED' ||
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
  if (typeof dto.kyc_tier === 'number') {
    return dto.kyc_tier > 0 ? `Tier ${Math.min(3, Math.floor(dto.kyc_tier))}` : null;
  }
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
  if (params.user_type) query.set('user_type', params.user_type);
  if (typeof params.is_frozen === 'boolean') query.set('is_frozen', String(params.is_frozen));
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
    isFrozen: isCustomerFrozen(dto),
    frozenByCustomer:
      dto.frozen_by_customer === true ||
      (dto.frozen_by_customer == null && Boolean(dto.frozen_by) && dto.frozen_by === dto.id),
    tier: deriveCustomerTier(dto),
    walletBalance: null,
    joinedDate: dto.created_at ?? dto.data_joined ?? '',
    lastLogin: dto.last_login ?? null,
    customerRef: dto.user_txn_ref ?? null,
    bvnVerified:
      typeof dto.bvn_verified === 'boolean' ? dto.bvn_verified : Boolean(dto.bvn?.trim()),
  };
}

export function mapAdminStaffDto(dto: AdminStaffDto): AdminUser {
  const fullName = [dto.staffFirstName?.trim(), dto.staffLastName?.trim()]
    .filter(Boolean)
    .join(' ');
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

/**
 * The total the customer list reports in `meta.total`, or null when the response has none.
 * Unlike `parseCustomersResponse`, it never falls back to counting the rows on the page.
 */
export function parseCustomersTotal(payload: unknown): number | null {
  if (!isRecord(payload)) return null;
  const envelope = unwrapDataEnvelope(payload);
  const meta = isRecord(envelope.meta) ? (envelope.meta as CustomerPaginationMetaDto) : undefined;
  const total = meta?.total;
  return typeof total === 'number' && Number.isInteger(total) && total >= 0 ? total : null;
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

  const items = rawItems
    .filter(isRecord)
    .map((item) => mapCustomerAccountDto(item as unknown as CustomerAccountDto));
  const rawMeta = isRecord(envelope.meta)
    ? (envelope.meta as CustomerPaginationMetaDto)
    : undefined;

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
  const frozenAccounts = customers.filter((user) => user.isFrozen).length;
  const activeFrozenAccounts = customers.filter(
    (user) => user.isFrozen && user.status === 'active',
  ).length;
  const adminUsers = admins.length;
  const activeAdmins = admins.filter((admin) => admin.status === 'active').length;

  return {
    totalCustomers: customers.length,
    activeCustomers,
    incompleteRegistrations,
    inactiveCustomers,
    frozenAccounts,
    activeFrozenAccounts,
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

  const activeCustomers = toCount(data.activeCustomers);
  const incompleteRegistrations = toCount(data.incompleteRegistrations);
  const inactiveCustomers = toCount(data.inactiveCustomers);
  const rawTotal = data.totalCustomers ?? data.total;
  const totalCustomers =
    rawTotal !== undefined
      ? toCount(rawTotal)
      : activeCustomers + incompleteRegistrations + inactiveCustomers;
  const rawFrozen = data.frozenAccounts ?? data.frozenCustomers ?? data.frozen;
  const frozenAccounts = rawFrozen !== undefined ? toCount(rawFrozen) : undefined;
  const rawActiveFrozen = data.activeFrozenAccounts ?? data.activeFrozenCustomers;
  const activeFrozenAccounts = rawActiveFrozen !== undefined ? toCount(rawActiveFrozen) : undefined;

  return {
    totalCustomers,
    activeCustomers,
    incompleteRegistrations,
    inactiveCustomers,
    ...(frozenAccounts !== undefined ? { frozenAccounts } : {}),
    ...(activeFrozenAccounts !== undefined ? { activeFrozenAccounts } : {}),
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

  const address =
    readStr(profile, 'residential_address') ||
    readStr(profile, 'address') ||
    readStr(profile, 'home_address') ||
    null;
  const rawBvn = readStr(profile, 'bvn_masked') || readStr(profile, 'bvn');
  const bvnMasked = rawBvn
    ? rawBvn.includes('*')
      ? rawBvn
      : rawBvn.length >= 4
        ? `${'*'.repeat(Math.max(4, rawBvn.length - 4))}${rawBvn.slice(-4)}`
        : rawBvn
    : null;

  return {
    user: {
      id,
      name: fullName,
      firstName,
      otherNames,
      lastName,
      email: readStr(profile, 'email', '—'),
      phone: readStr(profile, 'phone', '—'),
      role: 'customer',
      status,
      rawStatus,
      isFrozen: isCustomerFrozen(profile),
      frozenByCustomer: profile.frozen_by_customer === true,
      frozenAt: readStr(profile, 'frozen_at') || null,
      frozenBy: readStr(profile, 'frozen_by') || null,
      frozenReason: readStr(profile, 'frozen_reason') || null,
      frozenReference:
        readStr(profile, 'freeze_reference') || readStr(profile, 'frozen_reference') || null,
      frozenCallbackStatus:
        readStr(profile, 'frozen_callback_status') || readStr(profile, 'callback_status') || null,
      address,
      dateOfBirth: readStr(profile, 'date_of_birth') || readStr(profile, 'dob') || null,
      gender: readStr(profile, 'gender') || null,
      nin: readStr(profile, 'nin') || null,
      bvnMasked,
      tier: formatKycTier(profile.kyc_level, profile.kyc_level_name),
      walletBalance: null,
      joinedDate: readStr(profile, 'created_at'),
      lastLogin: readStr(profile, 'last_login') || null,
      customerRef: customerRef === '—' ? null : customerRef,
      bvnVerified: Boolean(profile.bvn_provided),
    },
    customerRef,
    accountNumber,
    address,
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
  const category = readStr(item, 'category', 'PERSONAL').toUpperCase() as NonNullable<
    Loan['category']
  >;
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
  if (normalized === 'LOST_DEVICE' || normalized === 'SUSPECTED_FRAUD' || normalized === 'OTHER') {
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

const KYC_DOCUMENT_KIND_LABEL: Record<string, string> = {
  IDENTIFICATION: 'Government ID',
  PASSPORT_PHOTO: 'Passport photograph',
  PROOF_OF_ADDRESS: 'Proof of address',
  CAC: 'CAC registration documents',
  CAC_DOCUMENT: 'CAC registration documents',
  CAC_REGISTRATION: 'CAC registration documents',
};

const KYC_DOCUMENT_TYPE_LABEL: Record<string, string> = {
  DRIVERS_LICENSE: "Driver's license",
  NIN: 'NIN slip',
  NIN_SLIP: 'NIN slip',
  NATIONAL_ID: 'National ID',
  INTERNATIONAL_PASSPORT: 'International passport',
  VOTERS_CARD: "Voter's card",
  UTILITY_BILL: 'Utility bill',
  BANK_STATEMENT: 'Bank statement',
};

function formatKycEnumLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatKycDocumentTitle(kind: string, documentType: string): string {
  const kindKey = kind.trim().toUpperCase();
  const typeKey = documentType.trim().toUpperCase();
  const kindLabel =
    KYC_DOCUMENT_KIND_LABEL[kindKey] ?? (kind ? formatKycEnumLabel(kind) : 'KYC document');
  if (!typeKey) return kindLabel;
  const typeLabel = KYC_DOCUMENT_TYPE_LABEL[typeKey] ?? formatKycEnumLabel(documentType);
  return `${kindLabel} · ${typeLabel}`;
}

function inferFileTypeFromName(fileName: string): string {
  const match = /\.([a-z0-9]{2,5})$/i.exec(fileName.trim());
  return match ? match[1].toUpperCase() : 'FILE';
}

function readSafeHttpUrl(record: Record<string, unknown>, key: string): string | null {
  const value = readStr(record, key);
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/** Parses `GET /api/user/admin/customers/:id/documents`. */
export function parseCustomerKycDocumentsResponse(payload: unknown): CustomerKycDocumentsResult {
  if (!isRecord(payload)) {
    return {
      userId: '',
      documentsId: null,
      overallStatus: null,
      documents: [],
      linksExpireAt: null,
    };
  }

  const data = unwrapDataEnvelope(payload);
  const rawDocs = Array.isArray(data.documents) ? data.documents : [];
  const documents: CustomerKycDocument[] = rawDocs.filter(isRecord).map((item, idx) => {
    const kind = readStr(item, 'kind');
    const documentType = readStr(item, 'documentType') || readStr(item, 'document_type');
    const fileName =
      readStr(item, 'fileName') ||
      readStr(item, 'file_name') ||
      `${(kind || 'document').toLowerCase()}-${idx + 1}`;
    const uploadedRaw =
      readStr(item, 'uploadedAt') ||
      readStr(item, 'uploaded_at') ||
      readStr(item, 'createdAt') ||
      readStr(item, 'created_at');

    return {
      id: readStr(item, 'id') || `${kind || 'doc'}-${idx}`,
      kind: kind || null,
      documentType: documentType || null,
      identificationNumber:
        readStr(item, 'identificationNumber') || readStr(item, 'identification_number') || null,
      verificationStatus:
        readStr(item, 'verificationStatus') || readStr(item, 'verification_status') || null,
      verifiedBy: readStr(item, 'verifiedBy') || readStr(item, 'verified_by') || null,
      verifiedAt: readStr(item, 'verifiedAt') || readStr(item, 'verified_at') || null,
      title: formatKycDocumentTitle(kind, documentType),
      fileName,
      fileType: readStr(item, 'fileType') || inferFileTypeFromName(fileName),
      fileSize: readStr(item, 'fileSize') || readStr(item, 'file_size') || null,
      uploadedAt: uploadedRaw ? formatShortDate(uploadedRaw) : null,
      viewUrl: readSafeHttpUrl(item, 'viewUrl') ?? readSafeHttpUrl(item, 'view_url'),
      downloadUrl: readSafeHttpUrl(item, 'downloadUrl') ?? readSafeHttpUrl(item, 'download_url'),
    };
  });

  return {
    userId: readStr(data, 'userId') || readStr(data, 'user_id'),
    documentsId: readStr(data, 'documentsId') || readStr(data, 'documents_id') || null,
    overallStatus: readStr(data, 'overallStatus') || readStr(data, 'overall_status') || null,
    documents,
    linksExpireAt: readStr(data, 'linksExpireAt') || readStr(data, 'links_expire_at') || null,
  };
}

const KYC_CORRECTION_FIELD_LABELS: Record<string, string> = {
  first_name: 'First name',
  other_names: 'Other names',
  last_name: 'Last name',
  date_of_birth: 'Date of birth',
  phone: 'Phone number',
  address: 'Residential address',
};

export function formatKycCorrectionFieldLabel(field: string): string {
  return (
    KYC_CORRECTION_FIELD_LABELS[field] ??
    field.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function normalizeKycCorrectionStatus(raw: string): KycCorrectionStatus {
  const upper = raw.trim().toUpperCase();
  if (upper === 'APPLIED' || upper === 'REJECTED') return upper;
  return 'PENDING';
}

function readStringValueMap(raw: unknown): Record<string, string | null> {
  if (!isRecord(raw)) return {};
  const result: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined) {
      result[key] = null;
    } else if (typeof value === 'string') {
      result[key] = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      result[key] = String(value);
    }
  }
  return result;
}

function parseKycCorrectionItem(raw: Record<string, unknown>): KycCorrectionRecord {
  const customerObj = isRecord(raw.user) ? raw.user : isRecord(raw.customer) ? raw.customer : null;
  const customerNameFromNested = customerObj
    ? [
        readStr(customerObj, 'first_name') || readStr(customerObj, 'firstName'),
        readStr(customerObj, 'other_names') || readStr(customerObj, 'otherNames'),
        readStr(customerObj, 'last_name') || readStr(customerObj, 'lastName'),
      ]
        .filter(Boolean)
        .join(' ') || readStr(customerObj, 'name')
    : '';
  const customerName =
    readStr(raw, 'customer_name') || readStr(raw, 'customerName') || customerNameFromNested || null;

  return {
    id: readStr(raw, 'id'),
    userId: readStr(raw, 'user_id') || readStr(raw, 'userId'),
    customerName,
    status: normalizeKycCorrectionStatus(readStr(raw, 'status')),
    previousValues: readStringValueMap(raw.previous_values ?? raw.previousValues),
    newValues: readStringValueMap(raw.new_values ?? raw.newValues),
    reason: readStr(raw, 'reason'),
    evidenceRef: readStr(raw, 'evidence_ref') || readStr(raw, 'evidenceRef'),
    requestedBy: readStr(raw, 'requested_by') || readStr(raw, 'requestedBy'),
    requestedByName: readStr(raw, 'requested_by_name') || readStr(raw, 'requestedByName') || null,
    requestedByEmail: readStr(raw, 'requested_by_email') || readStr(raw, 'requestedByEmail'),
    reviewedBy: readStr(raw, 'reviewed_by') || readStr(raw, 'reviewedBy') || null,
    reviewedByEmail: readStr(raw, 'reviewed_by_email') || readStr(raw, 'reviewedByEmail') || null,
    reviewedAt: readStr(raw, 'reviewed_at') || readStr(raw, 'reviewedAt') || null,
    reviewNote: readStr(raw, 'review_note') || readStr(raw, 'reviewNote') || null,
    createdAt: readStr(raw, 'created_at') || readStr(raw, 'createdAt'),
    updatedAt: readStr(raw, 'updated_at') || readStr(raw, 'updatedAt'),
  };
}

/** Parses `{ success, data }` for a single KYC correction record. */
export function parseKycCorrectionResponse(payload: unknown): KycCorrectionRecord {
  if (!isRecord(payload)) {
    throw new Error('Unable to process KYC correction response. Please try again.');
  }
  const data = unwrapDataEnvelope(payload);
  return parseKycCorrectionItem(data);
}

/** Parses `{ success, data: [...] }` from `GET /api/user/admin/kyc-corrections`. */
export function parseKycCorrectionsListResponse(payload: unknown): KycCorrectionRecord[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord).map(parseKycCorrectionItem);
  }
  if (!isRecord(payload)) return [];
  const data = payload.data;
  if (Array.isArray(data)) {
    return data.filter(isRecord).map(parseKycCorrectionItem);
  }
  if (isRecord(data)) {
    const nested = Array.isArray(data.data)
      ? data.data
      : Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.corrections)
          ? data.corrections
          : [];
    return nested.filter(isRecord).map(parseKycCorrectionItem);
  }
  return [];
}
