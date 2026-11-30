import type {
  AdminStaffDto,
  AdminUser,
  CustomerAccountDto,
  CustomerListParams,
  CustomerOverviewSummary,
  CustomerPaginationMetaDto,
  PaginatedCustomers,
  UserStatus,
} from './types/user';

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
  if (status === 'SUSPENDED' || status === 'INACTIVE' || status === 'DEACTIVATED' || status === 'DISABLED') {
    return 'suspended';
  }
  if (status === 'PENDING' || status === 'INCOMPLETE') {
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
