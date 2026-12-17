import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { RolesView } from '@/features/admin-users';
import { getCurrentUserProfile, isSuperAdmin } from '@/lib/server/auth-session';
import RolesLoading from './loading';

export const metadata: Metadata = {
  title: 'Roles and permissions',
  robots: { index: false, follow: false },
};

async function RolesContent() {
  await connection();
  const profile = await getCurrentUserProfile();
  // With an empty fallback profile, show the actions and let the backend decide.
  const canManageRoles = profile.userType ? isSuperAdmin(profile) : true;

  return <RolesView canManageRoles={canManageRoles} />;
}

export default function RolesPage() {
  return (
    <Suspense fallback={<RolesLoading />}>
      <RolesContent />
    </Suspense>
  );
}
