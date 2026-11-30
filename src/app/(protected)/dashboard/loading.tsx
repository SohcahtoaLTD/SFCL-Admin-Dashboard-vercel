import { Skeleton } from '@/components/ui/skeleton';
import {
  NeedsAttentionPanelSkeleton,
  RecentTransactionsPanelSkeleton,
  StatCardSkeleton,
} from '@/features/dashboard';

export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)}
      </div>
      <div className="grid grid-cols-1 gap-4.5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Skeleton className="h-80 rounded-2xl" />
        <NeedsAttentionPanelSkeleton />
      </div>
      <RecentTransactionsPanelSkeleton />
    </div>
  );
}
