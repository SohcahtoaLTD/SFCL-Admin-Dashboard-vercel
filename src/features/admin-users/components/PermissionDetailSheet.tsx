'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Key } from 'iconsax-reactjs';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ControlledTextarea } from '@/components/ui/controlled-textarea';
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
import { isOutcomeUnknown } from '../actions/admin-users.client';
import { fetchPermissionClient, updatePermissionDescriptionClient } from '../actions/roles.client';
import { useAdminResource } from '../hooks/useAdminResource';
import { getPermissionLabel, getPermissionScreen } from '../permission-copy';
import type { PermissionRow } from '../types/role';
import { SheetIcon } from './SheetIcon';
import { SheetNote } from './SheetNote';

const FORM_ID = 'edit-permission-form';

const descriptionSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description')
    .max(255, 'Use 255 characters or fewer'),
});

interface PermissionDetailSheetProps {
  permission: PermissionRow | null;
  onClose: () => void;
  /** Shows the edit action. */
  canManage: boolean;
  /** The description changed, or may have, so anything showing it needs reloading. */
  onChanged: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function PermissionDetailSheet({
  permission,
  onClose,
  canManage,
  onChanged,
  onCloseAutoFocus,
}: PermissionDetailSheetProps) {
  const row = useRetainedValue(permission);
  const permissionId = permission?.id ?? null;
  const loadPermission = useMemo(
    () =>
      permissionId ? (signal: AbortSignal) => fetchPermissionClient(permissionId, signal) : null,
    [permissionId],
  );
  const latest = useAdminResource(loadPermission);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setFocus } = useForm({
    resolver: zodResolver(descriptionSchema),
    defaultValues: { description: '' },
  });
  const description = useWatch({ control, name: 'description' });
  const savedDescription = latest.data?.description ?? '';

  // The edit button and the form replace each other, so move focus along with them.
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const wasEditingRef = useRef(false);
  useEffect(() => {
    if (editing) setFocus('description');
    else if (wasEditingRef.current) editButtonRef.current?.focus();
    wasEditingRef.current = editing;
  }, [editing, setFocus]);

  function stopEditing() {
    setEditing(false);
    setSaveError(null);
  }

  async function save(values: z.infer<typeof descriptionSchema>) {
    if (!row) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updatePermissionDescriptionClient(row.id, values.description);
      showSuccessToast('Permission updated.');
      stopEditing();
      latest.refresh();
      onChanged();
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Unable to edit this permission. Please try again.',
      );
      if (isOutcomeUnknown(error)) {
        latest.refresh();
        onChanged();
      }
    } finally {
      setSaving(false);
    }
  }

  const shown = latest.data ?? row;
  const label = shown ? getPermissionLabel(shown) : '';
  const screen = row && getPermissionScreen(row.code);

  return (
    <DetailSheet
      open={Boolean(permission)}
      onOpenChange={(open) => {
        if (open || saving) return;
        stopEditing();
        onClose();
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
            title={label}
            subtitle={label === row.code ? undefined : row.code}
            closeLabel="Close permission details"
            className="min-h-22.5 px-4.5"
            closeClassName="size-9.5 bg-cream-dark text-neutral-300 hover:bg-neutral-25"
          />

          <DetailSheetBody className="gap-6.5 px-4.5">
            <div className="flex flex-col gap-1">
              <p className="font-body text-[13px] leading-[150%] font-normal text-neutral-400">
                Area
              </p>
              <p className="type-heading-md font-display text-ink-strong">{row.area}</p>
            </div>

            <SheetNote>
              Permissions are built into the system. Only the description can be changed here.
            </SheetNote>

            {editing ? (
              <form
                id={FORM_ID}
                onSubmit={(event) => void handleSubmit(save)(event)}
                noValidate
                className="flex flex-col gap-4 rounded-xl border border-neutral-25 bg-cream p-5"
              >
                {saveError && (
                  <Alert variant="destructive">
                    <AlertDescription>{saveError}</AlertDescription>
                  </Alert>
                )}
                <ControlledTextarea
                  control={control}
                  name="description"
                  id="permission-description"
                  label="Description"
                  required
                  rows={3}
                  disabled={saving}
                />
              </form>
            ) : latest.error ? (
              <ErrorState
                size="sm"
                heading="Could not load this permission"
                description={latest.error}
                onRetry={latest.forbidden ? undefined : latest.retry}
                className="min-h-[160px] rounded-subcard border border-neutral-25 bg-cream px-5 py-6"
              />
            ) : (
              <DetailCard className="rounded-xl py-2.5">
                <DetailRow size="compact" label="Code" value={row.code} />
                <DetailRow size="compact" label="Unlocks" value={label} />
                {screen && <DetailRow size="compact" label="Screen" value={screen} />}
                <DetailRow
                  size="compact"
                  label="Roles that have it"
                  value={row.roleNames ? row.roleNames.join(', ') || 'None' : '—'}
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
                    onClick={stopEditing}
                    className="h-13 flex-1 font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form={FORM_ID}
                    variant="primary"
                    size="lg"
                    loading={saving || undefined}
                    disabled={description.trim() === savedDescription}
                    className="h-13 flex-1 font-bold"
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                </>
              ) : (
                <Button
                  ref={editButtonRef}
                  type="button"
                  variant="white"
                  size="lg"
                  disabled={!latest.data || latest.refreshing || Boolean(latest.error)}
                  onClick={() => {
                    reset({ description: savedDescription });
                    setEditing(true);
                  }}
                  className="h-13 flex-1 font-bold"
                >
                  Edit description
                </Button>
              )}
            </footer>
          )}
        </>
      )}
    </DetailSheet>
  );
}
