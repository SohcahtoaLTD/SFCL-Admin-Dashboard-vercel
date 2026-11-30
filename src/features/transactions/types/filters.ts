import type { TransactionChannel, TransactionStatus, TransactionType } from './transaction';

export type DateRangePreset = 'all' | 'today' | 'seven_days' | 'thirty_days' | 'custom';

/**
 * Advanced filters applied via the filter panel, on top of the direction tab
 * and free-text search that already live directly on the table hook.
 *
 * Numeric/date bounds are kept as strings so they can back controlled text
 * inputs directly (an empty string means "no bound"); they're parsed when
 * the filters are applied to the dataset.
 */
export interface TransactionFilters {
  status: 'all' | TransactionStatus;
  type: 'all' | TransactionType;
  channel: 'all' | TransactionChannel;
  amountMin: string;
  amountMax: string;
  riskMin: string;
  riskMax: string;
  dateRange: DateRangePreset;
  /** yyyy-mm-dd, only used when dateRange === 'custom'. */
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilters = {
  status: 'all',
  type: 'all',
  channel: 'all',
  amountMin: '',
  amountMax: '',
  riskMin: '',
  riskMax: '',
  dateRange: 'all',
  dateFrom: '',
  dateTo: '',
};

export function isFiltersActive(filters: TransactionFilters): boolean {
  return (
    filters.status !== 'all' ||
    filters.type !== 'all' ||
    filters.channel !== 'all' ||
    filters.amountMin !== '' ||
    filters.amountMax !== '' ||
    filters.riskMin !== '' ||
    filters.riskMax !== '' ||
    filters.dateRange !== 'all'
  );
}

export function activeFilterCount(filters: TransactionFilters): number {
  let count = 0;
  if (filters.status !== 'all') count += 1;
  if (filters.type !== 'all') count += 1;
  if (filters.channel !== 'all') count += 1;
  if (filters.amountMin !== '' || filters.amountMax !== '') count += 1;
  if (filters.riskMin !== '' || filters.riskMax !== '') count += 1;
  if (filters.dateRange !== 'all') count += 1;
  return count;
}

/** Human-readable description of each active filter, used in CSV/PDF export headers. */
export function describeFilters(filters: TransactionFilters): string[] {
  const parts: string[] = [];
  if (filters.status !== 'all') parts.push(`Status: ${filters.status}`);
  if (filters.type !== 'all') parts.push(`Type: ${filters.type}`);
  if (filters.channel !== 'all') parts.push(`Channel: ${filters.channel}`);
  if (filters.amountMin !== '' || filters.amountMax !== '') {
    parts.push(`Amount: ${filters.amountMin || '0'} - ${filters.amountMax || 'no max'}`);
  }
  if (filters.riskMin !== '' || filters.riskMax !== '') {
    parts.push(`Risk score: ${filters.riskMin || '0'} - ${filters.riskMax || '100'}`);
  }
  if (filters.dateRange !== 'all') {
    if (filters.dateRange === 'custom') {
      parts.push(`Date range: ${filters.dateFrom || '...'} to ${filters.dateTo || '...'}`);
    } else {
      const label =
        filters.dateRange === 'today' ? 'Today' : filters.dateRange === 'seven_days' ? 'Last 7 days' : 'Last 30 days';
      parts.push(`Date range: ${label}`);
    }
  }
  return parts;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function matchesDateRange(iso: string, filters: TransactionFilters): boolean {
  if (filters.dateRange === 'all') return true;
  const date = new Date(iso);
  const now = new Date();

  if (filters.dateRange === 'today') {
    return startOfDay(date).getTime() === startOfDay(now).getTime();
  }
  if (filters.dateRange === 'seven_days') {
    const cutoff = startOfDay(now);
    cutoff.setDate(cutoff.getDate() - 6);
    return date.getTime() >= cutoff.getTime();
  }
  if (filters.dateRange === 'thirty_days') {
    const cutoff = startOfDay(now);
    cutoff.setDate(cutoff.getDate() - 29);
    return date.getTime() >= cutoff.getTime();
  }
  // custom
  if (filters.dateFrom && date < new Date(`${filters.dateFrom}T00:00:00`)) return false;
  if (filters.dateTo && date > new Date(`${filters.dateTo}T23:59:59`)) return false;
  return true;
}
