import { Skeleton } from '@/components/ui/skeleton';

export default function AuditTrailLoading() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <Skeleton className="h-[520px] rounded-2xl" />
    </div>
  );
}
