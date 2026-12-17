'use client';

import { useState } from 'react';
import { Trash, UserRemove, UserTick } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { showSuccessToast } from '@/lib/notify';
import {
  AdminUsersApiError,
  deleteAdminUserClient,
  setAdminActiveClient,
} from '../actions/admin-users.client';
import type { AdminUser } from '../types/admin-user';
import { ConfirmActionDialog } from './ConfirmActionDialog';

type AccountAction = 'activate' | 'deactivate' | 'delete';

const ACTION_COPY = {
  activate: {
    title: 'Activate admin?',
    description: (name: string) => `${name} will be able to sign in to this dashboard again.`,
    confirm: 'Activate admin',
    pending: 'Activating…',
    success: 'Admin user activated.',
    fallback: 'Unable to activate this admin. Please try again.',
    variant: 'primary',
    icon: UserTick,
    iconClass: 'bg-primary-50 text-primary-500',
  },
  deactivate: {
    title: 'Deactivate admin?',
    description: (name: string) =>
      `${name} will no longer be able to sign in to this dashboard. You can activate them again later.`,
    confirm: 'Deactivate admin',
    pending: 'Deactivating…',
    success: 'Admin user deactivated.',
    fallback: 'Unable to deactivate this admin. Please try again.',
    variant: 'destructive',
    icon: UserRemove,
    iconClass: 'bg-error-50 text-error-600',
  },
  delete: {
    title: 'Delete admin?',
    description: (name: string) =>
      `This removes ${name}'s access to this dashboard. This can't be undone.`,
    confirm: 'Delete admin',
    pending: 'Deleting…',
    success: 'Admin user deleted.',
    fallback: 'Unable to delete this admin. Please try again.',
    variant: 'destructive',
    icon: Trash,
    iconClass: 'bg-error-50 text-error-600',
  },
} as const;

interface AdminAccountActionsProps {
  admin: AdminUser;
  /** Explains why the actions are unavailable. Leave empty when they can be used. */
  disabledReason?: string;
  onUpdated?: (updated: AdminUser) => void;
  onDeleted?: (staffId: string) => void;
  /** The request failed in a way that leaves the result in doubt. */
  onOutcomeUnknown?: () => void;
}

/** Deactivate / Activate and Delete buttons, each behind a confirmation. */
export function AdminAccountActions({
  admin,
  disabledReason,
  onUpdated,
  onDeleted,
  onOutcomeUnknown,
}: AdminAccountActionsProps) {
  // The last action is kept while the dialog fades out, so its text doesn't change mid-animation.
  const [action, setAction] = useState<AccountAction>('deactivate');
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = ACTION_COPY[action];
  const statusAction: AccountAction =
    admin.displayStatus === 'inactive' ? 'activate' : 'deactivate';
  const disabled = Boolean(disabledReason);

  function ask(next: AccountAction) {
    setAction(next);
    setError(null);
    setOpen(true);
  }

  async function confirm() {
    setSubmitting(true);
    setError(null);
    try {
      if (action === 'delete') {
        await deleteAdminUserClient(admin.staffId);
        onDeleted?.(admin.staffId);
      } else {
        onUpdated?.(await setAdminActiveClient(admin.staffId, action === 'activate'));
      }
      setOpen(false);
      showSuccessToast(copy.success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.fallback);
      // Refusals (4xx) changed nothing. Lost replies, server faults and unconfirmed changes might have.
      const status = cause instanceof AdminUsersApiError ? cause.status : 0;
      if (status === 0 || status === 409 || status >= 500) onOutcomeUnknown?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="white"
        size="lg"
        disabled={disabled}
        title={disabledReason}
        onClick={() => ask(statusAction)}
        className="h-13 min-w-0 flex-1 px-3 font-bold"
      >
        {ACTION_COPY[statusAction].confirm}
      </Button>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        disabled={disabled}
        title={disabledReason}
        onClick={() => ask('delete')}
        className="h-13 min-w-0 flex-1 px-3 font-bold"
      >
        Delete admin
      </Button>

      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        icon={copy.icon}
        iconClass={copy.iconClass}
        title={copy.title}
        description={copy.description(admin.fullName)}
        error={error}
        submitting={submitting}
        variant={copy.variant}
        confirmLabel={copy.confirm}
        pendingLabel={copy.pending}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
