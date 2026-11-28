'use client';

import * as React from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { ArrowDown2, ArrowUp2 } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';

function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn('scroll-my-1 p-1', className)}
      {...props}
    />
  );
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: 'sm' | 'default' | 'control';
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border border-neutral-25 bg-background px-4 font-body text-[length:var(--text-body-base)] leading-[var(--text-body-base--line-height)] font-medium tracking-normal text-foreground whitespace-nowrap outline-none select-none transition-[border-color,box-shadow] duration-200 data-placeholder:text-muted-foreground data-[size=default]:h-auto data-[size=default]:py-(--spacing-control-block) data-[size=control]:h-auto data-[size=control]:py-(--spacing-control-block) data-[size=sm]:h-9 data-[size=sm]:rounded-[var(--radius-md)] data-[state=open]:border-primary data-[state=open]:ring-4 data-[state=open]:ring-primary-100 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-neutral-25 disabled:text-neutral-400 disabled:opacity-100 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-error-100 dark:bg-input/30 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ArrowDown2 variant="Linear" className="pointer-events-none size-4 text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  position = 'popper',
  align = 'start',
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        className={cn(
          'relative z-50 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) overflow-hidden rounded-[var(--radius-control)] border border-neutral-100 bg-base-white text-foreground shadow-overlay duration-100 data-[side=bottom]:origin-top data-[side=bottom]:slide-in-from-top-1 data-[side=left]:origin-right data-[side=left]:slide-in-from-right-1 data-[side=right]:origin-left data-[side=right]:slide-in-from-left-1 data-[side=top]:origin-bottom data-[side=top]:slide-in-from-bottom-1 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
          className,
        )}
        position={position}
        align={align}
        sideOffset={8}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport data-position={position} className="w-full">
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn('px-1.5 py-1 text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        'relative flex min-h-12 w-full cursor-default items-center px-4 py-3 font-body text-[length:var(--text-body-base)] leading-[var(--text-body-base--line-height)] font-medium tracking-normal text-neutral-700 outline-none select-none data-highlighted:bg-primary-25 data-highlighted:text-foreground data-[state=checked]:bg-primary-50 data-[state=checked]:text-primary data-[state=checked]:data-highlighted:bg-primary-50 data-[state=checked]:data-highlighted:text-primary data-disabled:pointer-events-none data-disabled:bg-neutral-25 data-disabled:text-neutral-400',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn('pointer-events-none -mx-1 my-1 h-px bg-border', className)}
      {...props}
    />
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ArrowUp2 variant="Linear" />
    </SelectPrimitive.ScrollUpButton>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ArrowDown2 variant="Linear" />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
