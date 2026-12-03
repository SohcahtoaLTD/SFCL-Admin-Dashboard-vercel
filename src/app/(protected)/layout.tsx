import { ViewTransition, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { AppShell } from '@/features/dashboard';
import { hasServerSession } from '@/lib/server-session';
import { getCurrentUserProfile } from '@/lib/server/auth-session';

export const instant = false;

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  await connection();
  if (!(await hasServerSession())) redirect('/login');

  const profile = await getCurrentUserProfile();
  const greeting = profile.firstName ? `Good morning, ${profile.firstName}` : 'Good morning';

  return (
    // Fades the whole shell in after login and out on logout. The layout persists
    // across dashboard routes, so this only fires when entering/leaving (protected).
    <ViewTransition enter="shell-enter" exit="shell-exit" default="none">
      <AppShell
        greeting={greeting}
        subtitle="Here's what's happening across SFCL today."
        userName={profile.fullName}
        userRole={profile.role || 'Admin'}
        notificationCount={0}
      >
        {children}
      </AppShell>
    </ViewTransition>
  );
}
