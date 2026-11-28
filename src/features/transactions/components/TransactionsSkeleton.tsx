import { Skeleton } from '@/components/ui/skeleton';

function TransactionTableRowsSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, index) => (
        <tr key={index} aria-hidden="true">
          <td className="px-5 py-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-24" />
              </div>
            </div>
          </td>
          <td className="px-5 py-3">
            <Skeleton className="h-3 w-28" />
          </td>
          <td className="px-5 py-3">
            <Skeleton className="h-3 w-16" />
          </td>
          <td className="px-5 py-3">
            <Skeleton className="h-3.5 w-24" />
          </td>
          <td className="px-5 py-3">
            <Skeleton className="h-6 w-20 rounded-full" />
          </td>
          <td className="px-5 py-3">
            <Skeleton className="h-3 w-28" />
          </td>
        </tr>
      ))}
    </>
  );
}

function TransactionsTableCardSkeleton() {
  return (
    <div
      aria-label="Loading transactions table"
      className="flex flex-col overflow-hidden rounded-card border border-neutral-25 bg-cream"
    >
      {/* Direction tabs */}
      <div className="flex gap-5 border-b border-neutral-25 px-5 py-2.5" aria-hidden="true">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-20" />
      </div>

      {/* Status pills + search/filter toolbar */}
      <div
        className="flex flex-col gap-3 border-b border-neutral-25 px-5 py-4 md:flex-row md:items-center md:justify-between"
        aria-hidden="true"
      >
        <div className="flex flex-wrap gap-4">
          <Skeleton className="h-[30px] w-14 rounded-full" />
          <Skeleton className="h-[30px] w-24 rounded-full" />
          <Skeleton className="h-[30px] w-20 rounded-full" />
          <Skeleton className="h-[30px] w-16 rounded-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-full rounded-full sm:w-[20rem]" />
          <Skeleton className="h-10 w-24 rounded-full" />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] table-fixed border-collapse">
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[18%]" />
            <col className="w-[14%]" />
            <col className="w-[14%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-neutral-25 text-left" aria-hidden="true">
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-20" />
              </th>
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-20" />
              </th>
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-12" />
              </th>
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-16" />
              </th>
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-14" />
              </th>
              <th className="px-5 py-3">
                <Skeleton className="h-3.5 w-12" />
              </th>
            </tr>
          </thead>
          <tbody>
            <TransactionTableRowsSkeleton rows={8} />
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between border-t border-neutral-50 px-5 py-4" aria-hidden="true">
        <Skeleton className="h-4 w-24" />
        <div className="flex gap-2">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="size-8 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export { TransactionTableRowsSkeleton, TransactionsTableCardSkeleton };
