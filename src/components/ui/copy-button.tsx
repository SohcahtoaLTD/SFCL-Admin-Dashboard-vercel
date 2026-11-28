'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, TickCircle } from 'iconsax-reactjs';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  /** The text that lands on the clipboard. */
  value: string;
  /** What is being copied, for the toast and the screen-reader label ("Reference"). */
  label: string;
  className?: string;
}

/** Small copy-to-clipboard icon button that confirms with a tick and a toast. */
function CopyButton({ value, label, className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Unable to copy. Please copy it manually.');
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      className={cn(
        'inline-grid size-7 shrink-0 place-items-center rounded text-[#8C847C] transition-colors hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-primary-500',
        className,
      )}
    >
      {copied ? (
        <TickCircle size={14} color="var(--color-success-600)" aria-hidden="true" />
      ) : (
        <Copy size={14} aria-hidden="true" />
      )}
    </button>
  );
}

export { CopyButton };
