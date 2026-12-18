export type UserRole = 'customer' | 'admin';

export type UserStatus = 'active' | 'suspended' | 'pending';

export interface AdminUser {
  id: string;
  name: string;
  /** Name parts as stored, when the source returns them separately. */
  firstName?: string;
  otherNames?: string;
  lastName?: string;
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
  frozenReference?: string | null;
  frozenCallbackStatus?: string | null;
  address?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nin?: string | null;
  bvnMasked?: string | null;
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
  bvn_verified?: boolean | null;
  has_nin?: boolean | null;
  kyc_tier?: number | null;
  kyc_tier_name?: string | null;
  registration_complete?: boolean | null;
  frozen_by?: string | null;
  documents_verified?: string | null;
  proof_of_address_verification_status?: string | null;
  identification_doc_verification_status?: string | null;
  is_frozen?: boolean | null;
  frozen_by_customer?: boolean | null;
  frozen_at?: string | null;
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
  /** `USER` limits the list to customers, the same set the customer report counts. */
  user_type?: 'USER';
  /** `true` returns only frozen accounts, `false` only accounts that aren't frozen. */
  is_frozen?: boolean;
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
  totalCustomers?: number;
  activeCustomers: number;
  incompleteRegistrations: number;
  inactiveCustomers: number;
  frozenAccounts?: number;
  activeFrozenAccounts?: number;
  adminUsers: number;
  activeAdmins: number;
}

export interface CustomerProfile {
  user: AdminUser;
  customerRef: string;
  accountNumber: string;
  address?: string | null;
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

export interface EditCustomerDetailsInput {
  firstName: string;
  lastName?: string;
  otherName?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  residentialAddress?: string;
  nin?: string;
  bvn?: string;
  reason: string;
  evidenceRef: string;
}

export type KycCorrectionStatus = 'PENDING' | 'APPLIED' | 'REJECTED';

export interface KycCorrectionPayload {
  first_name?: string;
  other_names?: string;
  last_name?: string;
  date_of_birth?: string;
  phone?: string;
  address?: string;
  reason: string;
  evidence_ref: string;
}

export interface KycCorrectionRecord {
  id: string;
  userId: string;
  customerName?: string | null;
  status: KycCorrectionStatus;
  previousValues: Record<string, string | null>;
  newValues: Record<string, string | null>;
  reason: string;
  evidenceRef: string;
  requestedBy: string;
  requestedByName?: string | null;
  requestedByEmail: string;
  reviewedBy: string | null;
  reviewedByEmail: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerKycDocument {
  id: string;
  kind?: string | null;
  documentType?: string | null;
  identificationNumber?: string | null;
  verificationStatus?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  title: string;
  fileName: string;
  fileType: string;
  fileSize?: string | null;
  uploadedAt?: string | null;
  viewUrl?: string | null;
  downloadUrl?: string | null;
}

export interface CustomerKycDocumentsResult {
  userId: string;
  documentsId: string | null;
  overallStatus: string | null;
  documents: CustomerKycDocument[];
  linksExpireAt: string | null;
}
