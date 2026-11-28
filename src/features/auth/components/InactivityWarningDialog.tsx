'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

/** Seconds at which the countdown is announced, without announcing every tick. */
const ANNOUNCED_SECONDS = new Set([30, 10]);

interface InactivityWarningDialogProps {
  open: boolean;
  secondsLeft: number;
  /** The timeout has elapsed; staying signed in is no longer possible. */
  hasTimedOut: boolean;
  isSigningOut: boolean;
  onStaySignedIn: () => void;
  onRetrySignOut: () => void;
}

function pluralizeSeconds(seconds: number): string {
  return seconds === 1 ? 'second' : 'seconds';
}

/** Warns before an inactivity sign-out; any deliberate dismissal counts as staying. */
export function InactivityWarningDialog({
  open,
  secondsLeft,
  hasTimedOut,
  isSigningOut,
  onStaySignedIn,
  onRetrySignOut,
}: InactivityWarningDialogProps) {
  const hasSignOutFailed = hasTimedOut && !isSigningOut;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !hasTimedOut) onStaySignedIn();
      }}
    >
      <DialogContent
        role="alertdialog"
        showCloseButton={false}
        className="max-w-[calc(100%-2rem)] gap-0 rounded-3xl bg-cream-dark p-6 text-center shadow-xl sm:max-w-lg sm:p-10"
      >
        <DialogTitle className="font-display text-2xl font-bold leading-tight text-ink-strong">
          You&apos;ve been inactive
        </DialogTitle>
        <DialogDescription className="mx-auto mt-4 max-w-sm font-body text-sm leading-relaxed font-medium text-neutral-500">
          {hasSignOutFailed ? (
            'We couldn’t sign you out. Check your connection and try again.'
          ) : hasTimedOut ? (
            'Signing you out…'
          ) : (
            <>
              You&apos;ll be signed out in{' '}
              <span className="font-bold tabular-nums text-ink-strong">{secondsLeft}</span>{' '}
              {pluralizeSeconds(secondsLeft)}.
            </>
          )}
        </DialogDescription>
        <span className="sr-only" aria-live="polite">
          {!hasTimedOut && ANNOUNCED_SECONDS.has(secondsLeft)
            ? `${secondsLeft} ${pluralizeSeconds(secondsLeft)} until you are signed out.`
            : ''}
        </span>
        <div className="mt-8 grid gap-3">
          {hasTimedOut ? (
            <Button
              type="button"
              size="lg"
              loading={isSigningOut}
              disabled={isSigningOut}
              onClick={onRetrySignOut}
              className="h-14 w-full font-bold"
            >
              {isSigningOut ? 'Signing you out…' : 'Try again'}
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              onClick={onStaySignedIn}
              className="h-14 w-full font-bold"
            >
              Stay signed in
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
