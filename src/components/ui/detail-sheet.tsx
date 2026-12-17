'use client';

import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { CopyButton } from '@/components/ui/copy-button';

/**
 * Shared building blocks for the Transaction / Investment / Loan detail panels, so all
 * three follow one design: header bar, big amount, and a card of label/value rows.
 */

/**
 * Closing clears the selected record immediately, but the panel is still sliding out for
 * ~300ms. Keep returning the last record until it has gone so the content doesn't vanish
 * and leave an empty panel animating off-screen.
 */
function useRetainedValue<T>(value: T | null): T | null {
  const [retained, setRetained] = useState(value);
  if (value && value !== retained) setRetained(value);
  return value ?? retained;
}

function DetailSheet({
  open,
  onOpenChange,
  onCloseAutoFocus,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs when the panel has closed. Use it to return focus to what opened the panel. */
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className="w-full max-w-[100vw] gap-0 overflow-hidden border-l-0 bg-cream-dark p-0 text-ink-strong shadow-none sm:max-w-[515px]"
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}

interface DetailSheetHeaderProps {
  title: string;
  /** With an icon the header shows the record's identity (name + badge + code); without, a plain title. */
  icon?: ReactNode;
  badge?: ReactNode;
  subtitle?: string;
  closeLabel: string;
  className?: string;
  closeClassName?: string;
}

function DetailSheetHeader({
  title,
  icon,
  badge,
  subtitle,
  closeLabel,
  className,
  closeClassName,
}: DetailSheetHeaderProps) {
  const isIdentity = Boolean(icon);

  return (
    <header
      className={cn(
        'flex shrink-0 items-center justify-between gap-3 border-b border-neutral-25 bg-cream px-5 py-4',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-neutral-25 bg-cream-dark text-ink-strong"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <SheetTitle
              className={cn(
                'min-w-0 font-body leading-[130%] text-ink-strong',
                isIdentity ? 'text-[15px] font-bold' : 'text-lg font-semibold tracking-[-0.01em]',
              )}
            >
              {title}
            </SheetTitle>
            {badge}
          </div>
          {subtitle ? (
            <SheetDescription className="mt-0.5 font-body text-[13px] leading-[140%] [overflow-wrap:anywhere] text-neutral-400">
              {subtitle}
            </SheetDescription>
          ) : (
            <SheetDescription className="sr-only">{title}</SheetDescription>
          )}
        </div>
      </div>
      <SheetClose asChild>
        <button
          type="button"
          aria-label={closeLabel}
          className={cn(
            'grid shrink-0 place-items-center rounded-full text-ink-strong transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500',
            isIdentity ? 'size-10 bg-black/[0.06] text-neutral-500 hover:bg-black/10' : 'size-10 hover:bg-black/5',
            closeClassName,
          )}
        >
          <X size={20} strokeWidth={isIdentity ? 2 : 2.2} aria-hidden="true" />
        </button>
      </SheetClose>
    </header>
  );
}

/** Scrollable body below the header. Bottom padding clears a phone's home indicator. */
function DetailSheetBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** "₦ 750,000" with the kobo (".00") in a quieter colour, like the designs. */
function DetailAmount({ amount, label }: { amount: number; label?: string }) {
  const formatted = Math.abs(amount).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const decimalIndex = formatted.lastIndexOf('.');
  const whole = formatted.slice(0, decimalIndex);
  const kobo = formatted.slice(decimalIndex);

  return (
    <div className="flex flex-col gap-2">
      {label && (
        <p className="font-body text-xs leading-[140%] font-bold tracking-wide text-[#9E9791] uppercase">{label}</p>
      )}
      <p className="font-numeric text-[30px] leading-[110%] font-bold tracking-[-0.02em] text-ink-strong tabular-nums [overflow-wrap:anywhere] min-[400px]:text-[34px]">
        ₦ {whole}
        <span className="text-[#8C847C]">{kobo}</span>
      </p>
    </div>
  );
}

function DetailCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-subcard border border-neutral-25 bg-cream px-5 py-1', className)}>{children}</div>
  );
}

interface DetailRowProps {
  label: string;
  value: ReactNode;
  /** Adds a copy icon that copies this text. */
  copyValue?: string;
  /** `compact`: 13px text in a 47px row. */
  size?: 'default' | 'compact';
}

function DetailRow({ label, value, copyValue, size = 'default' }: DetailRowProps) {
  const isCompact = size === 'compact';
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 border-b border-neutral-25 font-body leading-[150%] last:border-b-0',
        isCompact ? 'py-3.25 text-[13px]' : 'py-3.5 text-sm',
      )}
    >
      <span className="shrink-0 font-normal text-[#8C847C]">{label}</span>
      <span className="flex min-w-0 items-start justify-end gap-1.5 text-right font-bold text-ink-strong">
        <span className="min-w-0 [overflow-wrap:anywhere]">{value}</span>
        {copyValue && <CopyButton value={copyValue} label={label} className="-my-0.5" />}
      </span>
    </div>
  );
}

export {
  DetailAmount,
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
};
