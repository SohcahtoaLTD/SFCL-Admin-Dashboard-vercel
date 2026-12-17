'use client';

import type * as React from 'react';
import type { Control, FieldValues, Path, PathValue } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { cn } from 'cn';

import { DatePicker, type DatePickerProps } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';

interface ControlledDatePickerProps<TFieldValues extends FieldValues> extends Omit<
  DatePickerProps,
  'value' | 'onChange' | 'name' | 'id' | 'aria-invalid' | 'aria-describedby'
> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  label?: React.ReactNode;
  description?: string;
  required?: boolean;
  containerClassName?: string;
}

function ControlledDatePicker<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  containerClassName,
  onOpenChange,
  ...props
}: ControlledDatePickerProps<TFieldValues>) {
  const { field, fieldState } = useController({ control, name });
  const inputId = name;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = fieldState.error ? `${inputId}-error` : undefined;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.25', containerClassName)}>
      {label && (
        <Label
          htmlFor={inputId}
          className="font-body text-[length:var(--text-body-sm)] leading-[var(--text-body-sm--line-height)] font-bold tracking-normal text-ink-strong"
        >
          {label}
        </Label>
      )}
      <DatePicker
        {...props}
        id={inputId}
        name={field.name}
        value={typeof field.value === 'string' ? field.value : ''}
        onChange={(value) => field.onChange(value as PathValue<TFieldValues, Path<TFieldValues>>)}
        aria-invalid={!!fieldState.error}
        aria-describedby={cn(descriptionId, errorId) || undefined}
        aria-required={required || undefined}
        triggerRef={field.ref}
        onOpenChange={(open) => {
          onOpenChange?.(open);
          if (!open) field.onBlur();
        }}
      />
      {description && !fieldState.error && (
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {fieldState.error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {fieldState.error.message}
        </p>
      )}
    </div>
  );
}

export { ControlledDatePicker };
export type { ControlledDatePickerProps };
