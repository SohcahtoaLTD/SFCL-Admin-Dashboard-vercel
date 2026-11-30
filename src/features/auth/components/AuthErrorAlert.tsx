import { InfoCircle, TickCircle, Warning2 } from 'iconsax-reactjs';
import { cn } from 'cn';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { isInternalOrTechnicalError, toUserFriendlyErrorMessage } from '@/lib/api-client';

export type AuthFeedback = {
  variant: 'error' | 'success' | 'warning' | 'info';
  title?: string;
  message: string;
};

const variantClasses = {
  error: 'border-feedback-error-border bg-feedback-error-bg text-feedback-error-text',
  success: 'border-feedback-success-border bg-feedback-success-bg text-feedback-success-text',
  warning: 'border-feedback-warning-border bg-feedback-warning-bg text-feedback-warning-text',
  info: 'border-feedback-info-border bg-feedback-info-bg text-feedback-info-text',
} as const;

const iconClasses = {
  error: 'bg-error-50 text-error-500',
  success: 'bg-success-50 text-success-600',
  warning: 'bg-warning-50 text-warning-600',
  info: 'bg-info-50 text-info-500',
} as const;

/** Shared, in-content feedback for all authentication flows. */
function AuthBanner({
  feedback,
  className,
  id,
}: {
  feedback: AuthFeedback;
  className?: string;
  id?: string;
}) {
  const Icon =
    feedback.variant === 'success'
      ? TickCircle
      : feedback.variant === 'warning'
        ? Warning2
        : InfoCircle;

  const isTechnicalTitle = feedback.title ? isInternalOrTechnicalError(feedback.title) : false;
  const displayTitle = isTechnicalTitle ? undefined : feedback.title;
  const displayMessage =
    feedback.variant === 'error'
      ? toUserFriendlyErrorMessage(feedback.message, 'Something went wrong. Please try again.')
      : feedback.message;

  return (
    <Alert
      role={feedback.variant === 'error' || feedback.variant === 'warning' ? 'alert' : 'status'}
      id={id}
      className={cn(
        'mx-auto grid w-full grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-lg px-4 py-4',
        // A message-only banner centres its icon on the text; a titled one aligns it to the title.
        displayTitle ? 'items-start' : 'items-center',
        variantClasses[feedback.variant],
        className,
      )}
    >
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-icon',
          displayTitle && 'mt-0.5',
          iconClasses[feedback.variant],
        )}
      >
        <Icon variant="Linear" className="size-4" aria-hidden="true" />
      </span>
      <AlertDescription className="min-w-0 font-body text-[13px] leading-none font-normal text-current">
        {displayTitle && (
          <span className="mb-1 block text-[14px] leading-none font-bold">{displayTitle}</span>
        )}
        <span className="block">{displayMessage}</span>
      </AlertDescription>
    </Alert>
  );
}

export { AuthBanner };
