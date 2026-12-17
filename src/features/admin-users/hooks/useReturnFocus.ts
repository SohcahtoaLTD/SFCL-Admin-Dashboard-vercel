'use client';

import { useCallback, useRef } from 'react';

/**
 * Returns focus to whatever opened a dialog. Radix only does this for dialogs opened by its own
 * trigger component. Spread the result on `DialogContent`.
 */
export function useReturnFocus() {
  const openerRef = useRef<Element | null>(null);

  const onOpenAutoFocus = useCallback(() => {
    openerRef.current = document.activeElement;
  }, []);

  const onCloseAutoFocus = useCallback((event: Event) => {
    event.preventDefault();
    if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
  }, []);

  return { onOpenAutoFocus, onCloseAutoFocus };
}
