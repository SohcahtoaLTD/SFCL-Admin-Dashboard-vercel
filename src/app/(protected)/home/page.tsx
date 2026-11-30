import type { Metadata } from 'next';
import { DashboardView } from '@/features/dashboard';

export const metadata: Metadata = {
  title: 'Home',
  robots: { index: false, follow: false },
};

export default function HomePage() {
  return <DashboardView />;
}
