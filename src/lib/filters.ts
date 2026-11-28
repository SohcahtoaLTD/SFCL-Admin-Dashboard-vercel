interface DateRangeDraft {
  dateRange: string;
  dateFrom: string;
  dateTo: string;
}

/** Checks a custom date range (ISO `YYYY-MM-DD` strings); other ranges need no dates. */
export function validateCustomDateRange(draft: DateRangeDraft): string | null {
  if (draft.dateRange !== 'custom') return null;
  if (!draft.dateFrom || !draft.dateTo) return 'Choose both a From and To date.';
  if (draft.dateFrom > draft.dateTo) return 'From date cannot be after To date.';
  return null;
}

/** Formats a local calendar date as `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
