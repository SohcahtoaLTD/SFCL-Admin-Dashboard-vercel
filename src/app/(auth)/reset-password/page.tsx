import { Suspense } from 'react';
import type { Metadata } from 'next';
import { FirstPasswordView } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Set your password',
  robots: { index: false, follow: false },
};

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawEmail = Array.isArray(params.email) ? params.email[0] : params.email;
  return <FirstPasswordView initialEmail={rawEmail?.trim() ?? ''} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<FirstPasswordView />}>
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}
