'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';

/**
 * Animates the auth card between routes with the View Transitions API.
 *
 * - Auth page -> auth page: old and new share the `auth-card` name, so the card
 *   morphs to the new height (no snap) while its content cross-fades. The old
 *   page fades out instead of vanishing.
 * - Leaving to / arriving from the dashboard: `auth-exit` / `auth-enter`.
 *
 * `key={pathname}` is what tells React the content was swapped.
 */
function AuthPageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <ViewTransition
      key={pathname}
      name="auth-card"
      share="auth-card"
      enter="auth-enter"
      exit="auth-exit"
      default="none"
    >
      <div className="w-full max-w-[510px]" aria-live="polite">
        {children}
      </div>
    </ViewTransition>
  );
}

export { AuthPageTransition };
