import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomerDetailView } from '@/features/users';
import {
  getCustomerInvestmentsTab,
  getCustomerLoansTab,
  getCustomerProfile,
  getCustomerStatusHistory,
  getCustomerTransactionsTab,
} from '@/features/users/server';
import {
  canChangeCustomerStatus,
  canFreezeCustomer,
  getCurrentUserProfile,
  isSuperAdmin,
} from '@/lib/server/auth-session';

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
  await connection();
  const { id } = await params;
  const [profile, adminProfile] = await Promise.all([
    getCustomerProfile(id),
    getCurrentUserProfile(),
  ]);
  if (!profile) notFound();

  const customerSummary = { name: profile.user.name, email: profile.user.email };
  const [transactionsPage, investmentsPage, loansPage, leasePage, statusHistory] =
    await Promise.all([
      getCustomerTransactionsTab(id, customerSummary, { page: 1, per_page: 10 }),
      getCustomerInvestmentsTab(id, { id, ...customerSummary }, { page: 1, per_page: 10 }),
      getCustomerLoansTab(id, 'loan', customerSummary, { page: 1, per_page: 10 }),
      getCustomerLoansTab(id, 'lease', customerSummary, { page: 1, per_page: 10 }),
      getCustomerStatusHistory(id),
    ]);

  return (
    <CustomerDetailView
      profile={profile}
      transactions={transactionsPage.items}
      investments={investmentsPage.items}
      loans={loansPage.items}
      leaseLoans={leasePage.items}
      initialTabPages={{
        transactions: transactionsPage,
        investments: investmentsPage,
        loans: loansPage,
        lease: leasePage,
      }}
      canChangeStatus={canChangeCustomerStatus(adminProfile)}
      canFreeze={canFreezeCustomer(adminProfile)}
      isSuperAdmin={isSuperAdmin(adminProfile)}
      initialStatusHistory={statusHistory}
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
