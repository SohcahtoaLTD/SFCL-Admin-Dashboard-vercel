import Image from 'next/image';
import { cn } from '@/lib/utils';

interface SummaryCardProps {
  label: string;
  /** The headline figure (a count or an amount). */
  value: string;
  caption: string;
  /** Icon shown at the top right. By default a bare glyph, which is placed in a round chip. */
  iconSrc: string;
  /** Set when the icon file already includes its own circle, so no chip is drawn around it. */
  iconFramed?: boolean;
  /** Tints the icon's round chip border/background to match the icon's own color (hex, e.g. "#DD4F05"). */
  iconBorderColor?: string;
  className?: string;
}

/** The four overview cards above the Investments and Loans tables. */
function SummaryCard({ label, value, caption, iconSrc, iconFramed = false, iconBorderColor, className }: SummaryCardProps) {
  return (
    <div
      className={cn(
        'flex min-h-[150px] flex-col justify-between gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-body text-[15px] leading-[165%] font-medium text-ink-strong">{label}</span>
        {iconFramed ? (
          <Image src={iconSrc} alt="" width={34} height={34} className="size-[34px] shrink-0" />
        ) : (
          <span
            className="grid size-[34px] shrink-0 place-items-center rounded-full border border-neutral-50 bg-cream-dark"
            style={
              iconBorderColor
                ? { borderColor: `${iconBorderColor}40`, backgroundColor: `${iconBorderColor}14` }
                : undefined
            }
          >
            <Image src={iconSrc} alt="" width={18} height={18} className="size-[18px] object-contain" />
          </span>
        )}
      </div>
      <span className="font-numeric text-left text-[32px] leading-[125%] font-bold tracking-[-0.32px] text-ink-strong tabular-nums">
        {value}
      </span>
      <span className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">{caption}</span>
    </div>
  );
}

export { SummaryCard };
