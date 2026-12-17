export const REPORTING_YEAR_COOKIE = 'sfcl_reporting_year';
export const MIN_REPORTING_YEAR = 2024;
/** How many years the year picker offers: the current year and the ones before it. */
export const REPORTING_YEAR_WINDOW = 5;

export interface ReportingYearDateRange {
  year: number;
  startDate: string;
  endDate: string;
}

/** Returns the default reporting year (current calendar year). */
export function getDefaultReportingYear(now: Date = new Date()): number {
  return Math.max(MIN_REPORTING_YEAR, now.getFullYear());
}

/** Earliest selectable year: `REPORTING_YEAR_WINDOW` years back, never before `MIN_REPORTING_YEAR`. */
export function getEarliestReportingYear(now: Date = new Date()): number {
  return Math.max(MIN_REPORTING_YEAR, getDefaultReportingYear(now) - (REPORTING_YEAR_WINDOW - 1));
}

/** Returns selectable years, newest first, from the current year back across the window. */
export function getReportingYearOptions(now: Date = new Date()): number[] {
  const maxYear = getDefaultReportingYear(now);
  const minYear = getEarliestReportingYear(now);
  const years: number[] = [];
  for (let year = maxYear; year >= minYear; year -= 1) {
    years.push(year);
  }
  return years;
}

/** Parses and validates a reporting year, falling back to the current year if invalid or out of range. */
export function parseReportingYear(
  value: string | number | null | undefined,
  now: Date = new Date(),
): number {
  const fallback = getDefaultReportingYear(now);
  if (value === null || value === undefined || value === '') return fallback;

  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value).trim(), 10);
  if (!Number.isInteger(parsed)) return fallback;
  if (parsed < getEarliestReportingYear(now) || parsed > fallback) return fallback;
  return parsed;
}

/** Converts a reporting year into inclusive ISO `YYYY-MM-DD` bounds (`Jan 01` – `Dec 31`). */
export function getYearDateRange(year: number): ReportingYearDateRange {
  const safeYear = parseReportingYear(year);
  return {
    year: safeYear,
    startDate: `${safeYear}-01-01`,
    endDate: `${safeYear}-12-31`,
  };
}

/** Formats the client-side cookie string used to persist the selected reporting year across pages. */
export function buildReportingYearCookie(year: number, isSecure = false): string {
  const safeYear = parseReportingYear(year);
  const secureFlag = isSecure ? '; Secure' : '';
  return `${REPORTING_YEAR_COOKIE}=${safeYear}; Path=/; Max-Age=31536000; SameSite=Lax${secureFlag}`;
}
