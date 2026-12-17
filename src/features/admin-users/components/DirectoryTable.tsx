'use client';

import type { ReactNode } from 'react';
import {
  EmptyState,
  EmptyStateIllustration,
  emptyStateActionVariants,
} from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface Column<T> {
  heading: string;
  /** Column width class. */
  width: string;
  cell: (row: T) => ReactNode;
}

interface DirectoryTableProps<T> {
  /** Plural, lower case: "roles". */
  noun: string;
  rows: readonly T[];
  status: {
    data: unknown;
    loading: boolean;
    error: string | null;
    forbidden: boolean;
    retry: () => void;
  };
  /** Name and the smaller line under it. The name is the button that opens the row. */
  getTitle: (row: T) => { title: string; subtitle: string | null };
  titleHeading: string;
  titleWidth: string;
  columns: ReadonlyArray<Column<T>>;
  /** Receives the row's button, so focus can return to it. */
  onOpen: (row: T, opener: HTMLButtonElement | null) => void;
  searching: boolean;
  onClearSearch: () => void;
}

const HEADING_CLASS =
  'px-4 py-2.5 font-body text-[13px] leading-[150%] font-semibold whitespace-nowrap text-neutral-300 uppercase first:pl-5 last:pr-5';

/** Table of named records that each open a detail panel, with its loading, error and empty states. */
export function DirectoryTable<T extends { id: string }>({
  noun,
  rows,
  status,
  getTitle,
  titleHeading,
  titleWidth,
  columns,
  onOpen,
  searching,
  onClearSearch,
}: DirectoryTableProps<T>) {
  if (status.loading) {
    return (
      <div className="flex flex-col gap-3 p-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (status.error) {
    return (
      <div className="px-5 py-10">
        <ErrorState
          heading={status.forbidden ? 'Access restricted' : `Could not load ${noun}`}
          description={status.error}
          onRetry={status.forbidden ? undefined : status.retry}
        />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="px-5 py-12">
        <EmptyState
          illustration={<EmptyStateIllustration />}
          heading={searching ? `No matching ${noun}` : `No ${noun} yet`}
          description={searching ? 'Try a different search.' : undefined}
          actions={
            searching ? (
              <button type="button" onClick={onClearSearch} className={emptyStateActionVariants()}>
                Clear search
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    // `relative` keeps visually hidden text inside this scroll area, so it can't widen the page.
    <div className="relative w-full overflow-x-auto">
      <table className="w-full min-w-[860px] table-fixed border-collapse">
        <thead>
          <tr className="border-b border-neutral-25 text-left">
            <th scope="col" className={cn(HEADING_CLASS, titleWidth)}>
              {titleHeading}
            </th>
            {columns.map((column) => (
              <th key={column.heading} scope="col" className={cn(HEADING_CLASS, column.width)}>
                {column.heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { title, subtitle } = getTitle(row);
            return (
              <tr
                key={row.id}
                // Also catches the name button's click, so mouse users can press anywhere on the row.
                onClick={(event) => onOpen(row, event.currentTarget.querySelector('button'))}
                className="cursor-pointer transition-colors hover:bg-cream-dark/60 has-focus-visible:bg-cream-dark/60 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-primary-500"
              >
                <td className="py-3 pr-4 pl-5">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    title={title}
                    className="block max-w-full cursor-pointer truncate text-left font-body text-sm leading-[150%] font-semibold text-ink-strong outline-none"
                  >
                    {title}
                  </button>
                  {subtitle && (
                    <p className="truncate font-body text-xs leading-[150%] font-normal text-neutral-300">
                      {subtitle}
                    </p>
                  )}
                </td>
                {columns.map((column) => (
                  <td
                    key={column.heading}
                    className="truncate px-4 py-3 font-body text-[13px] font-medium text-neutral-300 last:pr-5"
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
