import { ViewTransition, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { AppShell } from '@/features/dashboard';
import { hasServerSession } from '@/lib/server-session';
import { canAccessAuditTrail, getCurrentUserProfile } from '@/lib/server/auth-session';
import { getServerReportingYear } from '@/lib/server/reporting-year';

export const instant = false;

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  await connection();
  if (!(await hasServerSession())) redirect('/login');

  const [profile, initialReportingYear] = await Promise.all([
    getCurrentUserProfile(),
    getServerReportingYear(),
  ]);
  const greeting = profile.firstName ? `Good morning, ${profile.firstName}` : 'Good morning';
  const showAuditTrail = profile.userType ? canAccessAuditTrail(profile) : true;

  return (
    // Fades the whole shell in after login and out on logout. The layout persists
    // across dashboard routes, so this only fires when entering/leaving (protected).
    <ViewTransition enter="shell-enter" exit="shell-exit" default="none">
      <AppShell
        greeting={greeting}
        firstName={profile.firstName}
        subtitle="Here's what's happening across SFCL today."
        userName={profile.fullName}
        userRole={profile.role || 'Admin'}
        notificationCount={0}
        initialReportingYear={initialReportingYear}
        showAuditTrail={showAuditTrail}
      >
        {children}
      </AppShell>
    </ViewTransition>
  );
}
