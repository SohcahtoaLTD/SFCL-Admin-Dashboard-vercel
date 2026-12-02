'use client';

import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { Add, Sort } from 'iconsax-reactjs';
import { DatePicker, parseDateValue } from '@/components/ui/date-picker';
import { toIsoDate } from '@/lib/filters';
import { cn } from '@/lib/utils';

export type FilterPanelVariant = 'primary' | 'teal' | 'coffee';

const sheetContent =
  'z-50 flex min-h-[min(420px,85dvh)] max-h-[85dvh] w-screen flex-col overflow-hidden border border-neutral-25 shadow-[0_24px_48px_-12px_rgb(28_25_23/0.18)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none md:min-h-[min(460px,var(--radix-popover-content-available-height))] md:max-h-(--radix-popover-content-available-height) md:w-100 md:rounded-3xl md:origin-(--radix-popover-content-transform-origin) md:data-[side=bottom]:origin-top md:data-[side=bottom]:slide-in-from-top-2 md:data-[side=left]:origin-right md:data-[side=left]:slide-in-from-right-2 md:data-[side=right]:origin-left md:data-[side=right]:slide-in-from-left-2 md:data-[side=top]:origin-bottom md:data-[side=top]:slide-in-from-bottom-2 md:data-[state=open]:zoom-in-95 md:data-[state=closed]:zoom-out-95';
const sheetClose =
  'grid size-9 shrink-0 place-items-center rounded-full bg-neutral-25 text-neutral-500 focus-visible:outline-3';
const sheetChipOff = 'border-neutral-50 bg-white text-ink-strong hover:bg-cream-dark';
const sheetReset =
  'rounded-full border border-neutral-50 bg-white font-body text-sm font-bold text-ink-strong hover:bg-cream-dark focus-visible:outline-3';

const variants = {
  primary: {
    sideOffset: 20,
    mobileSheet: true,
    content: cn(sheetContent, 'rounded-[30px] bg-cream'),
    header: 'flex items-center justify-between gap-4 p-5',
    title: 'font-display text-2xl font-bold text-ink-strong',
    close: cn(sheetClose, 'focus-visible:outline-primary-500'),
    closeIconSize: 24,
    body: 'min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-6.25 pt-5',
    legend: 'mb-2.5 font-body text-[11px] font-semibold uppercase text-neutral-300',
    fieldLabel: 'mb-2 block font-body text-[11px] font-semibold uppercase text-neutral-300',
    chips: 'flex flex-wrap gap-2.5',
    chip: 'flex h-10 items-center rounded-[100px] border px-5.5 py-3 font-body text-[13px] font-bold focus-visible:outline-3 focus-visible:outline-primary-200',
    chipOn: 'border-primary-500 bg-primary-500 text-white',
    chipOff: sheetChipOff,
    footer: 'grid grid-cols-[auto_1fr] gap-3 border-t border-neutral-50 p-5',
    reset: cn(sheetReset, 'h-12 px-6 focus-visible:outline-primary-200'),
    apply:
      'h-12 rounded-full bg-primary-500 px-6 font-body text-sm font-bold text-white focus-visible:outline-3 focus-visible:outline-primary-200',
  },
  teal: {
    sideOffset: 14,
    mobileSheet: false,
    content: cn(sheetContent, 'rounded-t-3xl bg-white'),
    header: 'flex items-center justify-between gap-4 px-5 pb-2 pt-6',
    title: 'font-display text-2xl font-bold text-ink-strong',
    close: cn(sheetClose, 'focus-visible:outline-forest'),
    closeIconSize: 24,
    body: 'min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-8 pt-6',
    legend: 'mb-3 font-body text-xs font-medium uppercase text-neutral-300',
    fieldLabel: 'mb-2 block font-body text-xs font-medium uppercase text-neutral-300',
    chips: 'flex flex-wrap gap-2.5',
    chip: 'h-11 rounded-full border px-5 font-body text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-forest/30',
    chipOn: 'border-forest bg-forest text-white',
    chipOff: sheetChipOff,
    footer: 'grid grid-cols-[auto_1fr] gap-3 border-t border-neutral-50 px-5 py-5',
    reset: cn(sheetReset, 'h-11 px-7 focus-visible:outline-forest/30'),
    apply:
      'h-11 rounded-full bg-forest px-6 font-body text-sm font-bold text-white transition-colors hover:bg-forest-dark focus-visible:outline-3 focus-visible:outline-forest/30',
  },
  coffee: {
    // Same structure and sizes as `primary` (the transactions filter), in the loans coffee palette.
    sideOffset: 20,
    mobileSheet: true,
    content: cn(sheetContent, 'rounded-sheet bg-cream'),
    header: 'flex items-center justify-between gap-4 p-5',
    title: 'font-display text-2xl font-bold text-ink-strong',
    close: cn(sheetClose, 'focus-visible:outline-[#37281F]'),
    closeIconSize: 24,
    body: 'min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-6.25 pt-5',
    legend: 'mb-2.5 font-body text-[11px] font-semibold uppercase text-neutral-300',
    fieldLabel: 'mb-2 block font-body text-[11px] font-semibold uppercase text-neutral-300',
    chips: 'flex flex-wrap gap-2.5',
    chip: 'flex h-10 items-center rounded-[100px] border px-5.5 py-3 font-body text-[13px] font-bold focus-visible:outline-3 focus-visible:outline-coffee-500/30',
    chipOn: 'border-coffee-500 bg-coffee-500 text-white',
    chipOff: sheetChipOff,
    footer: 'grid grid-cols-[auto_1fr] gap-3 border-t border-neutral-50 p-5',
    reset: cn(sheetReset, 'h-12 px-6 focus-visible:outline-coffee-500/30'),
    apply:
      'h-12 rounded-full bg-coffee-500 px-6 font-body text-sm font-bold text-white transition-colors hover:bg-coffee-500/80 focus-visible:outline-3 focus-visible:outline-coffee-500/30',
  },
} as const;

type VariantStyles = (typeof variants)[FilterPanelVariant];

const VariantContext = createContext<VariantStyles>(variants.primary);

const triggerVariants = {
  primary: {
    base: 'h-10 shrink-0 px-4 text-[13px] focus-visible:outline-3 focus-visible:outline-primary-500',
    inactive: 'border-neutral-50 bg-white text-ink-strong hover:bg-cream-dark',
    active: 'border-primary-500 bg-primary-50 text-primary-500',
    badge: 'bg-primary-500 text-white',
  },
  teal: {
    base: 'h-9.5 shrink-0 px-3.5 text-body-sm focus-visible:outline-3 focus-visible:outline-forest',
    inactive: 'border-neutral-25 bg-base-white text-ink-strong hover:bg-cream-dark',
    active: 'border-forest bg-[#E8F3F1] text-forest',
    badge: 'bg-forest text-white',
  },
  coffee: {
    base: 'h-10 shrink-0 cursor-pointer px-4 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coffee-500',
    inactive: 'border-neutral-25 bg-white text-ink-strong hover:bg-neutral-25',
    active: 'border-coffee-500 bg-coffee-50 text-coffee-500',
    badge: 'bg-coffee-500 text-white',
  },
} as const;

interface FilterTriggerButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  variant?: FilterPanelVariant;
  open?: boolean;
  activeCount?: number;
  label?: string;
}

/**
 * Shared filter trigger pill button matching `soh-new-project`, with an active
 * tinted state and rounded count badge when filter options are applied.
 */
export function FilterTriggerButton({
  variant = 'primary',
  open = false,
  activeCount = 0,
  label = 'Filter',
  className,
  ...props
}: FilterTriggerButtonProps) {
  const styles = triggerVariants[variant];
  const isActive = open || activeCount > 0;

  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border font-body font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        styles.base,
        isActive ? styles.active : styles.inactive,
        className,
      )}
      {...props}
    >
      <Sort
        size={18}
        color="currentColor"
        className={isActive ? undefined : 'text-neutral-500'}
        aria-hidden="true"
      />
      <span className="inline-flex items-center gap-1.5">
        <span>{label}</span>
        {activeCount > 0 ? (
          <span
            aria-hidden="true"
            data-slot="filter-count-badge"
            className={cn(
              'grid size-4.5 place-items-center rounded-full font-numeric text-[11px] font-bold leading-none',
              styles.badge,
            )}
          >
            {activeCount}
          </span>
        ) : null}
      </span>
    </button>
  );
}

interface FilterPanelProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The element that opens the panel; it receives the popover trigger behaviour. */
  trigger: ReactNode;
  onReset: () => void;
  onApply: () => void;
  variant?: FilterPanelVariant;
  applyLabel?: string;
  children: ReactNode;
}

/**
 * A filter card anchored to its trigger. Uses Radix Popover collision avoidance
 * so it automatically flips to the side with the most available viewport space.
 * The dialog is named by its heading, and Escape, the close button and outside
 * clicks all dismiss it.
 */
export function FilterPanel({
  title,
  open,
  onOpenChange,
  trigger,
  onReset,
  onApply,
  variant = 'primary',
  applyLabel = 'Apply filter',
  children,
}: FilterPanelProps) {
  const titleId = useId();
  const styles = variants[variant];

  return (
    <VariantContext.Provider value={styles}>
      <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="end"
            side="bottom"
            sideOffset={styles.sideOffset}
            collisionPadding={16}
            avoidCollisions
            sticky="partial"
            aria-labelledby={titleId}
            {...(styles.mobileSheet ? { 'data-mobile-sheet': '' } : {})}
            className={styles.content}
          >
            <div className={styles.header}>
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
              <PopoverPrimitive.Close className={styles.close} aria-label="Close filters">
                <Add size={styles.closeIconSize} className="rotate-45" aria-hidden="true" />
              </PopoverPrimitive.Close>
            </div>
            <div className={styles.body}>{children}</div>
            <div className={styles.footer}>
              <button type="button" onClick={onReset} className={styles.reset}>
                Reset
              </button>
              <button type="button" onClick={onApply} className={styles.apply}>
                {applyLabel}
              </button>
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </VariantContext.Provider>
  );
}

interface FilterOptionGroupProps<T extends string> {
  legend: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}

/** A single-choice group of toggle chips; the chosen chip is announced as pressed. */
export function FilterOptionGroup<T extends string>({
  legend,
  value,
  options,
  onChange,
}: FilterOptionGroupProps<T>) {
  const styles = useContext(VariantContext);
  return (
    <fieldset>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.chips}>
        {options.map(([option, label]) => {
          const selected = value === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              aria-pressed={selected}
              className={cn(styles.chip, selected ? styles.chipOn : styles.chipOff)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface FilterDateFieldProps {
  label: string;
  /** ISO `YYYY-MM-DD`, or an empty string. */
  value: string;
  onChange: (value: string) => void;
  disableDate?: (date: Date) => boolean;
  /** Id of the message describing an invalid range, when there is one. */
  errorId?: string;
}

/** A labelled date picker whose value is an ISO date string. */
export function FilterDateField({
  label,
  value,
  onChange,
  disableDate,
  errorId,
}: FilterDateFieldProps) {
  const styles = useContext(VariantContext);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
      </label>
      <DatePicker
        id={id}
        value={value}
        onChange={(formatted) => {
          const parsed = parseDateValue(formatted);
          onChange(parsed ? toIsoDate(parsed) : '');
        }}
        placeholder="DD/MM/YYYY"
        disableDate={disableDate}
        aria-invalid={Boolean(errorId)}
        aria-describedby={errorId}
        className="h-12 rounded-lg border-neutral-50 bg-white px-4 text-sm"
      />
    </div>
  );
}

interface FilterDateRangeFieldsProps {
  from: string;
  to: string;
  onChange: (range: { from?: string; to?: string }) => void;
  error?: string;
}

/** From/To custom calendar date pickers that prevent crossing ranges, with their shared range error. */
export function FilterDateRangeFields({ from, to, onChange, error }: FilterDateRangeFieldsProps) {
  const errorId = useId();
  const describedBy = error ? errorId : undefined;

  return (
    <div className="grid grid-cols-2 gap-3">
      <FilterDateField
        label="From"
        value={from}
        disableDate={(date) => {
          const toDate = parseDateValue(to);
          return Boolean(toDate && date > toDate);
        }}
        errorId={describedBy}
        onChange={(value) => onChange({ from: value })}
      />
      <FilterDateField
        label="To"
        value={to}
        disableDate={(date) => {
          const fromDate = parseDateValue(from);
          return Boolean(fromDate && date < fromDate);
        }}
        errorId={describedBy}
        onChange={(value) => onChange({ to: value })}
      />
      {error ? (
        <p id={errorId} role="alert" className="col-span-2 text-sm text-error-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface FilterTextFieldProps {
  label: string;
  type?: 'text' | 'number';
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  min?: number;
  max?: number;
  step?: number | 'any';
  prefix?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}

/** A labelled input field inside FilterPanel matching DatePicker's rounded-lg visual style. */
export function FilterTextField({
  label,
  type = 'text',
  inputMode,
  min,
  max,
  step,
  prefix,
  placeholder,
  value,
  onChange,
}: FilterTextFieldProps) {
  const styles = useContext(VariantContext);
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
      </label>
      {prefix ? (
        <div className="flex h-12 w-full items-center gap-2 rounded-lg border border-neutral-50 bg-white px-4 transition-[border-color,box-shadow] duration-200 focus-within:border-primary-500">
          <span className="shrink-0 font-body text-sm font-semibold text-neutral-400" aria-hidden="true">
            {prefix}
          </span>
          <input
            id={id}
            type={type}
            inputMode={inputMode}
            min={min}
            max={max}
            step={step}
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="min-w-0 flex-1 bg-transparent font-body text-sm font-medium text-ink-strong outline-none placeholder:text-neutral-300"
          />
        </div>
      ) : (
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 w-full rounded-lg border border-neutral-50 bg-white px-4 font-body text-sm font-medium text-ink-strong outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-neutral-300 focus:border-primary-500"
        />
      )}
    </div>
  );
}
