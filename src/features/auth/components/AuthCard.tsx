import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';

interface AuthCardProps {
  title: string;
  description?: ReactNode;
  onBack?: () => void;
  backHref?: string;
  onSubmit?: () => void;
  children: ReactNode;
  className?: string;
  contentGapClassName?: string;
}

/** Shared cream, centered card chrome for every admin auth screen. */
function AuthCard({ title, description, onBack, backHref, onSubmit, children, className, contentGapClassName = 'mt-7.5' }: AuthCardProps) {
  const backButton = (onBack || backHref) && (
    backHref ? (
      <Link href={backHref} aria-label="Go back" className="back-button size-11 shrink-0">
        <ArrowLeft size={24} variant="Linear" color="currentColor" aria-hidden="true" />
      </Link>
    ) : (
      <button
        type="button"
        onClick={onBack}
        aria-label="Go back"
        className="back-button size-11 shrink-0 cursor-pointer"
      >
        <ArrowLeft size={24} variant="Linear" color="currentColor" aria-hidden="true" />
      </button>
    )
  );

  const body = (
    <>
      {backButton}
      <div className="flex w-full flex-col gap-[10px]">
        <h1 className="font-display text-[30px] leading-[120%] font-[800] tracking-[-0.45px] text-ink-strong">
          {title}
        </h1>
        {description && (
          <p className="font-body text-[13px] leading-[150%] font-[500] text-[#7A7168] tracking-normal">
            {description}
          </p>
        )}
      </div>
      <div className={cn('flex w-full flex-col gap-5', contentGapClassName)}>{children}</div>
    </>
  );

  return (
    <Card className={cn('w-full max-w-[510px] items-start gap-[30px] rounded-xl border border-neutral-50 bg-cream p-[30px] shadow-sm ring-0', className)}>
      {onSubmit ? (
        <form
          className="flex w-full flex-col gap-[30px]"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {body}
        </form>
      ) : (
        body
      )}
    </Card>
  );
}

export { AuthCard };
