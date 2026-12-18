'use client';

import { AvatarInitials } from '@/components/ui/avatar-initials';
import {
  DetailAmount,
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import type { AdminUser, UserStatus } from '../types/user';
import { formatJoinedDate } from '../utils';

const STATUS_TONE: Record<UserStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  suspended: 'error',
};

const STATUS_LABEL: Record<UserStatus, string> = {
  active: 'Active',
  pending: 'Incomplete',
  suspended: 'Inactive',
};

interface UserDetailSheetProps {
  user: AdminUser | null;
  onOpenChange: (open: boolean) => void;
}

function UserDetailSheet({ user: selected, onOpenChange }: UserDetailSheetProps) {
  const user = useRetainedValue(selected);

  if (!user) return null;

  return (
    <DetailSheet open={selected !== null} onOpenChange={onOpenChange}>
      <DetailSheetHeader
        icon={<AvatarInitials name={user.name} size="default" />}
        title={user.name}
        badge={
          <StatusBadge tone={STATUS_TONE[user.status]}>{STATUS_LABEL[user.status]}</StatusBadge>
        }
        subtitle={user.email}
        closeLabel="Close user details"
      />

      <DetailSheetBody>
        <DetailAmount label="Account balance" amount={user.walletBalance ?? 0} />

        <DetailCard>
          <DetailRow label="Phone" value={user.phone} />
          <DetailRow label="Tier" value={user.tier ?? 'No tier'} />
          <DetailRow
            label="BVN"
            value={
              user.bvnVerified === false
                ? 'Unverified'
                : user.status === 'pending'
                  ? 'Unverified'
                  : 'Verified'
            }
          />
          <DetailRow label="Registered" value={formatJoinedDate(user.joinedDate)} />
          <DetailRow
            label="Last login"
            value={formatJoinedDate(user.lastLogin || user.joinedDate)}
          />
        </DetailCard>
      </DetailSheetBody>
    </DetailSheet>
  );
}

export { UserDetailSheet };
