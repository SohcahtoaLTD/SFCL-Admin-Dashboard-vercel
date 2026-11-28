import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DashboardView } from '@/features/dashboard';
import DashboardLoading from './loading';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardView />
    </Suspense>
  );
}
