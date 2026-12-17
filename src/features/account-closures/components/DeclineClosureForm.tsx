'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  DECLINE_MESSAGE_MAX,
  DECLINE_REASONS,
  buildDeclineNote,
  validateDecline,
  type DeclineReason,
} from '../mappers';

interface DeclineClosureFormProps {
  busy: boolean;
  onCancel: () => void;
  onSubmit: (note: string) => void;
}

export function DeclineClosureForm({ busy, onCancel, onSubmit }: DeclineClosureFormProps) {
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [message, setMessage] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const messageId = useId();
  const errorId = useId();
  const reasonErrorId = useId();
  const error = validateDecline(reason, message);
  const reasonError = showErrors && !reason ? error : null;
  const messageError = showErrors && reason ? error : null;
  const messageRequired = reason === 'Something else';

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (error) {
          setShowErrors(true);
          const form = event.currentTarget;
          const target = reason ? form.querySelector('textarea') : form.querySelector('input');
          target?.focus();
          return;
        }
        onSubmit(buildDeclineNote(reason, message));
      }}
      className="flex flex-col gap-6"
    >
      <fieldset
        disabled={busy}
        aria-required="true"
        aria-invalid={reasonError ? true : undefined}
        aria-describedby={reasonError ? reasonErrorId : undefined}
      >
        <legend className="font-body text-base font-bold text-ink-strong">Reason</legend>
        <div className="mt-3 flex flex-wrap gap-3">
          {DECLINE_REASONS.map((option) => {
            const selected = reason === option;
            return (
              <label
                key={option}
                className={cn(
                  'cursor-pointer rounded-full border px-5 py-2.5 font-body text-sm font-bold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/40',
                  selected
                    ? 'border-ink-strong bg-ink-strong text-base-white'
                    : 'border-neutral-50 bg-base-white text-ink-strong hover:border-neutral-200',
                )}
              >
                <input
                  type="radio"
                  name="decline-reason"
                  value={option}
                  checked={selected}
                  onChange={() => setReason(option)}
                  className="sr-only"
                />
                {option}
              </label>
            );
          })}
        </div>
        <p id={reasonErrorId} className="mt-2 font-body text-xs text-error-600">
          {reasonError}
        </p>
      </fieldset>

      <div>
        <label htmlFor={messageId} className="font-body text-base font-bold text-ink-strong">
          Message to the customer {messageRequired ? '(required)' : '(optional)'}
        </label>
        <textarea
          id={messageId}
          rows={5}
          value={message}
          disabled={busy}
          maxLength={DECLINE_MESSAGE_MAX}
          onChange={(event) => setMessage(event.target.value)}
          aria-required={messageRequired || undefined}
          aria-invalid={messageError ? true : undefined}
          aria-describedby={messageError ? errorId : undefined}
          placeholder="e.g. Tell them what to do before they ask again"
          className="mt-3 w-full resize-none rounded-subcard border border-neutral-50 bg-base-white/70 px-4 py-3 font-body text-sm text-ink-strong placeholder:text-neutral-300 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-500/20 focus-visible:outline-none aria-invalid:border-error-400"
        />
        <div className="mt-1 flex items-start justify-between gap-3">
          <p id={errorId} className="font-body text-xs text-error-600">
            {messageError}
          </p>
          <p className="shrink-0 font-body text-xs text-neutral-400">
            {message.length}/{DECLINE_MESSAGE_MAX}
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
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          className="h-[50px] flex-1 rounded-full text-base font-bold"
        >
          Decline request
        </Button>
      </div>
    </form>
  );
}
