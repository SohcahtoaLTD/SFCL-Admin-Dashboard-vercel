'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { LoaderCircleIcon } from 'lucide-react';
import { Slot } from 'radix-ui';

const buttonVariants = cva(
  'button group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap select-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'button-primary',
        primary: 'button-primary',
        dark: 'button-dark',
        forest: 'button-forest',
        coffee: 'button-coffee',
        white: 'button-white',
        secondary: 'button-secondary',
        tertiary: 'button-tertiary',
        ghost: 'button-ghost',
        destructive: 'button-destructive',
        // Preserve existing consumers while exposing the design's family names.
        outline: 'button-white',
        link: 'button-tertiary',
      },
      size: {
        default: 'button-medium',
        medium: 'button-medium',
        sm: 'button-small',
        lg: 'button-large',
        xs: 'button-small',
        icon: 'button-medium button-icon relative size-8',
        'icon-xs': 'button-small button-icon relative size-6',
        'icon-sm': 'button-small button-icon relative size-7',
        'icon-lg': 'button-large button-icon relative size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Pass a boolean throughout the operation to reserve spinner space. */
    loading?: boolean;
  };

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  loading,
  disabled,
  children,
  onClickCapture,
  onKeyDownCapture,
  tabIndex,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  const slottedChild =
    asChild && React.isValidElement<React.ComponentProps<'button'>>(children) ? children : null;
  const childDisabled =
    slottedChild?.props.disabled ||
    slottedChild?.props['aria-disabled'] === true ||
    slottedChild?.props['aria-disabled'] === 'true';
  const unavailable =
    disabled ||
    loading ||
    childDisabled ||
    props['aria-disabled'] === true ||
    props['aria-disabled'] === 'true';
  const iconOnly = size?.startsWith('icon');

  function preventActivation(event: React.SyntheticEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  // Slot prioritizes child props/handlers. Normalize unavailable children so
  // their capture handlers cannot fire before the shared activation guard.
  const content =
    slottedChild && unavailable
      ? React.cloneElement(slottedChild, {
          disabled: true,
          'aria-disabled': true,
          'aria-busy': loading || props['aria-busy'] || slottedChild.props['aria-busy'],
          tabIndex: -1,
          onClickCapture: preventActivation,
          onKeyDownCapture: (event) => {
            if (event.key === 'Enter' || event.key === ' ') preventActivation(event);
            else slottedChild.props.onKeyDownCapture?.(event);
          },
        })
      : children;

  return (
    <Comp
      {...props}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      aria-busy={loading || props['aria-busy']}
      aria-disabled={unavailable || undefined}
      disabled={disabled || loading}
      tabIndex={asChild && unavailable ? -1 : tabIndex}
      className={cn(buttonVariants({ variant, size, className }))}
      onClickCapture={(event) => {
        if (unavailable) {
          preventActivation(event);
          return;
        }
        onClickCapture?.(event);
      }}
      onKeyDownCapture={(event) => {
        if (unavailable && (event.key === 'Enter' || event.key === ' ')) {
          preventActivation(event);
          return;
        }
        onKeyDownCapture?.(event);
      }}
    >
      {loading !== undefined && !iconOnly && (
        <LoaderCircleIcon
          aria-hidden="true"
          className={cn('motion-safe:animate-spin', !loading && 'invisible')}
        />
      )}
      <Slot.Slottable>{content}</Slot.Slottable>
      {loading && iconOnly && (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center rounded-[inherit] bg-inherit"
        >
          <LoaderCircleIcon className="motion-safe:animate-spin" />
        </span>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
