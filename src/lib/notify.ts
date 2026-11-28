import { toast } from 'sonner';
import { ApiError, toUserFriendlyErrorMessage } from '@/lib/api-client';

/** A message that is safe to show: never a raw payload, stack or status text. */
export function getSafeErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  // Server faults say nothing useful to the user.
  if (error.status && error.status >= 500) return fallback;
  return toUserFriendlyErrorMessage(error.message, fallback);
}

/** Shows an API/mutation failure as an error toast (the web app's pattern). */
export function showErrorToast(error: unknown, fallback: string): void {
  // Plain `Error`s thrown by our own code (e.g. "Enter the 6-digit code") are user-facing,
  // but still go through the filter so a raw payload or stack never reaches a toast.
  const message =
    error instanceof ApiError
      ? getSafeErrorMessage(error, fallback)
      : toUserFriendlyErrorMessage(error instanceof Error ? error.message : undefined, fallback);
  toast.error(message);
}

export const showSuccessToast = (message: string, id?: string): void => {
  toast.success(message, id ? { id } : undefined);
};
