'use client';

import type { ComponentProps } from 'react';
import { cn } from 'cn';
import { InfoCircle } from 'iconsax-reactjs';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface InfoTooltipProps {
  /** Primary explanation shown inside the tooltip. Line breaks are kept. */
  description: string;
  /** Optional secondary guidance, such as where to obtain the item. */
  source?: string;
  /** Bold prefix rendered before `source`. */
  sourceLabel?: string;
  /** Accessible name for the icon trigger button. */
  label: string;
  side?: ComponentProps<typeof TooltipContent>['side'];
  align?: ComponentProps<typeof TooltipContent>['align'];
  className?: string;
}

/**
 * Reusable info-circle trigger and coffee-surface tooltip built on the shared Tooltip primitive.
 */
export function InfoTooltip({
  description,
  source,
  sourceLabel = 'Get it from:',
  label,
  side = 'bottom',
  align = 'start',
  className,
}: InfoTooltipProps) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(
              'inline-flex shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coffee-500',
              className,
            )}
          >
            <InfoCircle size={16} variant="Linear" color="currentColor" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          variant="coffee"
          side={side}
          align={align}
          sideOffset={10}
          alignOffset={-28}
        >
          <p className="whitespace-pre-line">{description}</p>
          {source ? (
            <p className="mt-4 text-neutral-300">
              <strong className="font-bold text-base-white">{sourceLabel}</strong> {source}
            </p>
          ) : null}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
