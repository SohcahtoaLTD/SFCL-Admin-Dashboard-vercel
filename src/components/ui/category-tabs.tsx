'use client';

import { cn } from '@/lib/utils';

interface CategoryTab {
  value: string;
  label: string;
  /** Leave out while the count is not known. */
  count?: number;
}

interface CategoryTabsProps {
  tabs: readonly CategoryTab[];
  value: string;
  onChange: (value: string) => void;
  /** Accessible name for the group ("Investment product"). */
  label: string;
}

/**
 * Underlined tab row with a count pill per tab, same style as the Transactions page's
 * direction tabs. Scrolls sideways on narrow screens instead of wrapping.
 */
function CategoryTabs({ tabs, value, onChange, label }: CategoryTabsProps) {
  return (
    <div className="overflow-x-auto border-b border-neutral-25 px-5">
      <div role="group" aria-label={label} className="flex w-max gap-6 sm:gap-8">
        {tabs.map((tab) => {
          const isActive = tab.value === value;

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onChange(tab.value)}
              aria-pressed={isActive}
              className={cn(
                'inline-flex h-11 shrink-0 items-center justify-center gap-2 border-b-2 px-1 pb-px font-body text-xs leading-normal font-semibold whitespace-nowrap text-neutral-500 transition-colors',
                isActive ? 'border-primary-500 text-ink-strong' : 'border-transparent hover:border-primary-500 hover:text-ink-strong',
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="inline-flex items-center justify-center rounded-full bg-neutral-50 px-1.5 py-0.5 font-body text-[8.8px] leading-normal font-bold text-neutral-800">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { CategoryTabs };
export type { CategoryTab };
