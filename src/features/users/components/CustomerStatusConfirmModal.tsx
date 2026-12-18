'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Unlock, UserRemove, UserTick } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { CustomerFreezeReasonCode } from '../types/user';

export const FREEZE_REASON_CODE_OPTIONS: {
  value: CustomerFreezeReasonCode;
  label: string;
}[] = [
  { value: 'SUSPECTED_FRAUD', label: 'Suspected fraud' },
  { value: 'LOST_DEVICE', label: 'Lost or stolen device' },
  { value: 'OTHER', label: 'Other' },
];

export interface FreezeReasonPreset {
  id: string;
  label: string;
  reasonCode: CustomerFreezeReasonCode;
}

export const FREEZE_REASON_PRESETS: readonly FreezeReasonPreset[] = [
  {
    id: 'phone-request',
    label: 'Customer asked us to by phone',
    reasonCode: 'OTHER',
  },
  {
    id: 'suspicious-activity',
    label: 'Suspicious activity on the account',
    reasonCode: 'SUSPECTED_FRAUD',
  },
  {
    id: 'lost-phone',
    label: 'Reported lost or stolen phone',
    reasonCode: 'LOST_DEVICE',
  },
  {
    id: 'fraud-team',
    label: 'Fraud team request',
    reasonCode: 'SUSPECTED_FRAUD',
  },
];

const FREEZE_REASON_MAX_LENGTH = 500;

interface CustomerStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName: string;
  reason: string;
  onReasonChange: (value: string) => void;
  error: string | null;
  submitting: boolean;
  onConfirm: () => void;
}

interface FreezeCustomerModalProps extends CustomerStatusModalProps {
  reasonCode: CustomerFreezeReasonCode;
  onReasonCodeChange: (value: CustomerFreezeReasonCode) => void;
}

interface StatusModalConfig {
  mode: 'deactivate' | 'activate' | 'unfreeze';
  title: string;
  description: string;
  placeholder: string;
  confirmLabel: string;
  submittingLabel: string;
  buttonVariant: 'destructive' | 'primary';
  iconWrapperClassName: string;
}

function CustomerStatusConfirmationDialog({
  open,
  onOpenChange,
  reason,
  onReasonChange,
  error,
  submitting,
  onConfirm,
  config,
}: Omit<CustomerStatusModalProps, 'customerName'> & {
  config: StatusModalConfig;
}) {
  const reasonId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      textareaRef.current?.focus();
    }
    onConfirm();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent size="confirmation" showCloseButton={false}>
        <span
          className={cn(
            'mx-auto grid size-13 place-items-center rounded-full',
            config.iconWrapperClassName,
          )}
        >
          {config.mode === 'deactivate' ? (
            <UserRemove size={24} variant="Linear" aria-hidden="true" color="#DC2626" />
          ) : config.mode === 'unfreeze' ? (
            <Unlock size={24} variant="Linear" aria-hidden="true" color="#DD4F05" />
          ) : (
            <UserTick size={24} variant="Linear" aria-hidden="true" color="#DD4F05" />
          )}
        </span>
        <DialogTitle className="mt-5 font-display text-2xl font-extrabold leading-tight text-ink-strong">
          {config.title}
        </DialogTitle>
        <DialogDescription className="mx-auto mt-1 max-w-sm font-body text-xs sm:text-[13px] leading-relaxed text-neutral-500 font-medium">
          {config.description}
        </DialogDescription>
        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <div className="flex flex-col gap-1.5 text-left">
            <Label htmlFor={reasonId} className="font-body text-xs font-semibold text-ink-strong">
              Reason <span className="font-normal text-neutral-400">(10–1000 characters)</span>
            </Label>
            <Textarea
              ref={textareaRef}
              id={reasonId}
              rows={3}
              value={reason}
              disabled={submitting}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder={config.placeholder}
              className={cn(
                'w-full rounded-lg border bg-base-white px-3.5 py-2.5 font-body text-sm text-ink-strong placeholder:text-neutral-300 focus-visible:outline-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60',
                error ? 'border-error-500' : 'border-neutral-50',
              )}
            />
            {error && (
              <p id={errorId} role="alert" className="font-body text-xs font-medium text-error-600">
                {error}
              </p>
            )}
          </div>
          <div className="mt-5 grid gap-2.5">
            <Button
              type="submit"
              variant={config.buttonVariant}
              size="lg"
              loading={submitting}
              className="h-12 w-full font-bold sm:text-[15px]"
            >
              {submitting ? config.submittingLabel : config.confirmLabel}
            </Button>
            <Button
              type="button"
              variant="white"
              size="lg"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-12 w-full font-bold sm:text-[15px]"
            >
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeactivateCustomerModal({ customerName, ...props }: CustomerStatusModalProps) {
  return (
    <CustomerStatusConfirmationDialog
      {...props}
      config={{
        mode: 'deactivate',
        title: 'Deactivate customer?',
        description: `This will block ${customerName}'s account and sign them out on all devices immediately.`,
        placeholder: 'e.g. Customer reported a lost phone; ticket #1234',
        confirmLabel: 'Deactivate customer',
        submittingLabel: 'Deactivating…',
        buttonVariant: 'destructive',
        iconWrapperClassName: 'bg-error-50 text-error-600',
      }}
    />
  );
}

export function ActivateCustomerModal({ customerName, ...props }: CustomerStatusModalProps) {
  return (
    <CustomerStatusConfirmationDialog
      {...props}
      config={{
        mode: 'activate',
        title: 'Activate customer?',
        description: `This will restore ${customerName}'s account to active so they can sign in again.`,
        placeholder: 'e.g. Reviewed account activity; lifting staff deactivation.',
        confirmLabel: 'Activate customer',
        submittingLabel: 'Activating…',
        buttonVariant: 'primary',
        iconWrapperClassName: 'bg-primary-50 text-primary-500',
      }}
    />
  );
}

export function FreezeCustomerModal({
  open,
  onOpenChange,
  customerName,
  reasonCode,
  onReasonCodeChange,
  reason,
  onReasonChange,
  error,
  submitting,
  onConfirm,
}: FreezeCustomerModalProps) {
  const reasonId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);

  const activePresetId =
    selectedPresetId ??
    FREEZE_REASON_PRESETS.find(
      (preset) => preset.reasonCode === reasonCode && reason === preset.label,
    )?.id ??
    null;

  function handleSelectPreset(preset: FreezeReasonPreset) {
    setSelectedPresetId(preset.id);
    onReasonCodeChange(preset.reasonCode);
    const matchesExistingPreset = FREEZE_REASON_PRESETS.some(
      (item) => item.label === reason.trim(),
    );
    if (reason.trim() === '' || matchesExistingPreset) {
      onReasonChange(preset.label);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > FREEZE_REASON_MAX_LENGTH) {
      textareaRef.current?.focus();
    }
    onConfirm();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) {
          if (!nextOpen) setSelectedPresetId(null);
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent
        size="default"
        showCloseButton={!submitting}
        className="gap-5 overflow-y-auto bg-cream sm:max-w-[560px]"
      >
        <div className="pr-10">
          <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
            Freeze {customerName}&apos;s account?
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
            Stops money leaving the account and signs them out on all devices. They can still sign
            in to view balances.
          </DialogDescription>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-3">
            <legend className="font-body text-sm font-bold text-ink-strong">
              What&apos;s it about?
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {FREEZE_REASON_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={submitting}
                    onClick={() => handleSelectPreset(preset)}
                    className={cn(
                      'cursor-pointer rounded-full border px-4 py-2 font-body text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[13px]',
                      isSelected
                        ? 'border-error-600 bg-error-50 text-error-700'
                        : 'border-neutral-50 bg-base-white text-ink-strong hover:bg-neutral-25/60',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={reasonId} className="sr-only">
              Reason for freezing account
            </Label>
            <Textarea
              ref={textareaRef}
              id={reasonId}
              rows={5}
              maxLength={FREEZE_REASON_MAX_LENGTH}
              value={reason}
              disabled={submitting}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) =>
                onReasonChange(event.target.value.slice(0, FREEZE_REASON_MAX_LENGTH))
              }
              placeholder="e.g. Account was traced with fraudulent activities"
              className={cn(
                'min-h-[132px] resize-none rounded-lg border bg-base-white px-4 py-3 font-body text-sm text-ink-strong placeholder:text-neutral-300 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-100 disabled:cursor-not-allowed disabled:opacity-60',
                error ? 'border-error-500' : 'border-neutral-50',
              )}
            />
            <div className="flex items-start justify-between gap-3">
              {error ? (
                <p
                  id={errorId}
                  role="alert"
                  className="font-body text-xs font-medium text-error-600"
                >
                  {error}
                </p>
              ) : (
                <span />
              )}
              <p className="shrink-0 font-body text-xs text-neutral-400 tabular-nums">
                {reason.length}/{FREEZE_REASON_MAX_LENGTH}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
            <Button
              type="button"
              variant="white"
              size="lg"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-12 w-full rounded-full font-bold sm:text-[15px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="lg"
              loading={submitting}
              className="h-12 w-full rounded-full font-bold sm:text-[15px]"
            >
              {submitting ? 'Freezing…' : 'Freeze account'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UnfreezeCustomerModal({ customerName, ...props }: CustomerStatusModalProps) {
  return (
    <CustomerStatusConfirmationDialog
      {...props}
      config={{
        mode: 'unfreeze',
        title: 'Unfreeze customer?',
        description: `This will lift ${customerName}'s account freeze so transfers, withdrawals, and new applications are available again. Their account status will not change.`,
        placeholder: 'e.g. Called the customer; phone recovered and identity confirmed',
        confirmLabel: 'Unfreeze customer',
        submittingLabel: 'Unfreezing…',
        buttonVariant: 'primary',
        iconWrapperClassName: 'bg-primary-50 text-primary-500',
      }}
    />
  );
}
