'use client';

import * as React from 'react';
import { ArrowLeft2, Calendar as CalendarIcon } from 'iconsax-reactjs';
import type { Matcher } from 'react-day-picker';
import { cn } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface DatePickerProps {
  value?: string;
  onChange?: (value: string) => void;
  onDateChange?: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  disableDate?: Matcher;
  startMonth?: Date;
  endMonth?: Date;
  captionLayout?: 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years';
  id?: string;
  name?: string;
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerRef?: (element: HTMLButtonElement | null) => void;
}

function parseDateValue(value?: string) {
  if (!value) return undefined;

  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (ddmmyyyy) {
    const [, dayValue, monthValue, yearValue] = ddmmyyyy;
    const day = Number(dayValue);
    const month = Number(monthValue);
    const year = Number(yearValue);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
      ? date
      : undefined;
  }

  const yyyymmdd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (yyyymmdd) {
    const [, yearValue, monthValue, dayValue] = yyyymmdd;
    const day = Number(dayValue);
    const month = Number(monthValue);
    const year = Number(yearValue);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
      ? date
      : undefined;
  }

  return undefined;
}

function formatDateValue(date: Date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

type PickerView = 'calendar' | 'year' | 'month';

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function clampMonth(date: Date, startMonth?: Date, endMonth?: Date) {
  const month = startOfMonth(date);
  const start = startMonth ? startOfMonth(startMonth) : undefined;
  const end = endMonth ? startOfMonth(endMonth) : undefined;

  if (start && month < start) return start;
  if (end && month > end) return end;
  return month;
}

function DatePicker({
  value,
  onChange,
  onDateChange,
  placeholder = 'DD/MM/YYYY',
  disabled,
  disableDate,
  startMonth,
  endMonth,
  captionLayout = 'label',
  id,
  name,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'aria-required': ariaRequired,
  onOpenChange,
  triggerRef: externalTriggerRef,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<PickerView>('calendar');
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selectedYearRef = React.useRef<HTMLButtonElement>(null);
  const selectedMonthRef = React.useRef<HTMLButtonElement>(null);
  const selectedDate = React.useMemo(() => parseDateValue(value), [value]);
  const initialMonth = React.useMemo(
    () => clampMonth(selectedDate ?? endMonth ?? new Date(), startMonth, endMonth),
    [selectedDate, startMonth, endMonth],
  );
  const [month, setMonth] = React.useState(initialMonth);
  const hasCompactCaption = captionLayout !== 'label';
  const firstYear = startMonth?.getFullYear() ?? month.getFullYear() - 100;
  const lastYear = endMonth?.getFullYear() ?? month.getFullYear();
  const years = React.useMemo(
    () =>
      Array.from({ length: Math.max(0, lastYear - firstYear + 1) }, (_, index) => lastYear - index),
    [firstYear, lastYear],
  );

  React.useLayoutEffect(() => {
    if (view === 'year') {
      selectedYearRef.current?.scrollIntoView({ block: 'center' });
      selectedYearRef.current?.focus({ preventScroll: true });
    } else if (view === 'month') {
      selectedMonthRef.current?.focus();
    }
  }, [view]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setMonth(initialMonth);
    setOpen(nextOpen);
    if (!nextOpen) setView('calendar');
    onOpenChange?.(nextOpen);
  }

  function setTriggerRef(node: HTMLButtonElement | null) {
    triggerRef.current = node;
    externalTriggerRef?.(node);
  }

  function handleSelect(date: Date | undefined) {
    onChange?.(date ? formatDateValue(date) : '');
    onDateChange?.(date);
    if (date) handleOpenChange(false);
  }

  function selectYear(year: number) {
    setMonth((current) => clampMonth(new Date(year, current.getMonth(), 1), startMonth, endMonth));
    setView('month');
  }

  function selectMonth(monthIndex: number) {
    setMonth((current) =>
      clampMonth(new Date(current.getFullYear(), monthIndex, 1), startMonth, endMonth),
    );
    setView('calendar');
  }

  function isMonthAvailable(monthIndex: number) {
    const candidate = new Date(month.getFullYear(), monthIndex, 1);
    return (
      (!startMonth || candidate >= startOfMonth(startMonth)) &&
      (!endMonth || candidate <= startOfMonth(endMonth))
    );
  }

  function handleOptionKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    columns: number,
    count: number,
  ) {
    const offsets: Partial<Record<React.KeyboardEvent['key'], number>> = {
      ArrowUp: -columns,
      ArrowDown: columns,
      ArrowLeft: -1,
      ArrowRight: 1,
      Home: -index,
      End: count - index - 1,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;

    event.preventDefault();
    const options = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      '[role="option"]:not(:disabled)',
    );
    if (!options?.length) return;

    const currentIndex = Array.from(options).indexOf(event.currentTarget);
    const targetIndex = Math.min(options.length - 1, Math.max(0, currentIndex + offset));
    options[targetIndex]?.focus();
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={setTriggerRef}
          type="button"
          role="combobox"
          aria-controls={`${id}-calendar`}
          aria-expanded={open}
          id={id}
          name={name}
          disabled={disabled}
          aria-invalid={ariaInvalid || undefined}
          data-invalid={ariaInvalid || undefined}
          aria-describedby={ariaDescribedBy}
          aria-required={ariaRequired}
          data-required={ariaRequired || undefined}
          className={cn(
            'flex h-auto w-full items-center justify-between gap-2 rounded-control border border-neutral-25 bg-background px-4 py-control-block font-body text-base leading-none font-medium tracking-normal text-foreground outline-none transition-[border-color,box-shadow] duration-200 data-[state=open]:border-primary data-[state=open]:ring-4 data-[state=open]:ring-primary-100 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-neutral-25 disabled:text-neutral-400 data-[invalid=true]:border-destructive data-[invalid=true]:ring-4 data-[invalid=true]:ring-error-100',
            className,
          )}
        >
          <span className={cn('min-w-0 truncate', !selectedDate && 'text-muted-foreground')}>
            {selectedDate ? formatDateValue(selectedDate) : placeholder}
          </span>
          <CalendarIcon
            variant="Linear"
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        id={`${id}-calendar`}
        align="start"
        sideOffset={8}
        collisionPadding={8}
        className="w-(--radix-popover-trigger-width) min-w-62 max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-[var(--radius-control)] border border-neutral-100 bg-base-white p-0 text-foreground shadow-overlay ring-0"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        onEscapeKeyDown={(event) => {
          if (view !== 'calendar') {
            event.preventDefault();
            setView('calendar');
          }
        }}
      >
        {view === 'calendar' ? (
          <Calendar
            mode="single"
            selected={selectedDate}
            month={month}
            onMonthChange={setMonth}
            onSelect={handleSelect}
            disabled={disableDate}
            startMonth={startMonth}
            endMonth={endMonth}
            captionLayout="label"
            showOutsideDays={false}
            autoFocus
            className="w-full"
            classNames={{
              root: 'w-full',
              months: 'relative flex w-full flex-col gap-3 md:flex-row',
              month: 'flex w-full flex-col gap-3',
            }}
            components={
              hasCompactCaption
                ? {
                    CaptionLabel: ({ children, className }) => (
                      <button
                        type="button"
                        className={cn(
                          className,
                          'rounded-md px-2 py-1 hover:bg-primary-25 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        )}
                        aria-label={`Choose month and year, currently ${children}`}
                        onClick={() => setView('year')}
                      >
                        {children}
                      </button>
                    ),
                  }
                : undefined
            }
          />
        ) : (
          <div className="flex h-64 w-full flex-col p-3" data-picker-view={view}>
            <div className="relative flex h-8 shrink-0 items-center justify-center">
              <button
                type="button"
                onClick={() => setView(view === 'month' ? 'year' : 'calendar')}
                className="absolute left-0 flex size-8 items-center justify-center rounded-full text-neutral-600 hover:bg-primary-25 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label={view === 'month' ? 'Back to year selection' : 'Back to calendar'}
              >
                <ArrowLeft2 variant="Linear" className="size-4" aria-hidden="true" />
              </button>
              <h2 className="text-sm font-semibold">
                {view === 'year' ? 'Select year' : `Select month · ${month.getFullYear()}`}
              </h2>
            </div>

            {view === 'year' ? (
              <div
                role="listbox"
                aria-label="Year"
                className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-neutral-50 p-1"
              >
                {years.map((year, index) => {
                  const selected = year === month.getFullYear();
                  return (
                    <button
                      key={year}
                      ref={selected ? selectedYearRef : undefined}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => selectYear(year)}
                      onKeyDown={(event) => handleOptionKeyDown(event, index, 1, years.length)}
                      className="flex w-full items-center justify-center rounded-md px-3 py-2 text-sm font-medium hover:bg-primary-25 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary aria-selected:bg-primary aria-selected:text-primary-foreground"
                    >
                      {year}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                role="listbox"
                aria-label="Month"
                className="mt-3 grid flex-1 grid-cols-3 content-center gap-2"
              >
                {Array.from({ length: 12 }, (_, monthIndex) => {
                  const selected = monthIndex === month.getMonth();
                  const label = new Date(2000, monthIndex, 1).toLocaleString(undefined, {
                    month: 'short',
                  });
                  return (
                    <button
                      key={label}
                      ref={selected ? selectedMonthRef : undefined}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      disabled={!isMonthAvailable(monthIndex)}
                      onClick={() => selectMonth(monthIndex)}
                      onKeyDown={(event) => handleOptionKeyDown(event, monthIndex, 3, 12)}
                      className="rounded-md px-2 py-3 text-sm font-medium hover:bg-primary-25 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:text-neutral-300 aria-selected:bg-primary aria-selected:text-primary-foreground"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export { DatePicker, formatDateValue, parseDateValue };
export type { DatePickerProps };
