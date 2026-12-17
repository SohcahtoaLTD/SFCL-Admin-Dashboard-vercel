'use client';

import { ArrowLeft, ArrowRight } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  summary?: string;
  /** `compact` keeps 36px buttons at every width. */
  size?: 'default' | 'compact';
  className?: string;
}

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

type PageItem = number | 'ellipsis';

/** Always shows the first/last page, plus up to 3 consecutive pages around the edge closest to `page`. */
function getPageItems(page: number, pageCount: number): PageItem[] {
  const maxVisible = 5;
  if (pageCount <= maxVisible) return range(1, pageCount);

  const showLeftEllipsis = page > 3;
  const showRightEllipsis = page < pageCount - 2;

  if (!showLeftEllipsis && showRightEllipsis) {
    return [...range(1, 3), 'ellipsis', pageCount];
  }
  if (showLeftEllipsis && !showRightEllipsis) {
    return [1, 'ellipsis', ...range(pageCount - 2, pageCount)];
  }
  return [1, 'ellipsis', page, 'ellipsis', pageCount];
}

function Pagination({ page, pageCount, onPageChange, summary, size = 'default', className }: PaginationProps) {
  const items = getPageItems(page, pageCount);
  const buttonBase = cn(
    'grid size-9 shrink-0 place-items-center rounded-[8px] border border-neutral-50 bg-base-white font-body text-sm font-bold text-ink-strong transition-colors hover:bg-cream-dark focus-visible:outline-3 focus-visible:outline-primary-200 disabled:cursor-not-allowed disabled:opacity-50',
    size === 'default' && 'sm:size-11 sm:text-base',
  );

  return (
    <div className={cn('flex items-center justify-between gap-2', className)}>
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto sm:gap-2.5">
        <button
          type="button"
          aria-label="Previous page"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className={buttonBase}
        >
          <ArrowLeft size={16} variant="Linear" aria-hidden="true" />
        </button>
        {items.map((item, index) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="shrink-0 px-1 font-body text-base font-medium text-neutral-400"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Go to page ${item}`}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => onPageChange(item)}
              className={cn(
                buttonBase,
                item === page
                  ? 'border-primary-500 bg-primary-500 text-base-white hover:bg-primary-600'
                  : '',
              )}
            >
              {item}
            </button>
          ),
        )}
      </div>
      {summary ? (
        <span className="hidden font-body text-[13px] leading-[150%] text-neutral-400 sm:inline">
          {summary}
        </span>
      ) : null}
      <button
        type="button"
        aria-label="Next page"
        onClick={() => onPageChange(Math.min(pageCount, page + 1))}
        disabled={page === pageCount}
        className={buttonBase}
      >
        <ArrowRight size={16} variant="Linear" aria-hidden="true" />
      </button>
    </div>
  );
}

export { Pagination };
