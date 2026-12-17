import type { StatusTone } from '@/components/ui/status-badge';
import type { AdminDisplayStatus } from './types/admin-user';

export const ADMIN_STATUS_TONE: Record<AdminDisplayStatus, StatusTone> = {
  active: 'success',
  invited: 'warning',
  inactive: 'error',
  unknown: 'neutral',
};

export const ADMIN_STATUS_LABEL: Record<AdminDisplayStatus, string> = {
  active: 'Active',
  invited: 'Invited',
  inactive: 'Inactive',
  unknown: 'Unknown',
};
