import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SetPasswordView } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Set Password',
  robots: { index: false, follow: false },
};

export default function NewPasswordPage() {
  return (
    <Suspense>
      <SetPasswordView />
    </Suspense>
  );
}
