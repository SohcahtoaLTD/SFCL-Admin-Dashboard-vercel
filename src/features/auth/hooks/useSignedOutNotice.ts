'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { isSignOutReason, SIGN_OUT_REASON_PARAM, type SignOutReason } from '@/lib/sign-out-reason';
import type { AuthFeedback } from '../components/AuthErrorAlert';

const INACTIVITY_NOTICE: AuthFeedback = {
  variant: 'info',
  message: 'You were signed out due to inactivity.',
};

/**
 * Explains a sign-out once on arrival at Login, then removes the reason from
 * the URL so a refresh or shared link does not repeat it.
 */
export function useSignedOutNotice(): AuthFeedback | undefined {
  const searchParams = useSearchParams();
  const [reason] = useState<SignOutReason | null>(() => {
    const value = searchParams.get(SIGN_OUT_REASON_PARAM);
    return isSignOutReason(value) ? value : null;
  });

  useEffect(() => {
    if (!reason) return;
    if (reason === 'user') toast.success('Logged out successfully', { id: 'signed-out' });
    const url = new URL(window.location.href);
    url.searchParams.delete(SIGN_OUT_REASON_PARAM);
    window.history.replaceState(window.history.state, '', url);
  }, [reason]);

  return reason === 'inactivity' ? INACTIVITY_NOTICE : undefined;
}
