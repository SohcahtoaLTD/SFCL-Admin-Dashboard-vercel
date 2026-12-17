'use client';

import * as React from 'react';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { cn } from 'cn';
import { Label } from './label';
import { Textarea } from './textarea';

interface BaseControlledTextareaProps extends Omit<
  React.ComponentProps<'textarea'>,
  'name' | 'defaultValue'
> {
  label?: React.ReactNode;
  description?: string;
  required?: boolean;
  containerClassName?: string;
  error?: string;
}

interface RHFControlledTextareaProps<
  TFieldValues extends FieldValues,
> extends BaseControlledTextareaProps {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
}

interface StandaloneControlledTextareaProps extends BaseControlledTextareaProps {
  control?: never;
  name?: string;
}

type ControlledTextareaProps<TFieldValues extends FieldValues = FieldValues> =
  | RHFControlledTextareaProps<TFieldValues>
  | StandaloneControlledTextareaProps;

interface TextareaFieldProps extends BaseControlledTextareaProps {
  id: string;
  name?: string;
  ref?: React.Ref<HTMLTextAreaElement>;
}

function TextareaField({
  id,
  name,
  label,
  description,
  required,
  className,
  containerClassName,
  disabled,
  error,
  ref,
  ...props
}: TextareaFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const computedDescribedBy = cn(descriptionId, errorId, props['aria-describedby']) || undefined;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.25', containerClassName)}>
      {label && (
        <Label
          htmlFor={id}
          className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold tracking-normal text-ink-strong"
        >
          {label}
        </Label>
      )}
      <Textarea
        {...props}
        ref={ref}
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        aria-invalid={props['aria-invalid'] ?? (!!error || undefined)}
        aria-describedby={computedDescribedBy}
        className={cn(
          'min-h-16 rounded-lg border-neutral-50 bg-base-white px-4 py-3 font-body text-body-md leading-(--text-body-base--line-height) font-medium tracking-normal placeholder:text-(length:--text-body-base) placeholder:leading-[var(--text-body-base--line-height)] placeholder:font-medium placeholder:tracking-normal md:text-[length:var(--text-body-base)] md:leading-[var(--text-body-base--line-height)]',
          className,
        )}
      />
      {description && !error && (
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function RHFControlledTextarea<TFieldValues extends FieldValues>({
  control,
  name,
  id,
  error,
  ref,
  ...props
}: RHFControlledTextareaProps<TFieldValues> & { ref?: React.Ref<HTMLTextAreaElement> }) {
  const { field, fieldState } = useController({ control, name });
  const textareaId = id ?? name;
  const errorMessage = error ?? fieldState.error?.message;

  return (
    <TextareaField
      {...props}
      {...field}
      ref={ref ?? field.ref}
      id={textareaId}
      name={name}
      error={errorMessage}
    />
  );
}

/**
 * Reusable controlled textarea field: `Label` + `Textarea` supporting both React Hook Form
 * (`control` + `name`) and standalone controlled usage (`value` + `onChange`),
 * with optional label, description, and validation state.
 */
function ControlledTextarea<TFieldValues extends FieldValues = FieldValues>(
  props: ControlledTextareaProps<TFieldValues> & { ref?: React.Ref<HTMLTextAreaElement> },
) {
  if ('control' in props && props.control) {
    return (
      <RHFControlledTextarea
        {...(props as RHFControlledTextareaProps<TFieldValues> & {
          ref?: React.Ref<HTMLTextAreaElement>;
        })}
      />
    );
  }

  const { id, name, ...rest } = props as StandaloneControlledTextareaProps & {
    ref?: React.Ref<HTMLTextAreaElement>;
  };
  return <TextareaField id={id ?? name ?? 'textarea'} name={name} {...rest} />;
}

export { ControlledTextarea };
export type { ControlledTextareaProps };
