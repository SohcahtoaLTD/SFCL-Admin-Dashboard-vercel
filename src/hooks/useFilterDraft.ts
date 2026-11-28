'use client';

import { useState } from 'react';

interface UseFilterDraftOptions<T> {
  /** The filters currently in effect; the draft restarts from them on every open. */
  applied: T;
  open: boolean;
  defaults: T;
  onApply: (filters: T) => void;
  onOpenChange: (open: boolean) => void;
  /** Returns a message when the draft cannot be applied. */
  validate?: (draft: T) => string | null;
}

/**
 * Owns the editable copy of a filter panel's choices. Edits stay local until
 * applied, closing without applying discards them, and a validation message
 * clears as soon as the user changes anything.
 */
export function useFilterDraft<T>({
  applied,
  open,
  defaults,
  onApply,
  onOpenChange,
  validate,
}: UseFilterDraftOptions<T>) {
  const [draft, setDraft] = useState(applied);
  const [error, setError] = useState('');
  const [wasOpen, setWasOpen] = useState(open);

  // Restart from the applied filters each time the panel opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(applied);
      setError('');
    }
  }

  function update(patch: Partial<T>) {
    setError('');
    setDraft((current) => ({ ...current, ...patch }));
  }

  function reset() {
    setError('');
    setDraft(defaults);
  }

  function apply() {
    const message = validate?.(draft) ?? null;
    if (message) {
      setError(message);
      return;
    }
    onApply(draft);
    onOpenChange(false);
  }

  return { draft, error, update, reset, apply };
}
