import { Suspense } from 'react';
import type { Metadata } from 'next';
import { UsersView } from '@/features/users';
import { isLiveUsersApi } from '@/features/users/server';
import CustomersLoading from './loading';

export const metadata: Metadata = {
  title: 'Customers',
  robots: { index: false, follow: false },
};

const VALID_STATUS_PARAMS = new Set(['all', 'active', 'pending', 'suspended', 'frozen'] as const);
type CustomerStatusParam = 'all' | 'active' | 'pending' | 'suspended' | 'frozen';

async function CustomersContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const normalized = rawStatus?.trim().toLowerCase();
  const initialStatus: CustomerStatusParam =
    normalized && VALID_STATUS_PARAMS.has(normalized as CustomerStatusParam)
      ? (normalized as CustomerStatusParam)
      : 'all';

  return <UsersView isLiveApi={isLiveUsersApi()} initialStatus={initialStatus} />;
}

export default function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<CustomersLoading />}>
      <CustomersContent searchParams={searchParams} />
    </Suspense>
  );
}
