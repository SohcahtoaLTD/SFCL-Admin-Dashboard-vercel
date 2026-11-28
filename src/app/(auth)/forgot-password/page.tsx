import type { Metadata } from 'next';
import { ResetPasswordView } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Reset Password',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <ResetPasswordView />;
}
