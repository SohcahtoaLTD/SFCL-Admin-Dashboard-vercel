'use client';

import { useId, useRef, type FormEvent } from 'react';
import { Unlock, UserRemove, UserTick } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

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
}: Omit<CustomerStatusModalProps, 'customerName'> & { config: StatusModalConfig }) {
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
            <textarea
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
                'w-full rounded-xl border bg-base-white px-3.5 py-2.5 font-body text-sm text-ink-strong placeholder:text-neutral-300 focus-visible:outline-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60',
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

export function UnfreezeCustomerModal({ customerName, ...props }: CustomerStatusModalProps) {
  return (
    <CustomerStatusConfirmationDialog
      {...props}
      config={{
        mode: 'unfreeze',
        title: 'Unfreeze customer?',
        description: `This will lift ${customerName}'s emergency freeze and email them so they can sign in again.`,
        placeholder: 'e.g. Called the customer; phone recovered and identity confirmed',
        confirmLabel: 'Unfreeze customer',
        submittingLabel: 'Unfreezing…',
        buttonVariant: 'primary',
        iconWrapperClassName: 'bg-primary-50 text-primary-500',
      }}
    />
  );
}
