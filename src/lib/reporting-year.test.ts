import { describe, expect, it } from 'vitest';
import { matchesDateRangeFilter } from './filters';
import {
  REPORTING_YEAR_COOKIE,
  buildReportingYearCookie,
  getReportingYearOptions,
  getYearDateRange,
  parseReportingYear,
} from './reporting-year';

describe('reporting-year', () => {
  const fixedNow = new Date('2026-12-10T12:00:00.000Z');

  it('builds descending year options down to MIN_REPORTING_YEAR', () => {
    expect(getReportingYearOptions(fixedNow)).toEqual([2026, 2025, 2024]);
  });

  it('offers at most five years once the app is older than that', () => {
    const later = new Date('2031-06-01T12:00:00.000Z');
    expect(getReportingYearOptions(later)).toEqual([2031, 2030, 2029, 2028, 2027]);
    expect(parseReportingYear('2026', later)).toBe(2031);
  });

  it('includes the whole of December 31 and nothing from the next year', () => {
    const { startDate, endDate } = getYearDateRange(2025);
    const range = { dateRange: 'custom' as const, dateFrom: startDate, dateTo: endDate };
    expect(matchesDateRangeFilter('2025-01-01T00:00:00', range)).toBe(true);
    expect(matchesDateRangeFilter('2025-12-31T23:59:00', range)).toBe(true);
    expect(matchesDateRangeFilter('2026-01-01T00:00:00', range)).toBe(false);
    expect(matchesDateRangeFilter('2024-12-31T23:59:00', range)).toBe(false);
  });

  it('parses valid years and falls back for invalid or out-of-range values', () => {
    expect(parseReportingYear('2025', fixedNow)).toBe(2025);
    expect(parseReportingYear(2024, fixedNow)).toBe(2024);
    expect(parseReportingYear('2020', fixedNow)).toBe(2026);
    expect(parseReportingYear('2099', fixedNow)).toBe(2026);
    expect(parseReportingYear('invalid', fixedNow)).toBe(2026);
    expect(parseReportingYear(undefined, fixedNow)).toBe(2026);
  });

  it('converts a selected year to January 01 through December 31 ISO bounds', () => {
    expect(getYearDateRange(2025)).toEqual({
      year: 2025,
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    });
  });

  it('formats cookie string with SameSite=Lax and optional Secure flag', () => {
    expect(buildReportingYearCookie(2025, false)).toBe(
      `${REPORTING_YEAR_COOKIE}=2025; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
    expect(buildReportingYearCookie(2025, true)).toContain('; Secure');
  });
});
