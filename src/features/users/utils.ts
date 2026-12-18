import type { AdminUser } from './types/user';

export function formatJoinedDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export interface UserSummary {
  total: number;
  active: number;
  admins: number;
  suspended: number;
}

export function summarizeUsers(users: AdminUser[]): UserSummary {
  return users.reduce<UserSummary>(
    (summary, user) => {
      summary.total += 1;
      if (user.status === 'active') summary.active += 1;
      if (user.status === 'suspended') summary.suspended += 1;
      if (user.role === 'admin') summary.admins += 1;
      return summary;
    },
    { total: 0, active: 0, admins: 0, suspended: 0 },
  );
}
