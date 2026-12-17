import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { DashboardView } from '@/features/dashboard';
import DashboardLoading from './loading';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

async function DashboardContent() {
  await connection();
  return <DashboardView />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
