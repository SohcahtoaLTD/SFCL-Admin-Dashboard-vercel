import type { ReactNode } from 'react';

/** Boxed explanation near the top of a detail panel. */
export function SheetNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-neutral-25 bg-cream px-4 py-3 font-body text-[13px] leading-[150%] text-neutral-400">
      {children}
    </div>
  );
}
