'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { Add, InfoCircle, Refresh, TickCircle, Warning2 } from 'iconsax-reactjs';

/**
 * App-wide toasts. Same look as the SFCL web app: feedback-token colours, an icon per
 * type, a dismiss button, top-centre. Mutation results (login, resend code, API errors)
 * go here; field validation stays inline next to the field.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      richColors
      closeButton
      icons={{
        success: <TickCircle variant="Linear" className="size-4" />,
        info: <InfoCircle variant="Linear" className="size-4" />,
        warning: <Warning2 variant="Linear" className="size-4" />,
        error: <Warning2 variant="Linear" className="size-4" />,
        loading: <Refresh variant="Linear" className="size-4 animate-spin" />,
        close: <Add variant="Linear" className="size-4 rotate-45" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius-lg)',
          '--success-bg': 'var(--color-feedback-success-bg)',
          '--success-border': 'var(--color-feedback-success-border)',
          '--success-text': 'var(--color-feedback-success-text)',
          '--error-bg': 'var(--color-feedback-error-bg)',
          '--error-border': 'var(--color-feedback-error-border)',
          '--error-text': 'var(--color-feedback-error-text)',
          '--warning-bg': 'var(--color-feedback-warning-bg)',
          '--warning-border': 'var(--color-feedback-warning-border)',
          '--warning-text': 'var(--color-feedback-warning-text)',
          '--info-bg': 'var(--color-feedback-info-bg)',
          '--info-border': 'var(--color-feedback-info-border)',
          '--info-text': 'var(--color-feedback-info-text)',
          fontFamily: 'var(--font-body)',
        } as React.CSSProperties
      }
      toastOptions={{
        closeButtonAriaLabel: 'Dismiss notification',
        classNames: {
          toast:
            'min-h-[58px] w-[min(340px,calc(100vw-2rem))] gap-2.5 rounded-lg border py-3 pr-10 pl-[38px] font-body text-xs leading-[140%] font-medium',
          icon: 'size-4 shrink-0',
          content: 'min-w-0 break-words',
          title: 'font-bold',
          description: '!text-current opacity-85 font-normal',
          actionButton:
            '!h-7 !shrink-0 !rounded-full !bg-[#37281f] !px-3 !font-body !text-[11px] !font-bold !text-base-white hover:!bg-[#251b14] focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#37281f]',
          closeButton:
            '!top-2.5 !right-2.5 !left-auto !size-6 !translate-x-0 !translate-y-0 !transform-none rounded-md !border-0 !bg-transparent !p-1 text-current opacity-70 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
