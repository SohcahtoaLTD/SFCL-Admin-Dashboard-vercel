'use client';

import { useMemo, useState } from 'react';
import { Key, Trash } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import {
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { ErrorState } from '@/components/ui/error-state';
import { showSuccessToast } from '@/lib/notify';
import { AdminUsersApiError, isOutcomeUnknown } from '../actions/admin-users.client';
import { deleteRoleClient, fetchRoleClient } from '../actions/roles.client';
import { useAdminResource } from '../hooks/useAdminResource';
import { getPermissionLabel, sortPermissions } from '../permission-copy';
import { getRoleSubtitle } from '../role-copy';
import type { Permission, Role, RoleRow } from '../types/role';
import { AvatarStack } from './AvatarStack';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { RoleFormModal } from './RoleFormModal';
import { SheetIcon } from './SheetIcon';
import { SheetNote } from './SheetNote';

function PermissionList({ permissions }: { permissions: readonly Permission[] }) {
  if (permissions.length === 0) return 'None';
  return (
    <ul className="flex flex-col gap-2">
      {sortPermissions(permissions).map((permission) => (
        <li key={permission.id}>{getPermissionLabel(permission)}</li>
      ))}
    </ul>
  );
}

function HeldBy({ role }: { role: RoleRow }) {
  if (!role.holders) return '—';
  if (role.holders.length === 0) return 'None';
  return (
    <span className="flex items-start justify-end gap-1.5">
      <span className="-my-1">
        <AvatarStack admins={role.holders} />
      </span>
      <span>{role.holders.map((admin) => admin.fullName).join(', ')}</span>
    </span>
  );
}

interface RoleDetailSheetProps {
  role: RoleRow | null;
  onClose: () => void;
  /** Shows the edit and delete actions. */
  canManage: boolean;
  /** Whether anyone holds the role is not known yet. */
  holdersLoading: boolean;
  permissions: React.ComponentProps<typeof RoleFormModal>['permissions'];
  /** The role changed, or may have, so the list needs reloading. */
  onChanged: () => void;
  /** The role is gone, so the panel should close. */
  onDeleted: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function RoleDetailSheet({
  role,
  onClose,
  canManage,
  holdersLoading,
  permissions,
  onChanged,
  onDeleted,
  onCloseAutoFocus,
}: RoleDetailSheetProps) {
  const row = useRetainedValue(role);
  const roleId = role && !role.isSuperAdmin ? role.id : null;
  const loadRole = useMemo(
    () => (roleId ? (signal: AbortSignal) => fetchRoleClient(roleId, signal) : null),
    [roleId],
  );
  // Editing replaces the role's whole permission list, so start from the latest saved copy.
  const latest = useAdminResource(loadRole);

  /** The copy the form opened with. Kept while the form closes. */
  const [editedRole, setEditedRole] = useState<Role | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete() {
    if (!row) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteRoleClient(row.id);
      setDeleteOpen(false);
      onDeleted();
      showSuccessToast('Role deleted.');
    } catch (error) {
      // Deleted elsewhere, or by an earlier attempt whose reply was lost.
      if (error instanceof AdminUsersApiError && error.status === 404) {
        setDeleteOpen(false);
        onDeleted();
        showSuccessToast('This role has already been deleted.');
        return;
      }
      setDeleteError(
        error instanceof Error ? error.message : 'Unable to delete this role. Please try again.',
      );
      if (isOutcomeUnknown(error)) onChanged();
    } finally {
      setDeleting(false);
    }
  }

  const name = latest.data?.name ?? row?.name ?? '';
  const holderCount = row?.holders?.length ?? 0;

  return (
    <DetailSheet
      open={Boolean(role)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {row && (
        <>
          <DetailSheetHeader
            icon={
              <SheetIcon>
                <Key size={22} variant="Linear" />
              </SheetIcon>
            }
            title={name}
            subtitle={(latest.data ? getRoleSubtitle(latest.data) : row.description) ?? undefined}
            closeLabel="Close role details"
            className="min-h-22.5 px-4.5"
            closeClassName="size-9.5 bg-cream-dark text-neutral-300 hover:bg-neutral-25"
          />

          <DetailSheetBody className="gap-6.5 px-4.5">
            <div className="flex flex-col gap-1">
              <p className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">
                Admins with this role
              </p>
              <p className="type-heading-md font-numeric text-ink-strong tabular-nums">
                {row.holders?.length ?? '—'}
              </p>
            </div>

            {row.isSuperAdmin ? (
              <SheetNote>
                Super Admin access comes from the admin type, so it can&apos;t be edited or deleted
                here.
              </SheetNote>
            ) : (
              canManage &&
              holderCount > 0 && (
                <SheetNote>
                  This role can&apos;t be deleted while an admin has it. Move{' '}
                  {holderCount === 1 ? 'this admin' : `these ${holderCount} admins`} to another role
                  in Admin users first.
                </SheetNote>
              )
            )}

            {latest.error ? (
              <ErrorState
                size="sm"
                heading="Could not load this role"
                description={latest.error}
                onRetry={latest.forbidden ? undefined : latest.retry}
                className="min-h-[160px] rounded-subcard border border-neutral-25 bg-cream px-5 py-6"
              />
            ) : (
              <DetailCard className="rounded-xl py-2.5">
                <DetailRow
                  size="compact"
                  label="Permissions"
                  value={
                    row.isSuperAdmin ? (
                      'Every permission, by admin type'
                    ) : (
                      <PermissionList permissions={latest.data?.permissions ?? row.permissions} />
                    )
                  }
                />
                <DetailRow size="compact" label="Held by" value={<HeldBy role={row} />} />
              </DetailCard>
            )}
          </DetailSheetBody>

          {canManage && (
            <footer className="flex shrink-0 items-center gap-4 border-t border-neutral-25 bg-cream px-4.5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-6.5">
              <Button
                type="button"
                variant="white"
                size="lg"
                disabled={!latest.data || latest.refreshing || Boolean(latest.error)}
                onClick={() => {
                  setEditedRole(latest.data);
                  setEditOpen(true);
                }}
                className="h-13 min-w-0 flex-1 px-3 font-bold"
              >
                Edit role
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="lg"
                // If the admin list failed to load, the API still refuses a role that is in use.
                disabled={row.isSuperAdmin || holdersLoading || holderCount > 0}
                onClick={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
                className="h-13 min-w-0 flex-1 px-3 font-bold"
              >
                Delete role
              </Button>
            </footer>
          )}

          {editedRole && (
            <RoleFormModal
              open={editOpen}
              onOpenChange={setEditOpen}
              role={editedRole}
              permissions={permissions}
              onChanged={() => {
                latest.refresh();
                onChanged();
              }}
            />
          )}
          <ConfirmActionDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            icon={Trash}
            iconClass="bg-error-50 text-error-600"
            title="Delete role?"
            description={`This permanently deletes ${name} and its list of permissions. This can't be undone.`}
            error={deleteError}
            submitting={deleting}
            variant="destructive"
            confirmLabel="Delete role"
            pendingLabel="Deleting…"
            onConfirm={() => void confirmDelete()}
          />
        </>
      )}
    </DetailSheet>
  );
}
