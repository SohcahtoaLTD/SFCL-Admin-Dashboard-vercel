import * as React from 'react';
import Image from 'next/image';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const ADMIN_EMPTY_STATE_ILLUSTRATION = {
  src: '/admin-empty-state.svg',
  width: 328,
  height: 201,
  className: 'h-auto w-full max-w-70',
} as const;

const EMPTY_STATE_ILLUSTRATIONS = {
  transactions: ADMIN_EMPTY_STATE_ILLUSTRATION,
  investments: ADMIN_EMPTY_STATE_ILLUSTRATION,
  loans: ADMIN_EMPTY_STATE_ILLUSTRATION,
  search: ADMIN_EMPTY_STATE_ILLUSTRATION,
} as const;

export type EmptyStateIllustrationVariant = keyof typeof EMPTY_STATE_ILLUSTRATIONS;

function EmptyStateIllustration({
  variant = 'transactions',
  className,
}: {
  variant?: EmptyStateIllustrationVariant;
  className?: string;
}) {
  const asset = EMPTY_STATE_ILLUSTRATIONS[variant];
  return (
    <Image
      src={asset.src}
      alt=""
      width={asset.width}
      height={asset.height}
      className={cn(asset.className, className)}
    />
  );
}

const emptyStateVariants = cva(
  'flex w-full min-w-0 flex-col items-center justify-center text-center',
  {
    variants: {
      /* `sm` serves states nested in a panel or sidebar; `default` serves a
         panel-level state that owns the whole surface. Matches Card's vocabulary. */
      size: {
        default: 'gap-3',
        sm: 'gap-1.5',
      },
    },
    defaultVariants: { size: 'default' },
  },
);

const headingVariants = cva('font-display wrap-break-word text-ink-strong', {
  variants: {
    size: { default: 'text-display-xs font-extrabold', sm: 'text-base font-bold' },
  },
  defaultVariants: { size: 'default' },
});

const descriptionVariants = cva('font-body font-normal wrap-break-word text-neutral-300', {
  variants: {
    size: { default: 'text-[13px] leading-5', sm: 'text-xs leading-4.5' },
    /* The design wraps page-level copy at 300px and the wider detail-panel
       copy ("No … selected") at 344px. */
    width: { default: 'max-w-75', wide: 'max-w-86' },
  },
  defaultVariants: { size: 'default', width: 'default' },
});

/** Pill call to action shared by every empty and error state. */
const emptyStateActionVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border font-body font-bold whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        outline:
          'border-neutral-50 bg-white text-ink-strong hover:bg-cream-dark focus-visible:outline-primary-500',
        primary:
          'border-primary-500 bg-primary-500 text-white hover:bg-primary-600 focus-visible:outline-primary-200',
        coffee:
          'border-coffee-500 bg-coffee-500 text-white hover:border-coffee-500/80 hover:bg-coffee-500/80 focus-visible:outline-primary-100',
        forest:
          'border-forest bg-forest text-white hover:border-forest-dark hover:bg-forest-dark focus-visible:outline-forest',
      },
      size: {
        default: 'h-10 px-6 text-[13px]',
        sm: 'h-8 px-4 text-xs',
      },
    },
    defaultVariants: { variant: 'outline', size: 'default' },
  },
);

/* `title` and `children` are omitted deliberately: `ComponentProps<'div'>`
   already declares both, so a `title` prop would silently shadow the native
   tooltip attribute and a caller-passed `children` would be typed as valid and
   then discarded. */
interface EmptyStateProps extends Omit<React.ComponentProps<'div'>, 'title' | 'children'> {
  heading: string;
  description?: React.ReactNode;
  /** Optional; decorative imagery must supply its own `alt=""`/`aria-hidden`. */
  illustration?: React.ReactNode;
  /** Trailing call to action, composed by the caller with `emptyStateActionVariants`. */
  actions?: React.ReactNode;
  /** Heading level for the surrounding document outline. Defaults to `h3`. */
  headingAs?: 'h2' | 'h3' | 'h4';
  size?: 'default' | 'sm';
  /** `wide` suits detail panels whose copy runs longer. */
  descriptionWidth?: 'default' | 'wide';
}

/**
 * Empty and error state content stack. Surface, padding and min-height belong
 * to the caller so it can nest inside an existing panel.
 */
function EmptyState({
  heading,
  description,
  illustration,
  actions,
  headingAs: Heading = 'h3',
  size = 'default',
  descriptionWidth = 'default',
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      data-size={size}
      className={cn(emptyStateVariants({ size }), className)}
      {...props}
    >
      {illustration}
      <Heading className={headingVariants({ size })}>{heading}</Heading>
      {description && (
        <p className={descriptionVariants({ size, width: descriptionWidth })}>{description}</p>
      )}
      {actions}
    </div>
  );
}

export { EmptyState, EmptyStateIllustration, emptyStateActionVariants };
export { ErrorState, type ErrorStateProps } from './error-state';
