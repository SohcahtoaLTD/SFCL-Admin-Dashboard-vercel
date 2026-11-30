import { cn } from '@/lib/utils';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

interface AvatarInitialsProps {
  name: string;
  size?: 'sm' | 'default';
  className?: string;
}

function AvatarInitials({ name, size = 'default', className }: AvatarInitialsProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full border border-neutral-50 bg-coffee-25 font-body font-bold text-neutral-800',
        size === 'sm' ? 'size-9 text-xs' : 'size-11 text-sm',
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

export { AvatarInitials };
