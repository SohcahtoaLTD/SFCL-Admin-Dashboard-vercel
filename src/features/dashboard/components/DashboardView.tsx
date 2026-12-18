import { Suspense } from 'react';
import { getOpenAccountClosures } from '@/features/account-closures/server';
import { getPendingAuditHolds } from '@/features/audit-trail/server';
import { getFrozenCustomerCount, getPendingKycCorrections } from '@/features/users/server';
import {
  canAccessAuditTrail,
  canApproveAccountClosure,
  canApproveAuditHold,
  canApproveKycCorrection,
  canReviewAccountClosure,
  getCurrentUserProfile,
} from '@/lib/server/auth-session';
import { getDashboardData } from '../server';
import { formatDashboardCompactNaira } from '../utils';
import { DashboardStatsSkeleton, StatCard } from './StatCard';
import { NeedsAttentionPanel, NeedsAttentionPanelSkeleton } from './NeedsAttentionPanel';
import { LazyTransactionVolumeChart } from './LazyTransactionVolumeChart';
import { TransactionVolumeChartSkeleton } from './TransactionVolumeChartSkeleton';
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
  return <LazyTransactionVolumeChart dataByPeriod={volumeByPeriod} />;
}

async function NeedsAttentionSection() {
  // Needs no permission check, so it must not wait for the profile.
  const pendingCorrectionsRequest = getPendingKycCorrections().catch(() => []);
  const adminProfile = await getCurrentUserProfile();
  const hasResolvedProfile = adminProfile.userType.length > 0;
  const showLegalHolds = hasResolvedProfile ? canAccessAuditTrail(adminProfile) : true;
  const canReviewClosure = canReviewAccountClosure(adminProfile);
  const canApproveClosure = canApproveAccountClosure(adminProfile);

  const [{ needsAttention }, pendingCorrections, pendingLegalHolds, openClosures] =
    await Promise.all([
      getDashboardData(),
      pendingCorrectionsRequest,
      showLegalHolds ? getPendingAuditHolds() : Promise.resolve([]),
      canReviewClosure || canApproveClosure
        ? getOpenAccountClosures()
        : Promise.resolve({ records: [], customers: {}, unavailable: false }),
    ]);
  // Some dashboard responses leave out the frozen count, so count the customers instead.
  const frozenAccounts =
    typeof needsAttention.frozenAccounts === 'number'
      ? needsAttention.frozenAccounts
      : await getFrozenCustomerCount();

  return (
    <NeedsAttentionPanel
      counts={{
        ...needsAttention,
        kycCorrectionsPending: pendingCorrections.length,
        legalHoldsPending: pendingLegalHolds.length,
        accountClosuresOpen: openClosures.unavailable ? null : openClosures.records.length,
        // A missing count shows 0.
        loanWithdrawalRequests: needsAttention.loanWithdrawalRequests ?? 0,
        frozenAccounts: frozenAccounts ?? 0,
        openSupportRequests: needsAttention.openSupportRequests ?? 0,
        failedTransactions: needsAttention.failedTransactions ?? 0,
      }}
      initialKycCorrections={pendingCorrections}
      initialLegalHolds={pendingLegalHolds}
      currentStaffId={adminProfile.staffId}
      currentStaffEmail={adminProfile.email}
      canApproveKycCorrection={canApproveKycCorrection(adminProfile)}
      canApproveAuditHold={canApproveAuditHold(adminProfile)}
      showLegalHolds={showLegalHolds}
      initialAccountClosures={openClosures.records}
      accountClosureCustomers={openClosures.customers}
      canReviewAccountClosure={canReviewClosure}
      canApproveAccountClosure={canApproveClosure}
    />
  );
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
