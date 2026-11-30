import { Suspense } from 'react';
import type { Metadata } from 'next';
import { UsersView } from '@/features/users';
import { isLiveUsersApi } from '@/features/users/server';
import CustomersLoading from './loading';

export const metadata: Metadata = {
  title: 'Customers',
  robots: { index: false, follow: false },
};

export default function CustomersPage() {
  return (
    <Suspense fallback={<CustomersLoading />}>
      <UsersView isLiveApi={isLiveUsersApi()} />
    </Suspense>
  );
}
