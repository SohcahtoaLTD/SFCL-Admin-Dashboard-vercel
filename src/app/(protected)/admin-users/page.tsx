import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AdminUsersView } from '@/features/admin-users';
import { getCurrentUserProfile, isSuperAdmin } from '@/lib/server/auth-session';
import AdminUsersLoading from './loading';

export const metadata: Metadata = {
  title: 'Admin users',
  robots: { index: false, follow: false },
};

async function AdminUsersContent() {
  await connection();
  const profile = await getCurrentUserProfile();
  // With an empty fallback profile, show the actions and let the backend decide.
  const canManageAdmins = profile.userType ? isSuperAdmin(profile) : true;

  return <AdminUsersView canManageAdmins={canManageAdmins} currentStaffId={profile.staffId} />;
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminUsersLoading />}>
      <AdminUsersContent />
    </Suspense>
  );
}
