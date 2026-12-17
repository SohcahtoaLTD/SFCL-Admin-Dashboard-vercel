'use client';

import dynamic from 'next/dynamic';
import { TransactionVolumeChartSkeleton } from './TransactionVolumeChartSkeleton';

/**
 * Keeps the charting library out of the dashboard's first load. The chart sizes
 * itself in the browser, so there is nothing useful to render on the server.
 */
const LazyTransactionVolumeChart = dynamic(
  () => import('./TransactionVolumeChart').then((module) => module.TransactionVolumeChart),
  { ssr: false, loading: () => <TransactionVolumeChartSkeleton /> },
);

export { LazyTransactionVolumeChart };
