'use client';

import * as React from 'react';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { Eye, EyeSlash } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { Input } from './input';
import { Label } from './label';

interface ControlledPasswordInputProps<TFieldValues extends FieldValues>
  extends Omit<React.ComponentProps<'input'>, 'name' | 'defaultValue' | 'type'> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  label?: React.ReactNode;
  required?: boolean;
  containerClassName?: string;
}

/** Password field with a show/hide toggle, matching the admin auth designs. */
function ControlledPasswordInput<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  required,
  className,
  containerClassName,
  disabled,
  id,
  ...props
}: ControlledPasswordInputProps<TFieldValues>) {
  const { field, fieldState } = useController({ control, name });
  const [visible, setVisible] = React.useState(false);
  const inputId = id ?? name;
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
        <Input
          {...props}
          {...field}
          id={inputId}
          type={visible ? 'text' : 'password'}
          required={required}
          disabled={disabled}
          aria-invalid={!!fieldState.error || undefined}
          aria-describedby={errorId}
          className={cn(
            'h-auto rounded-control border-neutral-50 bg-base-white px-4 py-4 pr-11.5 font-body text-body-md leading-(--text-body-base--line-height) font-medium tracking-normal placeholder:text-(length:--text-body-base) placeholder:leading-[var(--text-body-base--line-height)] placeholder:font-medium placeholder:tracking-normal md:text-[length:var(--text-body-base)] md:leading-[var(--text-body-base--line-height)] lg:rounded-control lg:bg-background lg:py-control-block',
            className,
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          tabIndex={-1}
          className="absolute right-2 flex size-9 items-center justify-center rounded-md text-[#8E877F] transition-colors hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none"
        >
          {visible ? (
            <Eye variant="Linear" className="size-5" aria-hidden="true" />
          ) : (
            <EyeSlash variant="Linear" className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>
      {fieldState.error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {fieldState.error.message}
        </p>
      )}
    </div>
  );
}

export { ControlledPasswordInput };
