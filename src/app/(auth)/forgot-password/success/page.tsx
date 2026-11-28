import type { Metadata } from 'next';
import { PasswordUpdatedView } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Password updated',
  robots: { index: false, follow: false },
};

export default function PasswordUpdatedPage() {
  return <PasswordUpdatedView />;
}
