import type { ReactNode } from 'react';
import Link from 'next/link';
import { CloseCircle, InfoCircle, TickCircle } from 'iconsax-reactjs';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type {
  AccountClosureCheck,
  AccountClosureCustomer,
  ClosureTimelineStep,
} from '../types/account-closure';

export const closureCardClass = 'rounded-2xl border border-neutral-50 bg-base-white/60';

interface ClosureCustomerCardProps {
  userId: string;
  customer?: AccountClosureCustomer;
  reason: string | null;
  onNavigate?: () => void;
}

export function ClosureCustomerCard({
  userId,
  customer,
  reason,
  onNavigate,
}: ClosureCustomerCardProps) {
  const name = customer?.name && customer.name !== 'N/A' ? customer.name : 'Customer';
  return (
    <div
      className={cn(
        closureCardClass,
        'flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-[18px]',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <AvatarInitials name={name} className="text-base" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <p className="truncate font-body text-base leading-[150%] font-medium text-ink-strong">
              {name}
            </p>
            {userId ? (
              <Link
                href={`/customers/${encodeURIComponent(userId)}`}
                onClick={onNavigate}
                className="font-body text-[15px] leading-[150%] font-bold text-primary-500 underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
              >
                View customer
              </Link>
            ) : null}
          </div>
          <p className="mt-1 truncate font-body text-[15px] leading-[150%] font-normal text-neutral-400">
            {customer?.email && customer.email !== '—'
              ? customer.email
              : `ID ${userId.slice(0, 8) || '—'}`}
          </p>
        </div>
      </div>
      <div className="min-w-0 sm:max-w-[45%] sm:text-right">
        <p className="font-body text-[13px] leading-[150%] font-bold tracking-[0.02em] text-neutral-400 uppercase">
          Reason
        </p>
        <p className="mt-1.5 font-body text-[15px] leading-[150%] font-medium break-words text-ink-strong">
          {reason ?? 'No reason given'}
        </p>
      </div>
    </div>
  );
}

const TIMELINE_DOT_CLASS: Record<ClosureTimelineStep['state'], string> = {
  done: 'border-success-500 bg-success-500 text-base-white',
  declined: 'border-error-500 bg-error-500 text-base-white',
  current: 'border-neutral-50 bg-base-white/60',
  upcoming: 'border-neutral-50 bg-base-white/60',
};

export function ClosureTimeline({ steps }: { steps: ClosureTimelineStep[] }) {
  return (
    <ol className="flex flex-col" aria-label="Request progress">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const stateLabel =
          step.state === 'done'
            ? 'Done'
            : step.state === 'declined'
              ? 'Declined'
              : step.state === 'current'
                ? 'In progress'
                : 'Not started';
        return (
          <li key={step.key} className="relative flex gap-[18px] pb-6 last:pb-0">
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-7 bottom-0 left-[13.5px] w-px',
                  step.state === 'done' ? 'bg-success-500' : 'bg-neutral-50',
                )}
              />
            ) : null}
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 grid size-7 shrink-0 place-items-center rounded-full border',
                TIMELINE_DOT_CLASS[step.state],
              )}
            >
              {step.state === 'done' ? (
                <svg viewBox="0 0 16 16" fill="none" className="size-3">
                  <path
                    d="M3.5 8.5l3 3 6-6.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
              {step.state === 'declined' ? (
                <CloseCircle variant="Linear" className="size-3.5" />
              ) : null}
            </span>
            <div className="min-w-0">
              <p className="font-body text-[15px] leading-[150%] font-bold text-ink-strong">
                {step.title}
                <span className="sr-only"> ({stateLabel})</span>
              </p>
              <p className="font-body text-[13px] leading-[150%] break-words text-neutral-500">
                {step.description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

interface ClosureChecksProps {
  checks: AccountClosureCheck[];
  loading: boolean;
  live: boolean;
}

export function ClosureChecks({ checks, loading, live }: ClosureChecksProps) {
  return (
    <section aria-labelledby="closure-checks-heading">
      <h3
        id="closure-checks-heading"
        className="font-body text-[13px] leading-[150%] font-bold tracking-[0.02em] text-neutral-400 uppercase"
      >
        Closure checks
      </h3>
      {!live && checks.length > 0 ? (
        <p className="mt-1 font-body text-xs text-neutral-400">As they were at the last step.</p>
      ) : null}
      <div className={cn(closureCardClass, 'mt-3 px-2.5')}>
        {loading ? (
          <div className="flex flex-col gap-4 py-4" aria-label="Running closure checks">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-5 w-3/4" />
            ))}
          </div>
        ) : checks.length === 0 ? (
          <p className="py-4 font-body text-sm text-neutral-400">
            The checks run when you open a request.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-50">
            {checks.map((check) => (
              <li key={check.check} className="flex items-start gap-3 px-2.5 py-3">
                {check.ok ? (
                  <TickCircle
                    variant="Linear"
                    className="mt-px size-[18px] shrink-0 text-success-600"
                    aria-hidden="true"
                  />
                ) : (
                  <CloseCircle
                    variant="Linear"
                    className="mt-px size-[18px] shrink-0 text-error-600"
                    aria-hidden="true"
                  />
                )}
                <span className="font-body text-[15px] leading-[150%] font-normal break-words text-neutral-400">
                  <span className="sr-only">{check.ok ? 'Passed: ' : 'Failed: '}</span>
                  {check.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function ClosureNotice({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-1.5 font-body text-[15px] leading-[175%] font-normal text-neutral-400">
      <InfoCircle variant="Linear" className="mt-[5px] size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function ClosureMessage({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'warning';
  children: ReactNode;
}) {
  return (
    <p
      // Success and warning text is announced by the persistent live region around it.
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'rounded-xl border px-3.5 py-2.5 font-body text-sm font-medium',
        tone === 'error' && 'border-error-200 bg-error-50 text-error-700',
        tone === 'success' && 'border-success-200 bg-success-50 text-success-700',
        tone === 'warning' && 'border-warning-200 bg-warning-50 text-warning-800',
      )}
    >
      {children}
    </p>
  );
}
