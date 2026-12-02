import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight2 } from 'iconsax-reactjs';
import { Skeleton } from '@/components/ui/skeleton';
import type { NeedsAttentionCounts } from '../types/dashboard';

interface AttentionItem {
  key: string;
  title: string;
  subtitle: string;
  href: string;
  iconSrc: string;
}

function formatCountLabel(count: number | null, singular: string, plural: string): string {
  const resolved = count ?? 0;
  return `${resolved.toLocaleString('en-NG')} ${resolved === 1 ? singular : plural}`;
}

function NeedsAttentionPanel({ counts }: { counts: NeedsAttentionCounts }) {
  const items: AttentionItem[] = [
    {
      key: 'loans-in-review',
      title: formatCountLabel(counts.loansInReview, 'loan request in review', 'loan requests in review'),
      subtitle: 'Waiting for a decision',
      href: '/loans',
      iconSrc: '/control-first-need-attention.svg',
    },
    {
      key: 'incomplete-registrations',
      title: formatCountLabel(
        counts.incompleteRegistrations,
        'incomplete registration',
        'incomplete registrations',
      ),
      subtitle: "Customers who didn't finish sign-up",
      href: '/customers',
      iconSrc: '/registration-need-attention.svg',
    },
    {
      key: 'loan-statement-requests',
      title: formatCountLabel(
        counts.loanStatementRequests,
        'loan statement request',
        'loan statement requests',
      ),
      subtitle: 'Customers who requested for their loan statement',
      href: '/loans?view=statement-requests',
      iconSrc: '/statement-requests-need-attention.svg',
    },
  ];

  return (
    <div className="flex h-full min-h-[360px] flex-col gap-5 rounded-[20px] border border-neutral-25 bg-cream p-6">
      <h2 className="font-display text-[20px] leading-[130%] font-extrabold tracking-[-0.1px] text-ink-strong">
        Needs attention
      </h2>
      <ul className="flex flex-col gap-5 pt-2">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="group -mx-6 flex items-center gap-3 px-6 py-2.5 transition-colors hover:bg-neutral-25"
            >
              <Image src={item.iconSrc} alt="" width={44} height={44} className="size-11 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-[15px] leading-[165%] font-bold text-neutral-900">
                  {item.title}
                </span>
                <span className="block truncate font-body text-[13px] leading-[150%] font-normal text-neutral-400">
                  {item.subtitle}
                </span>
              </span>
              <ArrowRight2
                size={16}
                variant="Linear"
                className="shrink-0 text-neutral-400 transition-colors group-hover:text-neutral-600"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NeedsAttentionPanelSkeleton() {
  return (
    <div
      className="flex min-h-[380px] flex-col gap-5 rounded-[20px] border border-neutral-25 bg-cream p-5"
      aria-hidden="true"
    >
      <Skeleton className="h-6 w-36" />
      <div className="flex flex-col gap-5 pt-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 py-2.5">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export { NeedsAttentionPanel, NeedsAttentionPanelSkeleton };
