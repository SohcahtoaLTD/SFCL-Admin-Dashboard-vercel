import { Skeleton } from '@/components/ui/skeleton';

function TransactionVolumeChartSkeleton() {
  return (
    <section
      aria-label="Loading transaction volume"
      className="flex min-h-[360px] flex-col gap-6 rounded-xl border border-neutral-25 bg-cream px-5 pb-5 pt-6 sm:min-h-[420px] sm:gap-7 sm:px-6 sm:pt-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-10 w-64 rounded-full" />
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      <Skeleton className="min-h-[240px] w-full flex-1 rounded-xl" />
    </section>
  );
}

export { TransactionVolumeChartSkeleton };
