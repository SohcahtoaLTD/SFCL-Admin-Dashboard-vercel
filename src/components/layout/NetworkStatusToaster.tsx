'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import {
  getNetworkStatus,
  getServerNetworkStatus,
  subscribeToNetworkStatus,
} from '@/lib/network-status';

/** One id, so the offline toast is replaced by "back online" instead of stacking. */
const NETWORK_TOAST_ID = 'network-status';
/** A drop shorter than this recovers silently, without flashing a toast. */
const OFFLINE_TOAST_DELAY_MS = 2_000;
const BACK_ONLINE_DURATION_MS = 4_000;

/**
 * Tells the user when the connection drops and when it returns. Mounted once beside
 * the app's `Toaster`; the status itself comes from `lib/network-status`.
 */
function NetworkStatusToaster() {
  const status = useSyncExternalStore(subscribeToNetworkStatus, getNetworkStatus, getServerNetworkStatus);
  const isOfflineToastShown = useRef(false);

  useEffect(() => {
    if (status === 'offline') {
      const timer = setTimeout(() => {
        isOfflineToastShown.current = true;
        toast.error('You’re offline', {
          id: NETWORK_TOAST_ID,
          description: 'Check your connection. We’ll reconnect automatically.',
          duration: Infinity,
        });
      }, OFFLINE_TOAST_DELAY_MS);
      return () => clearTimeout(timer);
    }

    // Only announce a return the user was told about.
    if (isOfflineToastShown.current) {
      isOfflineToastShown.current = false;
      // Sonner merges options into a toast with the same id, so the offline
      // description must be replaced, or it would carry over.
      toast.success('You’re back online', {
        id: NETWORK_TOAST_ID,
        description: 'Your connection has been restored.',
        duration: BACK_ONLINE_DURATION_MS,
      });
    }
  }, [status]);

  return null;
}

export { NetworkStatusToaster };
