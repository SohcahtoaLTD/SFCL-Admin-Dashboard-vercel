import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
    <Button
      {...(backHref
        ? { asChild: true }
        : { type: 'button' as const, onClick: onBack })}
      variant="outline"
      size="icon"
      aria-label="Go back"
      className="mb-0 flex h-[44px] min-w-[44px] items-center justify-center gap-[12px] rounded-[296px] border-0 bg-glass-cream px-[2px] py-0 shadow-diffuse hover:bg-neutral-50"
    >
      {backHref ? (
        <Link href={backHref}>
          <ArrowLeft variant="Linear" className="size-6 text-ink-strong" aria-hidden="true" />
        </Link>
      ) : (
        <ArrowLeft variant="Linear" className="size-6 text-ink-strong" aria-hidden="true" />
      )}
    </Button>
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
