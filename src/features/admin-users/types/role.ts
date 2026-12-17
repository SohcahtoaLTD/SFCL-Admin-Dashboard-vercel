import type { AdminUser } from './admin-user';

export interface Permission {
  id: string;
  /** The exact code the backend checks, e.g. `audit-log:read`. Never editable. */
  code: string;
  description: string | null;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: Permission[];
}

export interface CreateRolePayload {
  name: string;
  description?: string;
  permissions: string[];
}

/** Only what is sent changes, but `permissions` replaces the whole list. */
export type UpdateRolePayload = Partial<CreateRolePayload>;

export interface RoleRow extends Role {
  /** The Super Admin row: an admin type shown beside the roles, not a role the API can edit. */
  isSuperAdmin: boolean;
  /** One of the roles the product ships with, as opposed to one created here. */
  isBuiltIn: boolean;
  /** `null` while the admin list is loading or could not be loaded. */
  holders: AdminUser[] | null;
}

export interface PermissionRow extends Permission {
  label: string;
  area: string;
  /** `null` when the roles could not be loaded. */
  roleNames: string[] | null;
  holders: AdminUser[] | null;
}
