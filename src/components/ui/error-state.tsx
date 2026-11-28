'use client';

import * as React from 'react';
import { EmptyState, emptyStateActionVariants } from './empty-state';

export interface ErrorStateProps extends Omit<React.ComponentProps<typeof EmptyState>, 'heading'> {
  /** Heading text for the error state. Defaults to 'Something went wrong'. */
  heading?: string;
  /** Optional callback when user clicks "Try again". Renders the shared outline empty-state action. */
  onRetry?: () => void;
  /** Label for retry button. Defaults to 'Try again'. */
  retryLabel?: string;
  /** Shows retry progress and prevents duplicate retries while a reload is in flight. */
  isRetrying?: boolean;
  /** Optional icon shown before the retry label. The retry button has no icon by default. */
  retryIcon?: React.ReactNode | null;
}

/**
 * Standardized Error State component built on top of EmptyState, so error and
 * empty states share typography, spacing and call-to-action styling.
 */
export function ErrorState({
  heading = 'Something went wrong',
  description = 'An error occurred while loading this content. Please try again.',
  size = 'default',
  onRetry,
  retryLabel = 'Try again',
  isRetrying = false,
  retryIcon,
  actions,
  ...props
}: ErrorStateProps) {
  const retryAction =
    actions ??
    (onRetry ? (
      <button
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
        aria-busy={isRetrying || undefined}
        className={emptyStateActionVariants({ variant: 'outline', size })}
      >
        {retryIcon}
        {isRetrying ? 'Trying again…' : retryLabel}
      </button>
    ) : null);

  return (
    <EmptyState
      role="alert"
      size={size}
      heading={heading}
      description={description}
      actions={retryAction}
      {...props}
    />
  );
}
