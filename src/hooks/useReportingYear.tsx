'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  buildReportingYearCookie,
  getDefaultReportingYear,
  getReportingYearOptions,
  getYearDateRange,
  parseReportingYear,
} from '@/lib/reporting-year';

export interface ReportingYearContextValue {
  year: number;
  startDate: string;
  endDate: string;
  years: number[];
  isPending: boolean;
  /** True when rendered inside `ReportingYearProvider` (false in isolated unit tests). */
  hasProvider: boolean;
  setYear: (nextYear: number) => void;
}

const DEFAULT_YEAR = getDefaultReportingYear();
const DEFAULT_RANGE = getYearDateRange(DEFAULT_YEAR);
const DEFAULT_OPTIONS = getReportingYearOptions();

const ReportingYearContext = createContext<ReportingYearContextValue>({
  year: DEFAULT_RANGE.year,
  startDate: DEFAULT_RANGE.startDate,
  endDate: DEFAULT_RANGE.endDate,
  years: DEFAULT_OPTIONS,
  isPending: false,
  hasProvider: false,
  setYear: () => {},
});

interface ReportingYearProviderProps {
  initialYear: number;
  children: ReactNode;
}

export function ReportingYearProvider({ initialYear, children }: ReportingYearProviderProps) {
  const router = useRouter();
  const [year, setYearState] = useState<number>(() => parseReportingYear(initialYear));
  const [isPending, startTransition] = useTransition();
  const years = useMemo(() => getReportingYearOptions(), []);

  const setYear = useCallback(
    (nextYear: number) => {
      const normalized = parseReportingYear(nextYear);
      if (normalized === year) return;

      if (typeof document !== 'undefined') {
        const isSecure =
          typeof window !== 'undefined' && window.location.protocol === 'https:';
        document.cookie = buildReportingYearCookie(normalized, isSecure);
      }

      setYearState(normalized);
      startTransition(() => {
        router.refresh();
      });
    },
    [router, year],
  );

  const value = useMemo<ReportingYearContextValue>(() => {
    const range = getYearDateRange(year);
    return {
      year: range.year,
      startDate: range.startDate,
      endDate: range.endDate,
      years,
      isPending,
      hasProvider: true,
      setYear,
    };
  }, [isPending, setYear, year, years]);

  return (
    <ReportingYearContext.Provider value={value}>{children}</ReportingYearContext.Provider>
  );
}

export function useReportingYear(): ReportingYearContextValue {
  return useContext(ReportingYearContext);
}
