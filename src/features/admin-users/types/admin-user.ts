export type AdminUserType = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';

/** `UNKNOWN`: the API sent no status, or one this app doesn't recognise. */
export type AdminAccountStatus =
  'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'BANNED' | 'BLOCKED' | 'UNKNOWN';

export type AdminDisplayStatus = 'active' | 'invited' | 'inactive' | 'unknown';

export type AdminStatusFilter = 'all' | Exclude<AdminDisplayStatus, 'unknown'>;

export interface AdminUserRoleDto {
  id: string;
  name?: string | null;
  description?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminBusinessUnitDto {
  id: string;
  business_unit_name?: string | null;
  description?: string | null;
  created_by?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminOfficeBranchDto {
  id: string;
  branch_name?: string | null;
  branch_code?: string | null;
  created_by?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminUserDto {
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
  roles?: AdminUserRoleDto | null;
  business_unit?: AdminBusinessUnitDto | null;
  office_branch?: AdminOfficeBranchDto | null;
  permissions?: unknown;
}

export interface AdminUser {
  staffId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  avatar: string | null;
  activationStatus: boolean;
  userType: AdminUserType;
  accountStatus: AdminAccountStatus;
  displayStatus: AdminDisplayStatus;
  roleId: string | null;
  roleName: string | null;
  roleDescription: string | null;
  businessUnitId: string | null;
  businessUnitName: string | null;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastLogin: string | null;
  permissions?: string[];
}

export interface AdminUsersSummary {
  total: number;
  active: number;
  inactive: number;
  invited: number;
  staffCount: number;
  adminCount: number;
  superAdminCount: number;
}

export interface AdminRoleOption {
  id: string;
  name: string;
  description: string | null;
  permissions?: string[];
}

export interface AdminBusinessUnitOption {
  id: string;
  name: string;
  description: string | null;
}

export interface AdminOfficeBranchOption {
  id: string;
  name: string;
  code: string | null;
}

export interface CreateAdminUserPayload {
  staffFirstName: string;
  staffLastName: string;
  staffEmail: string;
  user_type: 'ADMIN' | 'STAFF';
  role: string;
  business_unit: string;
  office_branch: string;
}

export interface UpdateAdminUserPayload {
  role?: string;
  business_unit?: string;
  office_branch?: string;
}
