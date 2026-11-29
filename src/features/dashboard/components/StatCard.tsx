import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';

interface StatCardProps {
  label: string;
  value: string;
  caption: string;
  iconSrc: string;
}

function StatCard({ label, value, caption, iconSrc }: StatCardProps) {
  return (
    <div className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-body text-[15px] leading-[165%] font-medium text-ink-strong">{label}</span>
        <Image src={iconSrc} alt="" width={35} height={35} className="size-[35px] shrink-0" />
      </div>
      <span className="font-numeric text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-ink-strong tabular-nums">
        {value}
      </span>
      <span className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">{caption}</span>
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div
      className="flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="size-9 rounded-full" />
      </div>
      <Skeleton className="h-9 w-24" />
      <Skeleton className="h-3 w-36" />
    </div>
  );
}

function DashboardStatsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <StatCardSkeleton key={index} />
      ))}
    </div>
  );
}

export { DashboardStatsSkeleton, StatCard, StatCardSkeleton };
