'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Button } from '@/components/ui/button';
import { ControlledSelect } from '@/components/ui/controlled-select';
import { ErrorState } from '@/components/ui/error-state';
import {
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { showSuccessToast } from '@/lib/notify';
import { fetchAdminUserDetailClient, updateAdminUserClient } from '../actions/admin-users.client';
import { useAdminLookups } from '../hooks/useAdminLookups';
import {
  formatAdminDate,
  formatAdminDateTime,
  formatAdminUserType,
  getChangedAccess,
} from '../mappers';
import { ADMIN_STATUS_LABEL, ADMIN_STATUS_TONE } from '../status';
import type { AdminUser } from '../types/admin-user';
import { AdminAccountActions } from './AdminAccountActions';
import { SheetNote } from './SheetNote';

interface EditAdminFormValues {
  role: string;
  business_unit: string;
  office_branch: string;
}

const EMPTY_ACCESS: EditAdminFormValues = { role: '', business_unit: '', office_branch: '' };

interface AdminUserDetailSheetProps {
  admin: AdminUser | null;
  onClose: () => void;
  /** Shows the edit, deactivate and delete actions. */
  canManage: boolean;
  /** The record is the signed-in admin's own account. */
  isSelf: boolean;
  onUpdated?: (updated: AdminUser) => void;
  onDeleted?: (staffId: string) => void;
  /** A change may or may not have gone through, so the list needs reloading. */
  onOutcomeUnknown?: () => void;
  /** Returns focus to the list once the panel has closed. */
  onCloseAutoFocus?: (event: Event) => void;
}

export function AdminUserDetailSheet({
  admin,
  onClose,
  canManage,
  isSelf,
  onUpdated,
  onDeleted,
  onOutcomeUnknown,
  onCloseAutoFocus,
}: AdminUserDetailSheetProps) {
  const retained = useRetainedValue(admin);
  const [detailState, setDetailState] = useState<{
    staffId: string | null;
    data: AdminUser | null;
  }>({ staffId: null, data: null });
  const [detailReloadCount, setDetailReloadCount] = useState(0);
  const detailRequestRef = useRef<AbortController | null>(null);

  const [editing, setEditing] = useState(false);
  /** The access the form opened with. Changes are measured against this, not live data. */
  const [initialAccess, setInitialAccess] = useState(EMPTY_ACCESS);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const form = useForm<EditAdminFormValues>({ defaultValues: EMPTY_ACCESS });

  const watchedValues = useWatch({ control: form.control });

  const selectedId = admin?.staffId ?? null;
  const lookups = useAdminLookups(editing && Boolean(selectedId));

  const formHeadingRef = useRef<HTMLHeadingElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const wasEditingRef = useRef(false);

  // The edit button and the form replace each other, so move focus along with them.
  useEffect(() => {
    if (editing) formHeadingRef.current?.focus();
    else if (wasEditingRef.current) editButtonRef.current?.focus();
    wasEditingRef.current = editing;
  }, [editing]);

  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    detailRequestRef.current = controller;

    void fetchAdminUserDetailClient(selectedId, controller.signal)
      .then((fetched) => {
        if (!controller.signal.aborted) setDetailState({ staffId: selectedId, data: fetched });
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailState({ staffId: selectedId, data: null });
      });

    return () => controller.abort();
  }, [selectedId, detailReloadCount]);

  function reloadDetail() {
    setDetailState({ staffId: null, data: null });
    setDetailReloadCount((count) => count + 1);
  }

  /** Shows a saved record and drops any older request that could overwrite it. */
  function applyUpdated(updated: AdminUser) {
    detailRequestRef.current?.abort();
    setDetailState({ staffId: updated.staffId, data: updated });
    onUpdated?.(updated);
  }

  function handleOutcomeUnknown() {
    reloadDetail();
    onOutcomeUnknown?.();
  }

  const loadingDetail = Boolean(selectedId) && detailState.staffId !== selectedId;
  const shown =
    detailState.data && retained && detailState.data.staffId === retained.staffId
      ? detailState.data
      : retained;

  const isSuperAdmin = shown?.userType === 'SUPER_ADMIN';
  const loadingLookups = editing && !lookups.loaded;

  const changes = getChangedAccess(initialAccess, watchedValues);
  const hasChanges = editing && Object.keys(changes).length > 0;
  const detailFailed =
    Boolean(selectedId) && detailState.staffId === selectedId && !detailState.data;

  function enterEditMode() {
    if (!shown) return;
    const access = {
      role: shown.roleId ?? '',
      business_unit: shown.businessUnitId ?? '',
      office_branch: shown.branchId ?? '',
    };
    setSaveError(null);
    setInitialAccess(access);
    form.reset(access);
    setEditing(true);
  }

  function exitEditMode() {
    if (saving) return;
    setSaveError(null);
    setEditing(false);
  }

  function handleSheetOpenChange(open: boolean) {
    if (saving) return;
    if (!open) {
      setEditing(false);
      setSaveError(null);
      onClose();
    }
  }

  async function handleSave(values: EditAdminFormValues) {
    if (!shown) return;
    setSaveError(null);

    const diff = getChangedAccess(initialAccess, values);
    if (Object.keys(diff).length === 0) {
      setSaveError('Change at least one of role, business unit, or office branch.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminUserClient(shown.staffId, diff);
      if (updated) applyUpdated(updated);
      else handleOutcomeUnknown();
      showSuccessToast('Admin user updated.');
      setEditing(false);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Unable to update admin user. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  function renderPermissionsValue(target: AdminUser) {
    if (target.userType === 'SUPER_ADMIN') {
      return 'All, by admin type';
    }
    if (loadingDetail && target.permissions === undefined) {
      return <Skeleton className="ml-auto h-4 w-28" />;
    }
    // A failed load shows no error text, only the empty value.
    if (detailFailed) return '—';
    if (!target.permissions) return '—';
    if (target.permissions.length === 0) return 'None';
    return (
      <span className="inline-flex flex-wrap justify-end gap-1.5">
        {target.permissions.map((perm) => (
          <span
            key={perm}
            className="rounded-full border border-neutral-50 bg-cream-dark px-2.5 py-0.5 font-body text-[11px] font-semibold text-neutral-500"
          >
            {perm}
          </span>
        ))}
      </span>
    );
  }

  const roleOptions = lookups.roles.map((r) => ({ label: r.name, value: r.id }));
  const businessUnitOptions = lookups.businessUnits.map((u) => ({ label: u.name, value: u.id }));
  const officeBranchOptions = lookups.officeBranches.map((b) => ({ label: b.name, value: b.id }));

  return (
    <DetailSheet
      open={Boolean(admin)}
      onOpenChange={handleSheetOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {shown && (
        <>
          <DetailSheetHeader
            icon={<AvatarInitials name={shown.fullName} size="default" />}
            title={shown.fullName}
            badge={
              <StatusBadge tone={ADMIN_STATUS_TONE[shown.displayStatus]}>
                {ADMIN_STATUS_LABEL[shown.displayStatus]}
              </StatusBadge>
            }
            subtitle={shown.email}
            closeLabel="Close admin user details"
            className="min-h-22.5 px-4.5"
            closeClassName="size-9.5 bg-cream-dark text-neutral-300 hover:bg-neutral-25"
          />

          <DetailSheetBody className="gap-6.5 px-4.5">
            <div className="flex items-end justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">
                  Last active
                </p>
                <p className="type-heading-md font-display text-ink-strong">
                  {shown.lastLogin ? formatAdminDate(shown.lastLogin) : 'Never signed in'}
                </p>
              </div>
              {canManage && !isSuperAdmin && !editing && (
                <Button
                  ref={editButtonRef}
                  type="button"
                  variant="white"
                  disabled={loadingDetail}
                  onClick={enterEditMode}
                  className="h-9.5 px-5 font-bold"
                >
                  Edit access
                </Button>
              )}
            </div>

            {isSuperAdmin && (
              <SheetNote>
                This is the main Super admin account. Its role and access can&apos;t be changed
                here.
              </SheetNote>
            )}

            {editing ? (
              <form
                id="edit-admin-form"
                onSubmit={(event) => void form.handleSubmit(handleSave)(event)}
                noValidate
                className="flex flex-col gap-4 rounded-xl border border-neutral-25 bg-cream p-5"
              >
                <h3
                  ref={formHeadingRef}
                  tabIndex={-1}
                  className="font-body text-[13px] font-bold text-ink-strong outline-none"
                >
                  Edit role, business unit &amp; branch
                </h3>

                {saveError && (
                  <Alert variant="destructive">
                    <AlertDescription>{saveError}</AlertDescription>
                  </Alert>
                )}

                {loadingLookups ? (
                  <div className="flex flex-col gap-3">
                    <Skeleton className="h-[74px] w-full rounded-xl" />
                    <Skeleton className="h-[74px] w-full rounded-xl" />
                    <Skeleton className="h-[74px] w-full rounded-xl" />
                  </div>
                ) : lookups.error ? (
                  <ErrorState
                    size="sm"
                    heading="Could not load roles, units and branches"
                    description={lookups.error}
                    onRetry={lookups.retry}
                    className="min-h-[160px] px-2 py-4"
                  />
                ) : (
                  <>
                    <ControlledSelect
                      control={form.control}
                      name="role"
                      label="Role"
                      placeholder="Select role"
                      options={roleOptions}
                      disabled={saving || roleOptions.length === 0}
                    />
                    <ControlledSelect
                      control={form.control}
                      name="business_unit"
                      label="Business unit"
                      placeholder="Select business unit"
                      options={businessUnitOptions}
                      disabled={saving || businessUnitOptions.length === 0}
                    />
                    <ControlledSelect
                      control={form.control}
                      name="office_branch"
                      label="Office branch"
                      placeholder="Select office branch"
                      options={officeBranchOptions}
                      disabled={saving || officeBranchOptions.length === 0}
                    />
                  </>
                )}
              </form>
            ) : (
              <DetailCard className="rounded-xl py-2.5">
                <DetailRow
                  size="compact"
                  label="Admin type"
                  value={formatAdminUserType(shown.userType)}
                />
                <DetailRow size="compact" label="Role" value={shown.roleName ?? '—'} />
                <DetailRow
                  size="compact"
                  label="Permissions"
                  value={renderPermissionsValue(shown)}
                />
                <DetailRow
                  size="compact"
                  label="Business unit"
                  value={shown.businessUnitName ?? '—'}
                />
                <DetailRow size="compact" label="Branch" value={shown.branchName ?? '—'} />
                <DetailRow
                  size="compact"
                  label="User ID"
                  value={shown.staffId}
                  copyValue={shown.staffId}
                />
                <DetailRow
                  size="compact"
                  label="Added on"
                  value={formatAdminDate(shown.createdAt)}
                />
                <DetailRow
                  size="compact"
                  label="Last active"
                  value={shown.lastLogin ? formatAdminDateTime(shown.lastLogin) : 'Never signed in'}
                />
              </DetailCard>
            )}
          </DetailSheetBody>

          {canManage && (
            <footer className="flex shrink-0 items-center gap-4 border-t border-neutral-25 bg-cream px-4.5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-6.5">
              {editing ? (
                <>
                  <Button
                    type="button"
                    variant="white"
                    size="lg"
                    disabled={saving}
                    onClick={exitEditMode}
                    className="h-13 flex-1 font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form="edit-admin-form"
                    variant="primary"
                    size="lg"
                    loading={saving}
                    disabled={loadingLookups || !hasChanges}
                    className="h-13 flex-1 font-bold"
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                </>
              ) : (
                <AdminAccountActions
                  key={shown.staffId}
                  admin={shown}
                  disabledReason={
                    isSuperAdmin
                      ? "A Super Admin account can't be changed here."
                      : isSelf
                        ? "You can't deactivate or delete your own account."
                        : undefined
                  }
                  onUpdated={applyUpdated}
                  onDeleted={onDeleted}
                  onOutcomeUnknown={handleOutcomeUnknown}
                />
              )}
            </footer>
          )}
        </>
      )}
    </DetailSheet>
  );
}
