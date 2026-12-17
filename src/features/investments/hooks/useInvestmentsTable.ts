'use client';

import { useMemo, useState } from 'react';
import { useReportingYear } from '@/hooks/useReportingYear';
import { DEFAULT_INVESTMENTS_PER_PAGE } from '../mappers';
import {
  DEFAULT_INVESTMENT_FILTERS,
  type Investment,
  type InvestmentFilters,
} from '../types/investment';
import {
  filterInvestments,
  paginateInvestments,
  type InvestmentStatusBucket,
} from '../utils';

export interface UseInvestmentsTableOptions {
  investments: Investment[];
}

/**
 * Filters, paginates, and selects from the full investments list entirely
 * client-side — the backend has no param to filter by product, and only
 * RUNNING/ENDED (not Active/Matured/Liquidated) to filter by status.
 */
export function useInvestmentsTable({ investments }: UseInvestmentsTableOptions) {
  const { startDate: yearStartDate, endDate: yearEndDate, hasProvider: hasYearProvider } =
    useReportingYear();
  const [statusBucket, setStatusBucketState] = useState<InvestmentStatusBucket>('all');
  const [product, setProductState] = useState<string>('all');
  const [search, setSearchState] = useState('');
  const [filters, setFiltersState] = useState<InvestmentFilters>(DEFAULT_INVESTMENT_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Investment | null>(null);

  function setStatusBucket(next: InvestmentStatusBucket) {
    setStatusBucketState(next);
    setPage(1);
  }

  function setProduct(next: string) {
    setProductState(next);
    setPage(1);
  }

  function setSearch(value: string) {
    setSearchState(value);
    setPage(1);
  }

  function setFilters(next: InvestmentFilters) {
    setFiltersState(next);
    setPage(1);
  }

  const effectiveFilters = useMemo<InvestmentFilters>(
    () =>
      hasYearProvider && filters.dateRange === 'all'
        ? { ...filters, dateRange: 'custom', dateFrom: yearStartDate, dateTo: yearEndDate }
        : filters,
    [filters, hasYearProvider, yearEndDate, yearStartDate],
  );

  const filtered = useMemo(
    () =>
      filterInvestments(investments, {
        statusBucket,
        product,
        search,
        filters: effectiveFilters,
      }),
    [investments, statusBucket, product, search, effectiveFilters],
  );

  const { page: currentPage, pageCount, visibleRows, startItem, endItem } = useMemo(
    () => paginateInvestments(filtered, page, DEFAULT_INVESTMENTS_PER_PAGE),
    [filtered, page],
  );

  return {
    statusBucket,
    setStatusBucket,
    product,
    setProduct,
    search,
    setSearch,
    filters,
    setFilters,
    page: currentPage,
    setPage,
    pageCount,
    totalCount: filtered.length,
    filteredRows: filtered,
    visibleRows,
    startItem,
    endItem,
    selected,
    setSelected,
  };
}
