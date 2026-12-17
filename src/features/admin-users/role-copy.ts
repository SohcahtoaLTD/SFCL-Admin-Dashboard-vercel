import type { AdminRoleOption } from './types/admin-user';

/** Plain-language copy for the built-in roles, keyed by lower-cased role name. */
const ROLE_TOOLTIP_COPY: Record<string, { subtitle: string; tooltip: string }> = {
  'kyc correction officer': {
    subtitle: 'For customer service officers who propose KYC corrections',
    tooltip:
      "Propose a correction to a customer's identity details, and view or withdraw their own proposals",
  },
  'kyc correction approver': {
    subtitle: 'For the compliance lead who approves KYC corrections',
    tooltip: "Approve or reject another admin's correction",
  },
  'customer status manager': {
    subtitle: 'For operations staff who activate or deactivate customers',
    tooltip: 'Activate or deactivate a customer',
  },
  'account closure reviewer': {
    subtitle: 'For customer service staff who review closure requests',
    tooltip: 'Recommend a deletion request for approval, or decline it',
  },
  'account closure approver': {
    subtitle: 'For operations leads who approve account closures',
    tooltip: 'Approve (close the account) or decline a recommended request',
  },
  'audit investigator': {
    subtitle: 'For internal audit',
    tooltip:
      'Search the audit trail and open full request records.\nRequest a legal hold on audit records',
  },
  'audit hold approver': {
    subtitle: 'For the head of audit or legal',
    tooltip:
      "Search the audit trail and open full request records.\nApprove, reject or release another admin's legal hold",
  },
};

export function isBuiltInRole(name: string): boolean {
  return Object.hasOwn(ROLE_TOOLTIP_COPY, name.trim().toLowerCase());
}

/** The role's own description, or our copy for a built-in role without one. */
export function getRoleSubtitle(
  role: Pick<AdminRoleOption, 'name' | 'description'>,
): string | null {
  return role.description ?? ROLE_TOOLTIP_COPY[role.name.trim().toLowerCase()]?.subtitle ?? null;
}

export function getRoleMeta(role: AdminRoleOption): {
  subtitle: string | null;
  tooltip: string | null;
} {
  const mapped = ROLE_TOOLTIP_COPY[role.name.trim().toLowerCase()];
  if (mapped) {
    return {
      subtitle: role.description ?? mapped.subtitle,
      tooltip: mapped.tooltip,
    };
  }
  const fallbackTooltip =
    role.description ??
    (role.permissions && role.permissions.length > 0 ? role.permissions.join(', ') : null);
  return {
    subtitle: role.description,
    tooltip: fallbackTooltip,
  };
}
