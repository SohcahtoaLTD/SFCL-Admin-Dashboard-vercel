'use client';

import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ChartPeriod, TransactionVolumeByPeriod } from '../types/dashboard';
import { formatChartAxisTick } from '../utils';

type ChartProduct = 'investment' | 'loans' | 'lease';

const PRODUCTS: readonly { value: ChartProduct; label: string }[] = [
  { value: 'investment', label: 'Investments' },
  { value: 'loans', label: 'Loans' },
  { value: 'lease', label: 'Lease' },
];

const PERIODS: ChartPeriod[] = ['7 days', '30 days', '12 months'];

const PERIOD_LABEL: Record<ChartPeriod, string> = {
  '7 days': 'Last 7 days',
  '30 days': 'Last 30 days',
  '12 months': 'Last 12 months',
};

function TransactionVolumeChart({
  dataByPeriod,
}: {
  dataByPeriod: TransactionVolumeByPeriod | null;
}) {
  const [product, setProduct] = useState<ChartProduct>('investment');
  const [period, setPeriod] = useState<ChartPeriod>('7 days');
  const points = dataByPeriod ? dataByPeriod[period] : null;
  const data = points?.map((point) => ({ day: point.day, value: point[product] })) ?? null;
  const productLabel = PRODUCTS.find((item) => item.value === product)?.label ?? '';

  return (
    <section
      className="flex min-h-[360px] flex-col gap-6 rounded-[20px] border border-neutral-25 bg-cream px-4 pb-5 pt-6 sm:min-h-[420px] sm:gap-8 sm:px-5 sm:pt-8"
      aria-labelledby="transaction-volume-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2
            id="transaction-volume-title"
            className="font-display text-[22px] leading-[130%] font-extrabold tracking-[-0.1px] text-black"
          >
            Product volume
          </h2>
          <p className="mt-0.5 font-body text-[13px] leading-[150%] font-normal text-neutral-400">
            {PERIOD_LABEL[period]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Chart product"
            className="flex w-fit max-w-full shrink-0 items-center rounded-full border border-[#EBE9E8] bg-[#F6F3EE] p-1 font-body text-[13px] leading-[150%]"
          >
            {PRODUCTS.map((item) => {
              const active = product === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setProduct(item.value)}
                  aria-pressed={active}
                  className={
                    active
                      ? 'rounded-full bg-white px-3 py-2 font-[700] text-ink-strong shadow-sm sm:px-4'
                      : 'rounded-full px-3 py-2 font-[700] text-[#8C847C] transition-colors hover:text-ink-strong sm:px-4'
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <Select value={period} onValueChange={(value) => setPeriod(value as ChartPeriod)}>
            <SelectTrigger
              aria-label="Chart time period"
              size="sm"
              className="w-fit shrink-0 rounded-full border-neutral-50 bg-white px-4 font-body text-[13px] font-bold text-ink-strong"
            >
              <SelectValue>{PERIOD_LABEL[period]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((item) => (
                <SelectItem key={item} value={item}>
                  {PERIOD_LABEL[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {!data ? (
        <ErrorState
          heading="We couldn't load transaction volume"
          description="Please sign in or try again."
          className="min-h-[240px] flex-1 py-8"
        />
      ) : (
        <div
          className="min-h-0 flex-1"
          role="img"
          aria-label={`Bar chart showing ${productLabel.toLowerCase()} volume for ${PERIOD_LABEL[period].toLowerCase()}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 12, right: 0, bottom: 0, left: 0 }}
              barGap={8}
              className="outline-none focus:outline-none focus-visible:outline-none"
            >
              <CartesianGrid vertical={false} horizontal={false} />
              <XAxis
                dataKey="day"
                axisLine={{ stroke: '#E0DDD9' }}
                tickLine={false}
                tick={{
                  fill: '#B1ABA6',
                  fontSize: 11,
                  fontWeight: 500,
                  fontFamily: 'var(--font-body)',
                  textAnchor: 'end',
                }}
                tickMargin={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: '#B1ABA6',
                  fontSize: 12,
                  fontWeight: 500,
                  fontFamily: 'var(--font-body)',
                  textAnchor: 'end',
                }}
                tickFormatter={formatChartAxisTick}
                tickMargin={10}
                width={52}
              />
              {/* Tooltip intentionally disabled to keep the chart static on hover. */}
              <Bar
                dataKey="value"
                fill="#DD4F05"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function TransactionVolumeChartSkeleton() {
  return (
    <section
      aria-label="Loading transaction volume"
      className="flex min-h-[360px] flex-col gap-6 rounded-[20px] border border-neutral-25 bg-cream px-4 pb-5 pt-6 sm:min-h-[420px] sm:gap-8 sm:px-5 sm:pt-8"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-10 w-56 rounded-full" />
      </div>
      <Skeleton className="min-h-[240px] w-full flex-1 rounded-xl" />
    </section>
  );
}

export { TransactionVolumeChart, TransactionVolumeChartSkeleton };
