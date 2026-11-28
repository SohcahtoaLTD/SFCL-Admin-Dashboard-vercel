import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Skeleton } from '@/components/ui/skeleton';
import {
  buildInvestmentProductSummaries,
  InvestmentsView,
  type Investment,
} from '@/features/investments';
import { getAllInvestments } from '@/features/investments/server';

export const metadata: Metadata = {
  title: 'Investments',
  robots: { index: false, follow: false },
};

function InvestmentsFallback() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 rounded-lg border border-neutral-25 bg-cream p-4"
          >
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-[520px] rounded-2xl" />
    </div>
  );
}

async function InvestmentsContent() {
  let investments: Investment[] = [];
  let initialError: string | null = null;

  try {
    investments = await getAllInvestments();
  } catch (err) {
    initialError =
      err instanceof Error ? err.message : 'Unable to load investments. Please try again.';
  }

  const productSummaries = buildInvestmentProductSummaries(investments);

  return (
    <InvestmentsView
      investments={investments}
      productSummaries={productSummaries}
      initialError={initialError}
    />
  );
}

export default function InvestmentsPage() {
  return (
    <Suspense fallback={<InvestmentsFallback />}>
      <InvestmentsContent />
    </Suspense>
  );
}
