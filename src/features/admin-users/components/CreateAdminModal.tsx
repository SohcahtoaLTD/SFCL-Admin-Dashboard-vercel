'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  useForm,
  type DefaultValues,
  type FieldErrors,
  type UseFormRegisterReturn,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ControlledInput } from '@/components/ui/controlled-input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/error-state';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { showSuccessToast } from '@/lib/notify';
import { createAdminUserClient } from '../actions/admin-users.client';
import { useAdminLookups } from '../hooks/useAdminLookups';
import { getRoleMeta } from '../role-copy';
import type { AdminUser } from '../types/admin-user';

const createAdminSchema = z.object({
  staffFirstName: z.string().trim().min(1, 'First name is required'),
  staffLastName: z.string().trim().min(1, 'Last name is required'),
  staffEmail: z.string().trim().email('Enter a valid work email address'),
  user_type: z.enum(['ADMIN', 'STAFF'], { error: 'Select Admin or Staff' }),
  // An untouched radio group submits null, so the type error needs the same message.
  role: z.string({ error: 'Select a role' }).trim().min(1, 'Select a role'),
  business_unit: z
    .string({ error: 'Select a business unit' })
    .trim()
    .min(1, 'Select a business unit'),
  office_branch: z
    .string({ error: 'Select an office branch' })
    .trim()
    .min(1, 'Select an office branch'),
});

type CreateAdminFormValues = z.infer<typeof createAdminSchema>;

const ADMIN_TYPE_OPTIONS: Array<{
  value: 'ADMIN' | 'STAFF';
  label: string;
  description: string;
}> = [
  {
    value: 'ADMIN',
    label: 'Admin',
    description:
      "Read, create and update across all areas. Can't delete, manage admins or roles, or unfreeze customers.",
  },
  {
    value: 'STAFF',
    label: 'Staff',
    description:
      'Read every area. Can act only in KYC corrections, customer status, support, account closures and audit holds, with the matching permission.',
  },
];

const EMPTY_VALUES: DefaultValues<CreateAdminFormValues> = {
  staffFirstName: '',
  staffLastName: '',
  staffEmail: '',
  user_type: undefined,
  role: '',
  business_unit: '',
  office_branch: '',
};

interface CreateAdminModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (admin: AdminUser | null) => void;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

/** Titled group of radio choices with its own error message. */
function ChoiceGroup({
  name,
  legend,
  error,
  disabled,
  children,
}: {
  name: string;
  legend: string;
  error?: string;
  disabled: boolean;
  children: ReactNode;
}) {
  const errorId = `create-admin-${name}-error`;
  return (
    <fieldset
      disabled={disabled}
      aria-describedby={error ? errorId : undefined}
      className="flex min-w-0 flex-col gap-2.5"
    >
      <legend className="mb-2.5 font-body text-[15px] leading-[150%] font-bold text-ink-strong">
        {legend}
      </legend>
      {children}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

/** Full-width choice with a title, a description and an optional "what can it do" tooltip. */
function RadioCard({
  id,
  value,
  title,
  description,
  tooltip,
  registration,
}: {
  id: string;
  value: string;
  title: string;
  description?: string | null;
  tooltip?: string | null;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="relative flex items-start gap-2.5 rounded-lg border border-neutral-25 bg-cream p-4 transition-colors hover:border-neutral-100 has-checked:border-primary-500 has-checked:bg-base-white has-disabled:opacity-60 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary-500">
      <input
        {...registration}
        id={id}
        type="radio"
        value={value}
        aria-describedby={description ? `${id}-description` : undefined}
        className="mt-px size-5 shrink-0 cursor-pointer appearance-none rounded-full border border-neutral-100 bg-transparent outline-none checked:border-6 checked:border-primary-500 checked:bg-base-white disabled:cursor-not-allowed"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {/* The stretched label makes the whole card clickable. */}
          <label
            htmlFor={id}
            className="cursor-pointer font-body text-[15px] leading-[150%] font-semibold text-ink-strong after:absolute after:inset-0 after:rounded-lg"
          >
            {title}
          </label>
          {tooltip && (
            <InfoTooltip
              label={`What ${title} can do`}
              description={tooltip}
              // Above the stretched label, with a larger area to point at.
              className="relative z-10 after:absolute after:-inset-1"
            />
          )}
        </div>
        {description && (
          <p
            id={`${id}-description`}
            className="font-body text-[13px] leading-[150%] text-neutral-400"
          >
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

/** Pill choices for short option lists. */
function RadioPills({
  options,
  registration,
}: {
  options: ReadonlyArray<{ id: string; name: string }>;
  registration: UseFormRegisterReturn;
}) {
  if (options.length === 0) {
    return <p className="font-body text-[13px] text-neutral-400">No options available.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2.5">
      {options.map((option) => (
        <label
          key={option.id}
          className="relative inline-flex min-h-10 cursor-pointer items-center rounded-full border border-neutral-50 bg-base-white px-5.5 py-2 font-body text-[13px] leading-[150%] font-bold text-ink-strong transition-colors hover:bg-cream has-checked:border-neutral-900 has-checked:bg-neutral-900 has-checked:text-base-white has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-500"
        >
          <input {...registration} type="radio" value={option.id} className="sr-only" />
          {option.name}
        </label>
      ))}
    </div>
  );
}

const PILL_SKELETONS = (
  <div className="flex flex-wrap gap-2.5">
    <Skeleton className="h-10 w-28 rounded-full" />
    <Skeleton className="h-10 w-32 rounded-full" />
    <Skeleton className="h-10 w-28 rounded-full" />
  </div>
);

export function CreateAdminModal({ open, onOpenChange, onCreated }: CreateAdminModalProps) {
  const lookups = useAdminLookups(open);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<CreateAdminFormValues>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: EMPTY_VALUES,
    shouldFocusError: false,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(EMPTY_VALUES);
  }, [open, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    if (!nextOpen) {
      setSubmitError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(values: CreateAdminFormValues) {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await createAdminUserClient(values);
      showSuccessToast('Admin user created. A welcome email has been sent.');
      onCreated?.(created);
      onOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to create admin user. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  /** Fields register out of visual order, so pick the first invalid one ourselves. */
  function focusFirstError(fieldErrors: FieldErrors<CreateAdminFormValues>) {
    const first = createAdminSchema.keyof().options.find((name) => fieldErrors[name]);
    if (first) form.setFocus(first);
  }

  const loadingLookups = open && !lookups.loaded;
  const { errors } = form.formState;
  const inputClassName =
    'rounded-lg border-neutral-25 placeholder:text-neutral-100 lg:rounded-lg lg:bg-base-white';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="details"
        className="flex flex-col gap-0 rounded-xl bg-cream-dark p-0 sm:max-w-[646px] sm:*:data-[slot=dialog-close]:top-5.5"
      >
        <div className="shrink-0 px-5 pt-5 pr-14 pb-4 sm:px-5.5 sm:pr-16">
          <DialogTitle className="font-display text-2xl leading-[125%] font-extrabold tracking-[-0.24px] text-ink-strong">
            Create admin
          </DialogTitle>
          <DialogDescription className="mt-0.5 font-body text-[13px] leading-[150%] text-neutral-300">
            Choose the permissions this role grants. Each admin holds one role.
          </DialogDescription>
        </div>

        <form
          onSubmit={form.handleSubmit(handleSubmit, focusFirstError)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-9 overflow-y-auto px-5 pt-5 pb-6 sm:px-5.5">
            <div className="grid grid-cols-1 gap-x-4.5 gap-y-5 sm:grid-cols-2">
              <ControlledInput
                control={form.control}
                name="staffFirstName"
                label="First name"
                placeholder="e.g. Amaka"
                autoComplete="off"
                disabled={submitting}
                className={inputClassName}
              />
              <ControlledInput
                control={form.control}
                name="staffLastName"
                label="Last name"
                placeholder="e.g. Eze"
                autoComplete="off"
                disabled={submitting}
                className={inputClassName}
              />
              <ControlledInput
                control={form.control}
                name="staffEmail"
                type="email"
                label="Work email"
                placeholder="e.g. first.last@sohcahtoafinance.com"
                autoComplete="off"
                disabled={submitting}
                className={inputClassName}
                containerClassName="sm:col-span-2"
              />
            </div>

            <ChoiceGroup
              name="type"
              legend="Permissions"
              error={errors.user_type?.message}
              disabled={submitting}
            >
              {ADMIN_TYPE_OPTIONS.map((option) => (
                <RadioCard
                  key={option.value}
                  id={`create-admin-type-${option.value}`}
                  value={option.value}
                  title={option.label}
                  description={option.description}
                  registration={form.register('user_type')}
                />
              ))}
            </ChoiceGroup>

            {lookups.error ? (
              <ErrorState
                size="sm"
                heading="Could not load roles, units and branches"
                description={lookups.error}
                onRetry={lookups.retry}
                className="min-h-[180px] rounded-subcard border border-neutral-25 bg-cream px-5 py-6"
              />
            ) : (
              <>
                <ChoiceGroup
                  name="role"
                  legend="Role"
                  error={errors.role?.message}
                  disabled={submitting || loadingLookups}
                >
                  {loadingLookups ? (
                    <>
                      <Skeleton className="h-[76px] w-full rounded-lg" />
                      <Skeleton className="h-[76px] w-full rounded-lg" />
                    </>
                  ) : lookups.roles.length === 0 ? (
                    <p className="font-body text-[13px] text-neutral-400">No roles available.</p>
                  ) : (
                    lookups.roles.map((role) => {
                      const { subtitle, tooltip } = getRoleMeta(role);
                      return (
                        <RadioCard
                          key={role.id}
                          id={`create-admin-role-${role.id}`}
                          value={role.id}
                          title={role.name}
                          description={subtitle}
                          tooltip={tooltip}
                          registration={form.register('role')}
                        />
                      );
                    })
                  )}
                </ChoiceGroup>

                <ChoiceGroup
                  name="unit"
                  legend="Business unit"
                  error={errors.business_unit?.message}
                  disabled={submitting || loadingLookups}
                >
                  {loadingLookups ? (
                    PILL_SKELETONS
                  ) : (
                    <RadioPills
                      options={lookups.businessUnits}
                      registration={form.register('business_unit')}
                    />
                  )}
                </ChoiceGroup>

                <ChoiceGroup
                  name="branch"
                  legend="Office branch"
                  error={errors.office_branch?.message}
                  disabled={submitting || loadingLookups}
                >
                  {loadingLookups ? (
                    PILL_SKELETONS
                  ) : (
                    <RadioPills
                      options={lookups.officeBranches}
                      registration={form.register('office_branch')}
                    />
                  )}
                </ChoiceGroup>
              </>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-3 px-5 pt-3 pb-6 sm:px-5.5">
            {/* Errors stay beside the button so they are visible wherever the form is scrolled to. */}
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
                onClick={() => handleOpenChange(false)}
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
                disabled={loadingLookups || Boolean(lookups.error)}
                className="h-13 flex-1 font-bold"
              >
                {submitting ? 'Creating admin…' : 'Create admin'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
