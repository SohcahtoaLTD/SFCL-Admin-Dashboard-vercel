import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success-25 text-success-700',
  warning: 'bg-warning-50 text-warning-700',
  error: 'bg-error-50 text-error-700',
  info: 'bg-info-25 text-info-700',
  neutral: 'bg-neutral-50 text-neutral-500',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  info: 'bg-info-500',
  neutral: 'bg-neutral-400',
};

interface StatusBadgeProps {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
}

function StatusBadge({ tone, children, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-[25px] w-fit items-center gap-[6px] rounded-full px-3 py-1 font-body text-[11px] leading-[150%] font-bold whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-[5px] shrink-0 rounded-full', DOT_CLASSES[tone])} />
      {children}
    </span>
  );
}

export { StatusBadge };
export type { StatusTone };
