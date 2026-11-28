import { connection } from 'next/server';
import { getInvestments } from '@/features/investments/server';
import { getLoans } from '@/features/loans/server';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { RecentActivityTable } from './RecentActivityTable';

const RECENT_ACTIVITY_PER_PAGE = 25;

async function RecentActivityPanel() {
  await connection();

  let investments: Awaited<ReturnType<typeof getInvestments>>['data'] = [];
  let loans: Awaited<ReturnType<typeof getLoans>>['data'] = [];
  let errorMessage: string | null = null;

  try {
    const [investmentsPage, loansPage] = await Promise.all([
      getInvestments({ per_page: RECENT_ACTIVITY_PER_PAGE }),
      getLoans({ per_page: RECENT_ACTIVITY_PER_PAGE }),
    ]);
    investments = investmentsPage.data;
    loans = loansPage.data;
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : 'Unable to load recent transactions.';
  }

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-neutral-25 bg-cream p-5"
      aria-labelledby="recent-transactions-title"
    >
      <h2 id="recent-transactions-title" className="font-display text-[22px] leading-[130%] font-extrabold tracking-[-0.1px] text-black pt-2">
        Recent transactions
      </h2>
      {errorMessage ? (
        <ErrorState
          heading="We couldn't load recent transactions"
          description={errorMessage}
          className="min-h-[220px] py-8"
        />
      ) : (
        <RecentActivityTable investments={investments} loans={loans} />
      )}
    </section>
  );
}

function RecentActivityPanelSkeleton() {
  return (
    <section
      aria-label="Loading recent transactions"
      className="flex flex-col gap-4 rounded-card border border-neutral-25 bg-cream p-5"
    >
      <Skeleton className="h-7 w-52" />
      <Skeleton className="h-9 w-full" />
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 py-2" aria-hidden="true">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="hidden h-4 w-24 sm:block" />
        </div>
      ))}
    </section>
  );
}

export { RecentActivityPanel, RecentActivityPanelSkeleton };
