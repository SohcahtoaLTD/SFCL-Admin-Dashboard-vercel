export default function LoansLoading() {
  return (
    <div className="flex flex-col gap-4 px-5 pt-2 pb-4" aria-busy="true" aria-label="Loading loans">
      <div className="flex flex-wrap gap-2.5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-9 w-28 animate-pulse rounded-full bg-neutral-25" />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="min-h-[126px] rounded-card border border-neutral-25 bg-cream p-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="h-4 w-28 animate-pulse rounded bg-neutral-25" />
              <div className="size-8 animate-pulse rounded-full bg-neutral-25" />
            </div>
            <div className="h-8 w-16 animate-pulse rounded bg-neutral-25" />
            <div className="mt-3 h-3 w-32 animate-pulse rounded bg-neutral-25" />
          </div>
        ))}
      </div>

      <div className="rounded-card border border-neutral-25 bg-cream p-5">
        <div className="mb-4 h-8 w-64 animate-pulse rounded bg-neutral-25" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-12 w-full animate-pulse rounded bg-neutral-25" />
          ))}
        </div>
      </div>
    </div>
  );
}
