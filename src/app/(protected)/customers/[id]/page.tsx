import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomerDetailView } from '@/features/users';
import { getCustomerActivity, getCustomerProfile } from '@/features/users/server';

export const metadata: Metadata = {
  title: 'Customer',
  robots: { index: false, follow: false },
};

function CustomerDetailFallback() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <Skeleton className="h-8 w-40 rounded-md" />
      <Skeleton className="h-[220px] rounded-2xl" />
      <Skeleton className="h-[360px] rounded-2xl" />
    </div>
  );
}

async function CustomerDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCustomerProfile(id);
  if (!profile) notFound();

  // Same arguments as inside getCustomerProfile, so this reuses that request's cached result.
  const { transactions, investments, loans, unavailable } = await getCustomerActivity(
    profile.user.email,
    profile.user.id,
  );

  return (
    <CustomerDetailView
      profile={profile}
      transactions={transactions}
      investments={investments}
      loans={loans}
      unavailable={unavailable}
    />
  );
}

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<CustomerDetailFallback />}>
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}
