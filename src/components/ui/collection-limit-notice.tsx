import { collectionLimitMessage } from '@/lib/collect-pages';
import { cn } from '@/lib/utils';

interface CollectionLimitNoticeProps {
  /** Plural noun for the rows, e.g. "customers". */
  noun: string;
  className?: string;
}

/** Tells staff a table only searched its first rows, so a missing match is not proof of absence. */
function CollectionLimitNotice({ noun, className }: CollectionLimitNoticeProps) {
  return (
    <p role="status" className={cn('font-body text-sm text-neutral-500', className)}>
      {collectionLimitMessage(noun)}
    </p>
  );
}

export { CollectionLimitNotice };
