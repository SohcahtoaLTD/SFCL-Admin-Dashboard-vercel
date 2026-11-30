// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyStateActionVariants } from './empty-state';
import { ErrorState } from './error-state';

afterEach(cleanup);

describe('ErrorState component', () => {
  it('renders default error heading, description, and alert role', () => {
    render(<ErrorState />);

    const alert = screen.getByRole('alert');
    expect(alert).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(
      screen.getByText('An error occurred while loading this content. Please try again.'),
    ).toBeTruthy();
    expect(alert.className).not.toContain('bg-feedback-error-bg');
    expect(alert.className).not.toContain('border-feedback-error-border');
    expect(alert.className).not.toContain('text-feedback-error-text');
  });

  it('renders the shared outline empty-state action when onRetry is provided', () => {
    const handleRetry = vi.fn();
    render(
      <ErrorState
        heading="Failed to load items"
        description="Network error occurred"
        onRetry={handleRetry}
      />,
    );

    const button = screen.getByRole('button', { name: 'Try again' });
    expect(button).toBeTruthy();
    expect(button.className).toBe(emptyStateActionVariants({ variant: 'outline' }));
    expect(button.querySelector('svg')).toBeNull();

    fireEvent.click(button);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('uses the small action in small size and accepts an optional icon', () => {
    const handleRetry = vi.fn();
    render(
      <ErrorState
        size="sm"
        heading="Failed"
        onRetry={handleRetry}
        retryIcon={<svg data-testid="retry-icon" aria-hidden="true" />}
      />,
    );

    const button = screen.getByRole('button', { name: 'Try again' });
    expect(button.className).toBe(emptyStateActionVariants({ variant: 'outline', size: 'sm' }));
    expect(screen.getByTestId('retry-icon')).toBeTruthy();
  });

  it('renders custom retry label and responds to clicks', () => {
    const handleRetry = vi.fn();
    render(
      <ErrorState
        heading="Could not load portfolio"
        description="Please reload to try again"
        retryLabel="Reload data"
        onRetry={handleRetry}
      />,
    );

    expect(screen.getByText('Could not load portfolio')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Reload data' });
    expect(button).toBeTruthy();

    fireEvent.click(button);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('shows retry progress and blocks repeat retries while reloading', () => {
    const handleRetry = vi.fn();
    render(<ErrorState heading="Could not load transactions" onRetry={handleRetry} isRetrying />);

    const button = screen.getByRole('button', { name: 'Trying again…' });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');

    fireEvent.click(button);
    expect(handleRetry).not.toHaveBeenCalled();
  });
});
