export type UserRole = 'customer' | 'admin';

export type UserStatus = 'active' | 'suspended' | 'pending';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  rawStatus?: string;
  isFrozen?: boolean;
  frozenByCustomer?: boolean;
  frozenAt?: string | null;
  frozenBy?: string | null;
  frozenReason?: string | null;
  tier?: string | null;
  walletBalance?: number | null;
  /** ISO 8601 timestamp. */
  joinedDate: string;
  lastLogin?: string | null;
  customerRef?: string | null;
  bvnVerified?: boolean;
}

export interface CustomerAccountDto {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  other_names?: string | null;
  phone?: string | null;
  user_txn_ref?: string | null;
  email?: string | null;
  account_status?: string | null;
  created_at?: string | null;
  data_joined?: string | null;
  last_login?: string | null;
  user_type?: string | null;
  bvn?: string | null;
  nin?: string | null;
  documents_verified?: string | null;
  proof_of_address_verification_status?: string | null;
  identification_doc_verification_status?: string | null;
}

export interface CustomerPaginationMetaDto {
  total?: number;
  page?: number;
  last_page?: number;
}

export interface CustomerPaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface CustomerListParams {
  page?: number;
  per_page?: number;
}

export interface PaginatedCustomers {
  data: AdminUser[];
  meta: CustomerPaginationMeta;
}

export interface AdminStaffRoleDto {
  id?: string;
  name?: string | null;
  description?: string | null;
}

export interface AdminStaffDto {
  staffId: string;
  staffFirstName?: string | null;
  staffLastName?: string | null;
  avatar?: string | null;
  activationStatus?: boolean | null;
  staffEmail?: string | null;
  referral_code?: string | null;
  last_login?: string | null;
  user_type?: string | null;
  account_status?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  roles?: AdminStaffRoleDto | null;
}

export interface CustomerOverviewSummary {
  activeCustomers: number;
  incompleteRegistrations: number;
  inactiveCustomers: number;
  adminUsers: number;
  activeAdmins: number;
}

export interface CustomerProfile {
  user: AdminUser;
  customerRef: string;
  accountNumber: string;
  bvnVerified: boolean;
  lastLogin: string;
  accountBalance: number;
  investmentPortfolio: {
    total: number;
    activeCount: number;
    totalCount: number;
  };
  loans: {
    total: number;
    activeCount: number;
    totalCount: number;
  };
  lease: {
    total: number;
    activeCount: number;
    totalCount: number;
  };
  transactionsCount: number;
  transactionsVolume: number;
}

/** Customer activity sections whose request failed, so the page can say so instead of showing an empty list. */
export interface CustomerActivityUnavailable {
  transactions: boolean;
  investments: boolean;
  loans: boolean;
}

export interface CustomerTabPage<T> {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export type CustomerFreezeReasonCode = 'LOST_DEVICE' | 'SUSPECTED_FRAUD' | 'OTHER';

export type CustomerRestrictionAction = 'FREEZE' | 'UNFREEZE' | 'BLOCK' | 'UNBLOCK';

export type CustomerRestrictionActorType = 'CUSTOMER' | 'ADMIN' | 'SYSTEM';

export interface CustomerStatusHistoryItem {
  id: string;
  action?: CustomerRestrictionAction | null;
  actorType?: CustomerRestrictionActorType | null;
  reasonCode?: CustomerFreezeReasonCode | null;
  oldStatus: string;
  newStatus: string;
  reason: string;
  changedBy: string;
  changedAt: string;
}

export interface CustomerRestrictionEventResult {
  id: string;
  userId: string;
  action?: CustomerRestrictionAction | null;
  actorType?: CustomerRestrictionActorType | null;
  reasonCode?: CustomerFreezeReasonCode | null;
  fromStatus: string | null;
  toStatus: string | null;
  reason: string;
  changedBy: string;
  changedByEmail: string | null;
  createdAt: string;
  frozenAt?: string | null;
}

export type FreezeCustomerResult = CustomerRestrictionEventResult;

export type UnfreezeCustomerResult = CustomerRestrictionEventResult;
