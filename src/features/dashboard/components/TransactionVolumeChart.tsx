'use client';

import { useId, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  ChartPeriod,
  ProductVolumeTab,
  TransactionVolumeByPeriod,
  TransactionVolumePoint,
} from '../types/dashboard';
import { formatChartAxisTick, formatDashboardCompactNaira } from '../utils';

const PRODUCT_TABS: ReadonlyArray<{ value: ProductVolumeTab; label: string }> = [
  { value: 'investment', label: 'Investments' },
  { value: 'loans', label: 'Loans' },
  { value: 'lease', label: 'Lease' },
];

const PERIOD_OPTIONS: ReadonlyArray<{ value: ChartPeriod; label: string }> = [
  { value: '7 days', label: 'Last 7 days' },
  { value: '30 days', label: 'Last 30 days' },
  { value: '12 months', label: 'Last 12 months' },
];

const PERIOD_SUBTITLE: Record<ChartPeriod, string> = {
  '7 days': 'Last 7 days',
  '30 days': 'Last 30 days',
  '12 months': 'Last 12 months',
};

const PRODUCT_LABELS: Record<ProductVolumeTab, string> = {
  investment: 'Investments',
  loans: 'Loans',
  lease: 'Lease',
};

const EMPTY_PERIOD_LABELS: Record<ChartPeriod, readonly string[]> = {
  '7 days': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  '30 days': ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
  '12 months': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function buildEmptyVolumeSeries(period: ChartPeriod): TransactionVolumePoint[] {
  return EMPTY_PERIOD_LABELS[period].map((day) => ({
    day,
    investment: 0,
    loans: 0,
    lease: 0,
  }));
}

interface VolumeTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ value?: number; payload?: { from?: string; to?: string } }>;
  label?: string;
}

function formatTooltipRange(from?: string, to?: string): string | null {
  if (!from) return null;
  if (!to || from === to) return from;
  return `${from} – ${to}`;
}

function VolumeTooltip({ active, payload, label }: VolumeTooltipProps) {
  if (!active || !payload?.length) return null;
  const rawValue = payload[0]?.value;
  if (typeof rawValue !== 'number') return null;
  const point = payload[0]?.payload;
  const range = formatTooltipRange(point?.from, point?.to);

  return (
    <div className="rounded-md border border-neutral-25 bg-base-white px-3 py-2 shadow-sm">
      <p className="font-body text-[11px] font-medium text-neutral-400">
        {range ? `${label} (${range})` : label}
      </p>
      <p className="font-numeric text-[13px] font-bold text-ink-strong tabular-nums">
        {formatDashboardCompactNaira(rawValue)}
      </p>
    </div>
  );
}

function TransactionVolumeChart({
  dataByPeriod,
}: {
  dataByPeriod: TransactionVolumeByPeriod | null;
}) {
  const [product, setProduct] = useState<ProductVolumeTab>('investment');
  const [period, setPeriod] = useState<ChartPeriod>('7 days');
  const gradientId = useId();
  const rawPeriodData = dataByPeriod?.[period];
  const data = rawPeriodData && rawPeriodData.length > 0 ? rawPeriodData : buildEmptyVolumeSeries(period);
  const lastPointIndex = data.length - 1;

  return (
    <section
      className="flex min-h-[360px] flex-col gap-6 rounded-[20px] border border-neutral-25 bg-cream px-5 pb-5 pt-6 sm:min-h-[420px] sm:gap-7 sm:px-6 sm:pt-7"
      aria-labelledby="transaction-volume-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2
            id="transaction-volume-title"
            className="font-display text-[20px] leading-[130%] font-extrabold tracking-[-0.1px] text-ink-strong sm:text-[22px]"
          >
            Product volume
          </h2>
          <p className="mt-0.5 font-body text-[13px] leading-[150%] font-normal text-neutral-400">
            {PERIOD_SUBTITLE[period]}
          </p>
        </div>

        <div
          role="group"
          aria-label="Product category"
          className="order-3 flex w-fit max-w-full shrink-0 items-center rounded-full border border-neutral-25 bg-cream-dark p-1 font-body text-[13px] leading-[150%] sm:order-2"
        >
          {PRODUCT_TABS.map((tab) => {
            const active = product === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setProduct(tab.value)}
                aria-pressed={active}
                className={
                  active
                    ? 'rounded-full bg-base-white px-4 py-1.5 font-bold text-ink-strong shadow-xs'
                    : 'rounded-full px-4 py-1.5 font-semibold text-neutral-400 transition-colors hover:text-ink-strong'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="order-2 shrink-0 sm:order-3">
          <Select value={period} onValueChange={(value) => setPeriod(value as ChartPeriod)}>
            <SelectTrigger
              size="sm"
              aria-label="Chart time period"
              className="h-9 w-auto min-w-[128px] rounded-full border-neutral-25 bg-base-white px-3.5 py-1.5 text-[13px] font-semibold text-ink-strong"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {PERIOD_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div
        className="min-h-0 flex-1"
        role="img"
        aria-label={`Area chart showing ${PRODUCT_LABELS[product].toLowerCase()} volume for ${PERIOD_SUBTITLE[period].toLowerCase()}`}
      >
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
              className="outline-none focus:outline-none focus-visible:outline-none"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#DD4F05" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#DD4F05" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#EBE9E8" />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: '#9E9791',
                  fontSize: 11,
                  fontWeight: 500,
                  fontFamily: 'var(--font-body)',
                }}
                tickMargin={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: '#9E9791',
                  fontSize: 11,
                  fontWeight: 500,
                  fontFamily: 'var(--font-body)',
                }}
                tickFormatter={(value: number) => `₦${formatChartAxisTick(value)}`}
                tickMargin={10}
                width={56}
              />
              <Tooltip content={<VolumeTooltip />} cursor={{ stroke: '#E0DDD9', strokeWidth: 1 }} />
              <Area
                type="monotone"
                dataKey={product}
                stroke="#DD4F05"
                strokeWidth={2.25}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                dot={(props) => {
                  const { cx, cy, index } = props;
                  if (index !== lastPointIndex || typeof cx !== 'number' || typeof cy !== 'number') {
                    return <g key={`dot-${index}`} />;
                  }
                  return (
                    <circle
                      key={`dot-${index}`}
                      cx={cx}
                      cy={cy}
                      r={4.5}
                      fill="#FFFFFF"
                      stroke="#DD4F05"
                      strokeWidth={2}
                    />
                  );
                }}
                activeDot={{
                  r: 5,
                  fill: '#FFFFFF',
                  stroke: '#DD4F05',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function TransactionVolumeChartSkeleton() {
  return (
    <section
      aria-label="Loading transaction volume"
      className="flex min-h-[360px] flex-col gap-6 rounded-[20px] border border-neutral-25 bg-cream px-5 pb-5 pt-6 sm:min-h-[420px] sm:gap-7 sm:px-6 sm:pt-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-10 w-64 rounded-full" />
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      <Skeleton className="min-h-[240px] w-full flex-1 rounded-xl" />
    </section>
  );
}

export { TransactionVolumeChart, TransactionVolumeChartSkeleton };
