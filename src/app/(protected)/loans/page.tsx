import { Suspense } from 'react';
import type { Metadata } from 'next';
import {
  DEFAULT_LOANS_PER_PAGE,
  LoansView,
  type LoanSummary,
  type PaginatedLoans,
} from '@/features/loans';
import {
  getDemoLoans,
  getLoans,
  getLoansSummary,
  isLiveLoansApi,
} from '@/features/loans/server';
import LoansLoading from './loading';

export const metadata: Metadata = {
  title: 'Loans',
  robots: { index: false, follow: false },
};

const EMPTY_PAGE: PaginatedLoans = {
  data: [],
  meta: {
    total: 0,
    page: 1,
    perPage: DEFAULT_LOANS_PER_PAGE,
    lastPage: 1,
  },
};

const EMPTY_SUMMARY: LoanSummary = {
  totalApplications: 0,
  inReviewCount: 0,
  statusCounts: {
    INITIALIZED: 0,
    PENDING: 0,
    UNDER_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    DISBURSED: 0,
    CLOSED: 0,
    DEFAULTED: 0,
    WITHDRAWN: 0,
  },
  categories: [],
};

async function LoansContent({
  initialViewMode,
}: {
  initialViewMode: 'applications' | 'statement-requests';
}) {
  const isLiveApi = isLiveLoansApi();
  const mockLoans = isLiveApi ? undefined : getDemoLoans();

  let initialData = EMPTY_PAGE;
  let initialSummary = EMPTY_SUMMARY;
  let initialError: string | null = null;

  try {
    const [loansResult, summaryResult] = await Promise.all([
      getLoans({ page: 1, per_page: DEFAULT_LOANS_PER_PAGE }),
      getLoansSummary(),
    ]);
    initialData = loansResult;
    initialSummary = summaryResult;
  } catch (err: unknown) {
    initialError = err instanceof Error ? err.message : 'Unable to load loans. Please try again.';
  }

  return (
    <LoansView
      initialData={initialData}
      initialSummary={initialSummary}
      initialError={initialError}
      mockLoans={mockLoans}
      isLiveApi={isLiveApi}
      initialViewMode={initialViewMode}
    />
  );
}

export default async function LoansPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const initialViewMode = view === 'statement-requests' ? 'statement-requests' : 'applications';

  return (
    <Suspense fallback={<LoansLoading />}>
      <LoansContent initialViewMode={initialViewMode} />
    </Suspense>
  );
}
