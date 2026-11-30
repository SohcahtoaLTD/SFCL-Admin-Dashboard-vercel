'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';
import { Add } from 'iconsax-reactjs';

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 isolate z-50 bg-black/40 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-safe:duration-(--motion-duration-standard) motion-safe:ease-(--motion-easing-out) motion-reduce:duration-0',
        className,
      )}
      {...props}
    />
  );
}

export const MODAL_POSITION_CLASS = 'fixed top-12 left-1/2 z-50 -translate-x-1/2 sm:top-14';
export const MODAL_MAX_HEIGHT_CLASS = 'max-h-[calc(100dvh-6rem)] sm:max-h-[calc(100dvh-7rem)]';
export const MODAL_OVERLAY_CLASS =
  'fixed inset-0 z-50 bg-black/40 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-safe:duration-200 motion-reduce:animate-none';
export const MODAL_CONTAINER_BASE_CLASS =
  'fixed top-12 left-1/2 z-50 flex max-h-[calc(100dvh-6rem)] w-[calc(100%-2rem)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-neutral-25 bg-cream shadow-xl outline-none focus:outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-safe:duration-200 motion-reduce:animate-none sm:top-14 sm:max-h-[calc(100dvh-7rem)]';

const dialogContentVariants = cva(
  'fixed top-12 left-1/2 z-50 grid w-full -translate-x-1/2 bg-popover text-sm text-popover-foreground border border-neutral-25 rounded-2xl shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-safe:duration-(--motion-duration-standard) motion-safe:ease-(--motion-easing-out) motion-reduce:duration-0 sm:top-14',
  {
    variants: {
      size: {
        default:
          'max-w-[calc(100%-2rem)] max-h-[calc(100dvh-6rem)] gap-4 rounded-2xl p-5 sm:max-w-md sm:max-h-[calc(100dvh-7rem)] sm:p-6',
        confirmation:
          'max-w-[calc(100%-2rem)] max-h-[calc(100dvh-6rem)] gap-0 rounded-2xl bg-cream-dark p-5 text-center shadow-xl sm:max-w-122.5 sm:max-h-[calc(100dvh-7rem)] sm:px-8.75 sm:py-11',
        onboarding:
          'h-auto max-h-[calc(100dvh-6rem)] max-w-[calc(100%-2rem)] overflow-hidden rounded-2xl shadow-xl sm:max-h-[calc(100dvh-7rem)] lg:h-[min(786px,calc(100dvh-7rem))] lg:max-w-[1006px]',
        details:
          'max-h-[calc(100dvh-6rem)] max-w-[calc(100%-2rem)] overflow-hidden rounded-2xl shadow-xl sm:max-w-lg sm:max-h-[calc(100dvh-7rem)]',
      },
    },
    defaultVariants: { size: 'default' },
  },
);

function DialogContent({
  className,
  children,
  showCloseButton = true,
  size,
  overlayClassName,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  overlayClassName?: string;
} & VariantProps<typeof dialogContentVariants>) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(dialogContentVariants({ size }), className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button
              variant="ghost"
              className={cn(
                'absolute rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-ink-strong focus-visible:outline-3 focus-visible:outline-primary-500',
                size === 'onboarding'
                  ? 'top-4 right-4 size-10 sm:top-6 sm:right-6'
                  : 'top-3 right-3 size-9 sm:top-4 sm:right-4',
              )}
              size="icon"
            >
              <Add
                size={size === 'onboarding' ? 24 : 20}
                variant="Linear"
                color="currentColor"
                className="rotate-45"
                aria-hidden="true"
              />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="dialog-header" className={cn('flex flex-col gap-2', className)} {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        '-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('font-heading text-base leading-none font-medium', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
