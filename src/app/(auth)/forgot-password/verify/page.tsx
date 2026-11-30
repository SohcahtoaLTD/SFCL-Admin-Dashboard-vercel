import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ConfirmEmailView } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Confirm your email',
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <ConfirmEmailView />
    </Suspense>
  );
}
