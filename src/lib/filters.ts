export type SharedDateRangePreset = 'all' | 'today' | 'seven_days' | 'thirty_days' | 'custom';

export const DATE_RANGE_PRESET_OPTIONS: readonly (readonly [SharedDateRangePreset, string])[] = [
  ['all', 'All time'],
  ['today', 'Today'],
  ['seven_days', 'Last 7 days'],
  ['thirty_days', 'Last 30 days'],
  ['custom', 'Custom'],
];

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

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/** Parses ISO timestamps, `YYYY-MM-DD`, or `D Mon YYYY` display dates into a local Date. */
export function parseFilterDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '—') return null;

  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const [, year, month, day] = isoDateOnly;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const displayDate = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(trimmed);
  if (displayDate) {
    const [, day, monthLabel, year] = displayDate;
    const monthIdx = MONTH_INDEX[monthLabel.toLowerCase()];
    if (monthIdx !== undefined) {
      return new Date(Number(year), monthIdx, Number(day));
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Returns true when `dateValue` falls within the selected date range filter. */
export function matchesDateRangeFilter(
  dateValue: string | undefined | null,
  range: DateRangeDraft,
): boolean {
  if (range.dateRange === 'all') return true;
  const value = parseFilterDate(dateValue);
  if (!value) return false;

  const now = new Date();
  switch (range.dateRange) {
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      return value >= start && value <= end;
    }
    case 'seven_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      return value >= start && value <= end;
    }
    case 'thirty_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      return value >= start && value <= end;
    }
    case 'custom': {
      if (range.dateFrom) {
        const from = parseFilterDate(range.dateFrom);
        if (from) {
          from.setHours(0, 0, 0, 0);
          if (value < from) return false;
        }
      }
      if (range.dateTo) {
        const to = parseFilterDate(range.dateTo);
        if (to) {
          to.setHours(23, 59, 59, 999);
          if (value > to) return false;
        }
      }
      return true;
    }
    default:
      return true;
  }
}
