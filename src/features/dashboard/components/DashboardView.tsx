import { Suspense } from 'react';
import { getDashboardData } from '../server';
import { formatDashboardCompactNaira } from '../utils';
import { DashboardStatsSkeleton, StatCard } from './StatCard';
import { NeedsAttentionPanel, NeedsAttentionPanelSkeleton } from './NeedsAttentionPanel';
import { TransactionVolumeChart, TransactionVolumeChartSkeleton } from './TransactionVolumeChart';
import { RecentActivityPanel, RecentActivityPanelSkeleton } from './RecentActivityPanel';

function formatCount(value: number | null): string {
  return (value ?? 0).toLocaleString('en-NG');
}

async function DashboardStatsSection() {
  const { stats } = await getDashboardData();

  const cards = [
    {
      label: 'Total users',
      value: formatCount(stats.totalUsers),
      caption: `${(stats.activeCustomers ?? 0).toLocaleString('en-NG')} active customers`,
      iconSrc: '/users-dashboard.svg',
    },
    {
      label: 'Investment portfolios',
      value: formatDashboardCompactNaira(stats.investmentPortfolioTotal ?? 0),
      caption: `${(stats.activeSubscriptions ?? 0).toLocaleString('en-NG')} active subscriptions`,
      iconSrc: '/portfolio-dashboard.svg',
    },
    {
      label: 'Active loans',
      value: formatCount(stats.activeLoans),
      caption: `${formatDashboardCompactNaira(stats.disbursedLoansAmount ?? 0)} disbursed`,
      iconSrc: '/loans-dashboard.svg',
    },
    {
      label: 'Active lease',
      value: formatCount(stats.activeLease ?? null),
      caption: `${formatDashboardCompactNaira(stats.disbursedLeaseAmount ?? 0)} disbursed`,
      iconSrc: '/Lease-loans.svg',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((stat) => (
        <StatCard key={stat.label} {...stat} />
      ))}
    </div>
  );
}

async function TransactionVolumeSection() {
  const { volumeByPeriod } = await getDashboardData();
  return <TransactionVolumeChart dataByPeriod={volumeByPeriod} />;
}

async function NeedsAttentionSection() {
  const { needsAttention } = await getDashboardData();
  return <NeedsAttentionPanel counts={needsAttention} />;
}

function DashboardView() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStatsSection />
      </Suspense>
      <div className="grid grid-cols-1 gap-4.5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Suspense fallback={<TransactionVolumeChartSkeleton />}>
          <TransactionVolumeSection />
        </Suspense>
        <Suspense fallback={<NeedsAttentionPanelSkeleton />}>
          <NeedsAttentionSection />
        </Suspense>
      </div>
      <Suspense fallback={<RecentActivityPanelSkeleton />}>
        <RecentActivityPanel />
      </Suspense>
    </div>
  );
}

export { DashboardView };
