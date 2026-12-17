import type { ReactNode } from 'react';

/** Coffee-tinted round icon for a role or permission panel header. */
export function SheetIcon({ children }: { children: ReactNode }) {
  return (
    <span className="grid size-11 place-items-center rounded-full border border-coffee-200 bg-coffee-50 text-coffee-500">
      {children}
    </span>
  );
}
