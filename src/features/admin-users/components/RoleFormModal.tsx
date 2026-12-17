'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ControlledInput } from '@/components/ui/controlled-input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { showSuccessToast } from '@/lib/notify';
import { AdminUsersApiError, isOutcomeUnknown } from '../actions/admin-users.client';
import { createRoleClient, updateRoleClient } from '../actions/roles.client';
import { useReturnFocus } from '../hooks/useReturnFocus';
import { getPermissionLabel, groupPermissionsByArea } from '../permission-copy';
import { getRoleChanges } from '../role-mappers';
import type { Permission, Role, UpdateRolePayload } from '../types/role';

const MAX_LENGTH = 255;
const TOO_LONG = `Use ${MAX_LENGTH} characters or fewer`;

const roleSchema = z.object({
  name: z.string().trim().min(1, 'Role name is required').max(MAX_LENGTH, TOO_LONG),
  description: z.string().trim().max(MAX_LENGTH, TOO_LONG),
  permissions: z.array(z.string()).min(1, 'Choose at least one permission'),
});

/** The API refuses an empty description, so one that exists can be changed but not removed. */
const describedRoleSchema = roleSchema.extend({
  description: roleSchema.shape.description.min(1, 'Enter a description'),
});

type RoleFormValues = z.infer<typeof roleSchema>;

interface PermissionOptions {
  data: Permission[] | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  refresh: () => void;
}

interface RoleFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The role to edit, or `null` to create one. */
  role: Role | null;
  permissions: PermissionOptions;
  /** A role was saved, or may have been, so anything showing it needs reloading. */
  onChanged: () => void;
}

function PermissionsField({
  control,
  options,
  loading,
  disabled,
}: {
  control: Control<RoleFormValues>;
  options: readonly Permission[];
  loading: boolean;
  disabled: boolean;
}) {
  const { field, fieldState } = useController({ control, name: 'permissions' });
  const groups = useMemo(() => groupPermissionsByArea(options), [options]);
  const firstId = groups[0]?.permissions[0]?.id;
  const errorId = fieldState.error ? 'role-permissions-error' : undefined;

  function toggle(id: string, checked: boolean) {
    field.onChange(checked ? [...field.value, id] : field.value.filter((item) => item !== id));
  }

  return (
    <fieldset disabled={disabled} aria-describedby={errorId} className="flex min-w-0 flex-col">
      <legend className="font-body text-[15px] leading-[150%] font-bold text-ink-strong">
        Permissions
      </legend>
      {fieldState.error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-destructive">
          {fieldState.error.message}
        </p>
      )}
      {loading ? (
        <div className="mt-4 flex flex-col gap-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[76px] w-full rounded-lg" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <p className="mt-2 font-body text-[13px] text-neutral-400">No permissions available.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          {groups.map((group) => (
            <fieldset key={group.area} className="flex min-w-0 flex-col gap-2.5">
              <legend className="mb-2.5 font-body text-[13px] leading-[150%] font-semibold text-neutral-300 uppercase">
                {group.area}
              </legend>
              {group.permissions.map((permission) => {
                const inputId = `role-permission-${permission.id}`;
                const checked = field.value.includes(permission.id);
                return (
                  <div
                    key={permission.id}
                    className="relative flex items-start gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4 transition-colors hover:border-neutral-100 has-checked:border-primary-500 has-checked:bg-base-white has-disabled:opacity-60 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary-500"
                  >
                    <span className="relative mt-px grid size-5 shrink-0 place-items-center">
                      <input
                        ref={permission.id === firstId ? field.ref : undefined}
                        id={inputId}
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => toggle(permission.id, event.target.checked)}
                        onBlur={field.onBlur}
                        aria-describedby={permission.description ? `${inputId}-code` : undefined}
                        className="peer col-start-1 row-start-1 size-5 cursor-pointer appearance-none rounded-[6px] border border-neutral-100 bg-transparent outline-none checked:border-primary-500 checked:bg-primary-500 disabled:cursor-not-allowed"
                      />
                      <Check
                        size={14}
                        strokeWidth={3}
                        aria-hidden="true"
                        className="pointer-events-none col-start-1 row-start-1 text-base-white opacity-0 peer-checked:opacity-100"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      {/* The stretched label makes the whole card clickable. */}
                      <label
                        htmlFor={inputId}
                        className="cursor-pointer font-body text-[15px] leading-[150%] font-semibold [overflow-wrap:anywhere] text-ink-strong after:absolute after:inset-0 after:rounded-lg"
                      >
                        {getPermissionLabel(permission)}
                      </label>
                      {permission.description && (
                        <p
                          id={`${inputId}-code`}
                          className="font-body text-[13px] leading-[150%] [overflow-wrap:anywhere] text-neutral-400"
                        >
                          {permission.code}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/** Mounted only while the modal is open, so each opening starts from the role's saved values. */
function RoleForm({
  role,
  permissions,
  submitting,
  setSubmitting,
  onCancel,
  onSaved,
  onChanged,
}: {
  role: Role | null;
  permissions: PermissionOptions;
  submitting: boolean;
  setSubmitting: (submitting: boolean) => void;
  onCancel: () => void;
  onSaved: () => void;
  onChanged: () => void;
}) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { control, handleSubmit, setError, setFocus } = useForm<RoleFormValues>({
    resolver: zodResolver(role?.description ? describedRoleSchema : roleSchema),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
      permissions: role?.permissions.map((permission) => permission.id) ?? [],
    },
  });

  // The name can be scrolled out of view. Its input is disabled until the request settles.
  const focusNameRef = useRef(false);
  useEffect(() => {
    if (submitting || !focusNameRef.current) return;
    focusNameRef.current = false;
    setFocus('name');
  }, [submitting, setFocus]);

  // Saving replaces the role's whole list, so show everything it holds even if the list omits it.
  const options = useMemo(() => {
    const byId = new Map<string, Permission>();
    for (const item of [...(permissions.data ?? []), ...(role?.permissions ?? [])]) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return [...byId.values()];
  }, [permissions.data, role]);

  /** A save may have gone through, so `role` can no longer be trusted as the saved copy. */
  const [baselineUnknown, setBaselineUnknown] = useState(false);

  /** Drops choices that a refreshed permission list no longer offers. */
  const keepOffered = (ids: readonly string[]) =>
    ids.filter((id) => options.some((option) => option.id === id));

  function getUpdate(saved: Role, input: RoleFormValues): UpdateRolePayload {
    if (!baselineUnknown) return getRoleChanges(saved, input);
    const { description, ...rest } = input;
    return description ? { ...rest, description } : rest;
  }

  const values = useWatch({ control });
  const unchanged =
    role !== null &&
    Object.keys(
      getUpdate(role, {
        name: values.name ?? '',
        description: values.description ?? '',
        permissions: keepOffered(values.permissions ?? []),
      }),
    ).length === 0;

  async function save(submitted: RoleFormValues) {
    const chosen = keepOffered(submitted.permissions);
    if (chosen.length === 0) {
      setError('permissions', { message: 'Choose at least one permission' }, { shouldFocus: true });
      return;
    }
    const input = { ...submitted, permissions: chosen };

    setSubmitError(null);
    setSubmitting(true);
    try {
      if (role) await updateRoleClient(role.id, getUpdate(role, input));
      else await createRoleClient(input);
      showSuccessToast(role ? 'Role updated.' : 'Role created.');
      onChanged();
      onSaved();
    } catch (error) {
      const known = error instanceof AdminUsersApiError ? error : null;
      if (known?.status === 409) {
        setError('name', { message: known.message });
        focusNameRef.current = true;
      } else if (known?.status === 404 && /^permission/i.test(known.message)) {
        // The API's message only lists raw IDs.
        setSubmitError(
          'Some of these permissions no longer exist. Check your choices, then save again.',
        );
        permissions.refresh();
      } else if (known?.status === 404) {
        setSubmitError('This role no longer exists.');
        onChanged();
      } else {
        setSubmitError(known?.message ?? 'Unable to save this role. Please try again.');
      }
      if (isOutcomeUnknown(error)) {
        setBaselineUnknown(true);
        onChanged();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClassName =
    'rounded-lg border-neutral-25 placeholder:text-neutral-100 lg:rounded-lg lg:bg-base-white';
  const idleLabel = role ? 'Save changes' : 'Create role';
  const pendingLabel = role ? 'Saving…' : 'Creating role…';

  return (
    <form
      onSubmit={(event) => void handleSubmit(save)(event)}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-9 overflow-y-auto px-5 pt-5 pb-6 sm:px-5.5">
        <div className="flex flex-col gap-5">
          <ControlledInput
            control={control}
            name="name"
            id="role-name"
            label="Role name"
            placeholder="e.g. Collections officer"
            autoComplete="off"
            required
            disabled={submitting}
            className={inputClassName}
          />
          <ControlledInput
            control={control}
            name="description"
            id="role-description"
            label="Description"
            placeholder="e.g. Who is this role for?"
            autoComplete="off"
            required={Boolean(role?.description)}
            disabled={submitting}
            className={inputClassName}
          />
        </div>
        {permissions.error ? (
          <ErrorState
            size="sm"
            heading="Could not load permissions"
            description={permissions.error}
            onRetry={permissions.retry}
            className="min-h-[180px] rounded-subcard border border-neutral-25 bg-cream px-5 py-6"
          />
        ) : (
          <PermissionsField
            control={control}
            options={options}
            loading={permissions.loading}
            disabled={submitting}
          />
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-3 px-5 pt-3 pb-6 sm:px-5.5">
        {submitError && (
          <Alert variant="destructive">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}
        <div className="flex items-center gap-3 sm:gap-4.5">
          <Button
            type="button"
            variant="white"
            size="lg"
            disabled={submitting}
            onClick={onCancel}
            className="h-13 px-6 font-bold sm:w-34"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            // `undefined` when idle so no spinner space is reserved and the label stays centred.
            loading={submitting || undefined}
            disabled={!permissions.data || Boolean(permissions.error) || unchanged}
            className="h-13 flex-1 font-bold"
          >
            {submitting ? pendingLabel : idleLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function RoleFormModal({
  open,
  onOpenChange,
  role,
  permissions,
  onChanged,
}: RoleFormModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const returnFocus = useReturnFocus();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent
        {...returnFocus}
        size="details"
        className="flex flex-col gap-0 rounded-xl bg-cream-dark p-0 sm:max-w-[646px] sm:*:data-[slot=dialog-close]:top-5.5"
      >
        <div className="shrink-0 px-5 pt-5 pr-14 pb-4 sm:px-5.5 sm:pr-16">
          <DialogTitle className="font-display text-2xl leading-[125%] font-extrabold tracking-[-0.24px] text-ink-strong">
            {role ? 'Edit role' : 'Create role'}
          </DialogTitle>
          <DialogDescription className="mt-0.5 font-body text-[13px] leading-[150%] text-neutral-300">
            {role
              ? 'Admins with this role get the new permissions on their next request.'
              : 'Choose the permissions this role grants. Each admin holds one role.'}
          </DialogDescription>
        </div>
        <RoleForm
          role={role}
          permissions={permissions}
          submitting={submitting}
          setSubmitting={setSubmitting}
          onCancel={() => onOpenChange(false)}
          onSaved={() => onOpenChange(false)}
          onChanged={onChanged}
        />
      </DialogContent>
    </Dialog>
  );
}
