import { AvatarInitials } from '@/components/ui/avatar-initials';
import { cn } from '@/lib/utils';
import type { AdminUser } from '../types/admin-user';

const MAX_VISIBLE = 4;

/** Overlapping initials. Decorative: show or announce the names beside it. */
export function AvatarStack({ admins }: { admins: readonly AdminUser[] }) {
  const visible = admins.slice(0, MAX_VISIBLE);
  const hiddenCount = admins.length - visible.length;

  return (
    <span aria-hidden="true" className="isolate inline-flex shrink-0 items-center">
      {visible.map((admin, index) => (
        <span
          key={admin.staffId}
          className={cn('relative', index > 0 && '-ml-2')}
          // Each avatar sits on top of the next one.
          style={{ zIndex: MAX_VISIBLE - index }}
        >
          <AvatarInitials
            name={admin.fullName}
            size="sm"
            className="size-7 border-base-white bg-neutral-50 text-[10px] text-ink-strong"
          />
        </span>
      ))}
      {hiddenCount > 0 && (
        <span className="ml-1.5 shrink-0 font-body text-xs font-semibold whitespace-nowrap text-neutral-400">
          +{hiddenCount}
        </span>
      )}
    </span>
  );
}
