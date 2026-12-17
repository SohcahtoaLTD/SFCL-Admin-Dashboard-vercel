'use client';

import type * as React from 'react';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { cn } from 'cn';
import { Label } from './label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

interface ControlledSelectOption {
  label: string;
  value: string;
}

interface ControlledSelectProps<TFieldValues extends FieldValues> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  options: ControlledSelectOption[];
  label?: React.ReactNode;
  placeholder?: string;
  description?: string;
  required?: boolean;
  disabled?: boolean;
  containerClassName?: string;
  labelClassName?: string;
  triggerClassName?: string;
}

/** Reusable controlled select: `Label` + `Select` bound to React Hook Form. */
function ControlledSelect<TFieldValues extends FieldValues>({
  control,
  name,
  options,
  label,
  placeholder,
  description,
  required,
  disabled,
  containerClassName,
  labelClassName,
  triggerClassName,
}: ControlledSelectProps<TFieldValues>) {
  const { field, fieldState } = useController({ control, name });
  const inputId = name;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = fieldState.error ? `${inputId}-error` : undefined;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.25', containerClassName)}>
      {label && (
        <Label
          htmlFor={inputId}
          className={cn(
            'font-body text-[length:var(--text-body-sm)] leading-[var(--text-body-sm--line-height)] font-bold tracking-normal text-ink-strong',
            labelClassName,
          )}
        >
          {label}
        </Label>
      )}
      <Select value={field.value ?? ''} onValueChange={field.onChange} disabled={disabled}>
        <SelectTrigger
          id={inputId}
          size="control"
          {...field}
          aria-invalid={!!fieldState.error || undefined}
          aria-required={required || undefined}
          aria-describedby={cn(descriptionId, errorId) || undefined}
          className={triggerClassName}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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

export { ControlledSelect };
export type { ControlledSelectOption, ControlledSelectProps };
