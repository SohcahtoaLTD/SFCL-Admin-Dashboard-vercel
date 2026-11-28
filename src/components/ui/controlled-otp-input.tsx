'use client';

import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { cn } from 'cn';
import { InputOTP, InputOTPGroup, InputOTPSlot } from './input-otp';

interface ControlledOtpInputProps<TFieldValues extends FieldValues> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  length?: number;
  disabled?: boolean;
  containerClassName?: string;
  /** Allows a parent auth banner to own the visible error while retaining the input's ARIA state. */
  hideError?: boolean;
  errorDescriptionId?: string;
}

/**
 * Reusable controlled OTP field: `InputOTP` bound to React Hook Form. Built
 * because the identical N-slot code entry UI is genuinely reused across the
 * email-confirmation and BVN-phone-confirmation steps.
 */
function ControlledOtpInput<TFieldValues extends FieldValues>({
  control,
  name,
  length = 6,
  disabled,
  containerClassName,
  hideError = false,
  errorDescriptionId,
}: ControlledOtpInputProps<TFieldValues>) {
  const { field, fieldState } = useController({ control, name });
  const errorId = fieldState.error ? (errorDescriptionId ?? `${name}-error`) : undefined;

  return (
    <div className={cn('flex flex-col gap-2', containerClassName)}>
      <InputOTP
        ref={(element) => field.ref(element)}
        name={name}
        maxLength={length}
        value={field.value ?? ''}
        onChange={(value) => field.onChange(value.replace(/\D/g, '').slice(0, length))}
        onBlur={field.onBlur}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-invalid={!!fieldState.error || undefined}
        aria-describedby={errorId}
        aria-label="One-time verification code"
        pattern="[0-9]*"
        containerClassName="w-full min-w-0 max-w-full gap-[5px]"
      >
        <InputOTPGroup className="w-full min-w-0 max-w-full justify-between gap-[5px]">
          {Array.from({ length }).map((_, index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className="h-[51px] w-[calc((100%-1.5625rem)/6)] min-w-0 max-w-14.5 shrink !rounded-[12px] !border-neutral-25 bg-base-white px-4 py-[13px] data-[active=true]:!border-primary data-[active=true]:ring-primary/30 lg:h-14 lg:w-14.5 lg:max-w-none lg:!rounded-lg"
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {fieldState.error && !hideError && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {fieldState.error.message}
        </p>
      )}
    </div>
  );
}

export { ControlledOtpInput };
