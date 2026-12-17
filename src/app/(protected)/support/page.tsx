import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DEFAULT_SUPPORT_PER_PAGE,
  SupportRequestsView,
  type PaginatedSupportRequests,
} from '@/features/support';
import { getSupportRequests } from '@/features/support/server';

export const metadata: Metadata = {
  title: 'Support requests',
  robots: { index: false, follow: false },
};

const EMPTY_QUEUE: PaginatedSupportRequests = {
  items: [],
  page: 1,
  perPage: DEFAULT_SUPPORT_PER_PAGE,
  total: 0,
  totalPages: 1,
};

function SupportFallback() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <Skeleton className="h-[520px] rounded-2xl" />
    </div>
  );
}

async function SupportContent() {
  await connection();
  let initialData = EMPTY_QUEUE;
  let initialError: string | null = null;

  try {
    initialData = await getSupportRequests({ page: 1, per_page: DEFAULT_SUPPORT_PER_PAGE });
  } catch (error) {
    initialError =
      error instanceof Error ? error.message : 'Unable to load support requests. Please try again.';
  }

  return <SupportRequestsView initialData={initialData} initialError={initialError} />;
}

export default function SupportPage() {
  return (
    <Suspense fallback={<SupportFallback />}>
      <SupportContent />
    </Suspense>
  );
}
