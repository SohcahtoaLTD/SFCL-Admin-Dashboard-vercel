'use client';

import * as React from 'react';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { cn } from 'cn';
import { Input } from './input';
import { Label } from './label';

interface ControlledInputProps<TFieldValues extends FieldValues> extends Omit<
  React.ComponentProps<'input'>,
  'name' | 'defaultValue'
> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  label?: React.ReactNode;
  description?: string;
  descriptionClassName?: string;
  required?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Reusable controlled text field: `Label` + `Input` bound to React Hook Form,
 * with optional label, description, validation state, and explicit left/right
 * icon adornments.
 */
function ControlledInput<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  descriptionClassName,
  required,
  leftIcon,
  rightIcon,
  className,
  containerClassName,
  type = 'text',
  disabled,
  id,
  ...props
}: ControlledInputProps<TFieldValues>) {
  const { field, fieldState } = useController({ control, name });
  const inputId = id ?? name;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = fieldState.error ? `${inputId}-error` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.25', containerClassName)}>
      {label && (
        <Label
          htmlFor={inputId}
          className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold tracking-normal text-ink-strong"
        >
          {label}
        </Label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-4 flex items-center text-muted-foreground [&_svg]:size-5"
          >
            {leftIcon}
          </span>
        )}
        <Input
          {...props}
          {...field}
          id={inputId}
          type={type}
          required={required}
          disabled={disabled}
          aria-invalid={!!fieldState.error || undefined}
          aria-describedby={cn(descriptionId, errorId) || undefined}
          className={cn(
            'h-auto rounded-control border-neutral-50 bg-base-white px-4 py-4 font-body text-body-md leading-(--text-body-base--line-height) font-medium tracking-normal placeholder:text-(length:--text-body-base) placeholder:leading-[var(--text-body-base--line-height)] placeholder:font-medium placeholder:tracking-normal md:text-[length:var(--text-body-base)] md:leading-[var(--text-body-base--line-height)] lg:rounded-control lg:bg-background lg:py-control-block',
            className,
            leftIcon && 'pl-11.5',
            rightIcon && 'pr-11.5',
          )}
        />
        {rightIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-4 flex items-center text-muted-foreground [&_svg]:size-4"
          >
            {rightIcon}
          </span>
        ) : null}
      </div>
      {description && !fieldState.error && (
        <p id={descriptionId} className={cn('text-sm text-muted-foreground', descriptionClassName)}>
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

export { ControlledInput };
