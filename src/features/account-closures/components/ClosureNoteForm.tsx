'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { NOTE_MAX, validateRecommendNote } from '../mappers';

interface ClosureNoteFormProps {
  mode: 'recommend' | 'approve';
  busy: boolean;
  onCancel: () => void;
  onSubmit: (note: string) => void;
}

const COPY = {
  recommend: {
    label: 'Note for the approver (required)',
    placeholder: "e.g. Called the customer on their registered number; they confirmed it's them.",
    submit: 'Recommend for approval',
  },
  approve: {
    label: 'Note (optional)',
    placeholder: 'e.g. Reviewed the call note and checks',
    submit: 'Approve and close account',
  },
} as const;

export function ClosureNoteForm({ mode, busy, onCancel, onSubmit }: ClosureNoteFormProps) {
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const noteId = useId();
  const errorId = useId();
  const copy = COPY[mode];
  const error =
    mode === 'recommend'
      ? validateRecommendNote(note)
      : note.trim().length > NOTE_MAX
        ? `Keep the note to ${NOTE_MAX} characters or fewer.`
        : null;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (error) {
          setShowErrors(true);
          event.currentTarget.querySelector('textarea')?.focus();
          return;
        }
        onSubmit(note);
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <label htmlFor={noteId} className="font-body text-base font-bold text-ink-strong">
          {copy.label}
        </label>
        {mode === 'recommend' ? (
          <p className="mt-1 font-body text-sm text-neutral-400">
            Say how you confirmed the customer asked for this, in at least 10 characters. A
            different admin approves it next.
          </p>
        ) : null}
        <textarea
          id={noteId}
          rows={4}
          value={note}
          disabled={busy}
          maxLength={NOTE_MAX}
          onChange={(event) => setNote(event.target.value)}
          aria-required={mode === 'recommend' || undefined}
          aria-invalid={showErrors && Boolean(error) ? true : undefined}
          aria-describedby={showErrors && error ? errorId : undefined}
          placeholder={copy.placeholder}
          className="mt-3 w-full resize-none rounded-subcard border border-neutral-50 bg-base-white/70 px-4 py-3 font-body text-sm text-ink-strong placeholder:text-neutral-300 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-500/20 focus-visible:outline-none aria-invalid:border-error-400"
        />
        <div className="mt-1 flex items-start justify-between gap-3">
          <p id={errorId} className="font-body text-xs text-error-600">
            {showErrors ? error : null}
          </p>
          <p className="shrink-0 font-body text-xs text-neutral-400">
            {note.length}/{NOTE_MAX}
          </p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button
          type="button"
          variant="white"
          disabled={busy}
          onClick={onCancel}
          className="h-[50px] rounded-full text-base font-bold sm:w-[136px]"
        >
          Back
        </Button>
        <Button
          type="submit"
          variant="destructive"
          loading={busy}
          className="h-[50px] flex-1 rounded-full text-base font-bold"
        >
          {copy.submit}
        </Button>
      </div>
    </form>
  );
}
