'use client';

import { useRef } from 'react';
import type { Icon } from 'iconsax-reactjs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '../hooks/useReturnFocus';

interface ConfirmActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon: Icon;
  iconClass: string;
  title: string;
  description: string;
  error: string | null;
  submitting: boolean;
  variant: 'primary' | 'destructive';
  confirmLabel: string;
  pendingLabel: string;
  onConfirm: () => void;
}

/** "Are you sure?" dialog. It stays open while the request runs, and shows why it failed. */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  icon: Icon,
  iconClass,
  title,
  description,
  error,
  submitting,
  variant,
  confirmLabel,
  pendingLabel,
  onConfirm,
}: ConfirmActionDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { onOpenAutoFocus, onCloseAutoFocus } = useReturnFocus();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent
        size="confirmation"
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus();
          if (variant !== 'destructive') return;
          // Start on Cancel, so a repeated Enter can't confirm something permanent.
          event.preventDefault();
          cancelRef.current?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <span className={cn('mx-auto grid size-13 place-items-center rounded-full', iconClass)}>
          <Icon size={24} variant="Linear" aria-hidden="true" />
        </span>
        <DialogTitle className="mt-5 font-display text-2xl leading-tight font-extrabold text-ink-strong">
          {title}
        </DialogTitle>
        <DialogDescription className="mx-auto mt-1 max-w-sm font-body text-xs leading-relaxed font-medium [overflow-wrap:anywhere] text-neutral-500 sm:text-[13px]">
          {description}
        </DialogDescription>
        {error && (
          <Alert variant="destructive" className="mt-5">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="mt-5 grid gap-2.5">
          <Button
            type="button"
            variant={variant}
            size="lg"
            loading={submitting}
            onClick={onConfirm}
            className="h-12 w-full font-bold sm:text-[15px]"
          >
            {submitting ? pendingLabel : confirmLabel}
          </Button>
          <Button
            ref={cancelRef}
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
      </DialogContent>
    </Dialog>
  );
}
