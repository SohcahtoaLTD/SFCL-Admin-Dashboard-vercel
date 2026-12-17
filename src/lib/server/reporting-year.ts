import 'server-only';

import { cookies } from 'next/headers';
import {
  REPORTING_YEAR_COOKIE,
  getYearDateRange,
  parseReportingYear,
  type ReportingYearDateRange,
} from '@/lib/reporting-year';

/** Reads the globally selected reporting year from the request cookie on the server. */
export async function getServerReportingYear(): Promise<number> {
  const store = await cookies();
  return parseReportingYear(store.get(REPORTING_YEAR_COOKIE)?.value);
}

/** Reads the globally selected reporting year and its inclusive `YYYY-MM-DD` date range on the server. */
export async function getServerReportingYearRange(): Promise<ReportingYearDateRange> {
  const year = await getServerReportingYear();
  return getYearDateRange(year);
}
