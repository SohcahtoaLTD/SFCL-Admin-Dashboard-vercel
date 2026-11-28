import { ArrowDown, ArrowUp, Minus } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';

export type MoneyDirection = 'credit' | 'debit' | 'other';

const tones: Record<MoneyDirection, string> = {
  credit: 'border-success-100 bg-success-50 text-success-600',
  debit: 'border-error-100 bg-error-50 text-error-600',
  other: 'border-neutral-50 bg-neutral-25 text-neutral-400',
};

interface DirectionBadgeProps {
  direction: MoneyDirection;
  iconSize?: number;
  /** Size and any tone overrides, e.g. "size-8" or "size-[60px]". */
  className?: string;
}

/**
 * The circular in/out arrow beside money movements. Decorative: the direction
 * is always also given in text next to it.
 */
export function DirectionBadge({ direction, iconSize = 24, className }: DirectionBadgeProps) {
  const Icon = direction === 'credit' ? ArrowDown : direction === 'debit' ? ArrowUp : Minus;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-14.5 shrink-0 place-items-center rounded-full border',
        tones[direction],
        className,
      )}
    >
      <Icon size={iconSize} className={direction === 'other' ? undefined : 'rotate-45'} />
    </span>
  );
}
