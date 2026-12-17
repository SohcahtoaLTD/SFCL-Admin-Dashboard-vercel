import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface OverviewCardProps {
  label: string;
  /** `null`: the count could not be loaded. Shown as 0, like every card in the app. */
  value: number | null;
  caption: string;
  icon: ReactNode;
  /** Border, background and icon colours of the round icon chip. */
  chipClass: string;
  loading: boolean;
}

/** Count card shown above the admin tables. */
export function OverviewCard({
  label,
  value,
  caption,
  icon,
  chipClass,
  loading,
}: OverviewCardProps) {
  return (
    <div className="flex min-h-[150px] min-w-0 flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4.5">
      <div className="flex items-start justify-between gap-2">
        <span className="font-body text-[15px] leading-[165%] font-medium text-ink-strong">
          {label}
        </span>
        <span
          aria-hidden="true"
          className={cn('grid size-7.5 shrink-0 place-items-center rounded-full border', chipClass)}
        >
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-10 w-16" />
      ) : (
        <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-ink-strong tabular-nums">
          {value ?? 0}
        </span>
      )}
      <span className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">
        {caption}
      </span>
    </div>
  );
}
