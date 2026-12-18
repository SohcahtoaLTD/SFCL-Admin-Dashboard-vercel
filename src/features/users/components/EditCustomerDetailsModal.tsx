'use client';

import { useEffect, useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { ControlledDatePicker } from '@/components/ui/controlled-date-picker';
import { ControlledInput } from '@/components/ui/controlled-input';
import { ControlledSelect } from '@/components/ui/controlled-select';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EditCustomerDetailsInput } from '../types/user';

const editCustomerDetailsSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().optional(),
  otherName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  dateOfBirth: z.string().trim().optional(),
  gender: z.enum(['MALE', 'FEMALE']).or(z.literal('')).optional(),
  residentialAddress: z
    .string()
    .trim()
    .max(100, 'Residential address must be 100 characters or fewer')
    .optional(),
  nin: z.string().trim().optional(),
  bvn: z.string().trim().optional(),
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters')
    .max(1000, 'Reason must be 1000 characters or fewer'),
  evidenceRef: z
    .string()
    .trim()
    .min(1, 'Evidence reference is required')
    .max(255, 'Evidence reference is too long'),
});

type EditCustomerDetailsFormValues = z.infer<typeof editCustomerDetailsSchema>;

const GENDER_OPTIONS = [
  { label: 'Male', value: 'MALE' },
  { label: 'Female', value: 'FEMALE' },
];

export interface EditCustomerDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultValues?: Partial<EditCustomerDetailsInput>;
  /**
   * True when the customer's BVN is validated or they are Tier 1+.
   * Locks identity fields (name, phone, date of birth) so only residential address can be changed.
   */
  identityFieldsLocked?: boolean;
  onSave?: (values: EditCustomerDetailsInput) => Promise<void> | void;
}

const EMPTY_VALUES: EditCustomerDetailsFormValues = {
  firstName: '',
  lastName: '',
  otherName: '',
  phone: '',
  dateOfBirth: '',
  gender: '',
  residentialAddress: '',
  nin: '',
  bvn: '',
  reason: '',
  evidenceRef: '',
};

const readOnlyInputClassName =
  'h-auto rounded-lg border-neutral-50 bg-neutral-25/70 px-4 py-4 font-body text-body-md leading-(--text-body-base--line-height) font-medium tracking-normal text-neutral-400 read-only:cursor-default focus-visible:ring-0 focus-visible:border-neutral-50 md:text-[length:var(--text-body-base)] md:leading-[var(--text-body-base--line-height)] lg:rounded-lg lg:bg-neutral-25/70 lg:py-control-block';

function normalizeGender(value?: string): '' | 'MALE' | 'FEMALE' {
  const upper = (value ?? '').trim().toUpperCase();
  if (upper === 'MALE' || upper === 'M') return 'MALE';
  if (upper === 'FEMALE' || upper === 'F') return 'FEMALE';
  return '';
}

function normalizeCompare(value?: string): string {
  return (value ?? '').trim();
}

export function EditCustomerDetailsModal({
  open,
  onOpenChange,
  defaultValues,
  identityFieldsLocked = false,
  onSave,
}: EditCustomerDetailsModalProps) {
  const ninId = useId();
  const bvnId = useId();
  const reasonId = useId();
  const reasonErrorId = useId();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<EditCustomerDetailsFormValues>({
    resolver: zodResolver(editCustomerDetailsSchema),
    defaultValues: {
      ...EMPTY_VALUES,
      ...defaultValues,
      gender: normalizeGender(defaultValues?.gender),
    },
  });

  const reasonValue = useWatch({ control: form.control, name: 'reason' }) ?? '';

  useEffect(() => {
    if (open) {
      form.reset({
        ...EMPTY_VALUES,
        ...defaultValues,
        gender: normalizeGender(defaultValues?.gender),
        reason: '',
        evidenceRef: '',
      });
    }
  }, [open, defaultValues, form]);

  async function handleSubmit(values: EditCustomerDetailsFormValues) {
    setSubmitError(null);
    if (!onSave) {
      setSubmitError('Customer profile editing is not yet connected to the backend API.');
      return;
    }

    const addressChanged =
      normalizeCompare(values.residentialAddress) !==
      normalizeCompare(defaultValues?.residentialAddress);
    const identityChanged =
      !identityFieldsLocked &&
      (normalizeCompare(values.firstName) !== normalizeCompare(defaultValues?.firstName) ||
        normalizeCompare(values.lastName) !== normalizeCompare(defaultValues?.lastName) ||
        normalizeCompare(values.otherName) !== normalizeCompare(defaultValues?.otherName) ||
        normalizeCompare(values.phone) !== normalizeCompare(defaultValues?.phone) ||
        normalizeCompare(values.dateOfBirth) !== normalizeCompare(defaultValues?.dateOfBirth));

    if (!addressChanged && !identityChanged) {
      setSubmitError('Change at least one editable field before sending for approval.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        firstName: values.firstName,
        lastName: values.lastName || undefined,
        otherName: values.otherName || undefined,
        phone: values.phone || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
        gender: values.gender || undefined,
        residentialAddress: values.residentialAddress || undefined,
        nin: values.nin || undefined,
        bvn: values.bvn || undefined,
        reason: values.reason.trim(),
        evidenceRef: values.evidenceRef.trim(),
      });
      onOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to submit correction request right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const identityDisabled = submitting || identityFieldsLocked;
  const identityInputClassName = identityFieldsLocked
    ? 'bg-neutral-25/70 text-neutral-400 lg:bg-neutral-25/70'
    : 'bg-base-white lg:bg-base-white';
  const reasonError = form.formState.errors.reason?.message;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) {
          if (!nextOpen) setSubmitError(null);
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent
        size="details"
        showCloseButton={!submitting}
        className="flex flex-col gap-0 bg-cream sm:max-w-[647px]"
      >
        <div className="shrink-0 px-5 pt-5 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pb-4">
          <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
            Edit customer details
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
            The customer is told about every change. Changes are saved in the audit trail and
            applied after a second admin approves.
          </DialogDescription>
        </div>

        <form
          onSubmit={(event) => void form.handleSubmit(handleSubmit)(event)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-4 sm:px-6 sm:pb-5">
            {identityFieldsLocked && (
              <p
                role="status"
                className="mb-4 rounded-xl border border-neutral-50 bg-neutral-25 px-3.5 py-2.5 font-body text-xs leading-relaxed text-neutral-600"
              >
                Identity fields (name, phone number, and date of birth) are locked after BVN
                validation or Tier 1. Residential address can still be corrected.
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ControlledInput
                control={form.control}
                name="firstName"
                required={!identityFieldsLocked}
                disabled={identityDisabled}
                label="First Name"
                placeholder="e.g. Peter"
                className={identityInputClassName}
              />
              <ControlledInput
                control={form.control}
                name="lastName"
                disabled={identityDisabled}
                label="Last Name"
                placeholder="e.g. Olugbenga"
                className={identityInputClassName}
              />
              <ControlledInput
                control={form.control}
                name="otherName"
                disabled={identityDisabled}
                label={
                  <>
                    Other Name <span className="font-normal text-neutral-400">(optional)</span>
                  </>
                }
                placeholder="e.g. Olasunkanmi"
                className={identityInputClassName}
              />
              <ControlledInput
                control={form.control}
                name="phone"
                type="tel"
                disabled={identityDisabled}
                label="Phone Number"
                placeholder="08012345678"
                className={identityInputClassName}
              />
              <ControlledDatePicker
                control={form.control}
                name="dateOfBirth"
                disabled={identityDisabled}
                captionLayout="dropdown"
                label="Date of Birth"
                placeholder="DD/MM/YYYY"
                className={
                  identityFieldsLocked ? 'bg-neutral-25/70 text-neutral-400' : 'bg-base-white'
                }
              />
              <ControlledSelect
                control={form.control}
                name="gender"
                disabled
                label="Gender"
                placeholder="Not provided"
                options={GENDER_OPTIONS}
                triggerClassName="bg-neutral-25/70 text-neutral-400 disabled:bg-neutral-25/70 disabled:text-neutral-400"
              />
              <div className="sm:col-span-2">
                <ControlledInput
                  control={form.control}
                  name="residentialAddress"
                  disabled={submitting}
                  maxLength={100}
                  label="Residential Address"
                  placeholder="e.g. 12 Adeola Odeku Street, Victoria Island"
                  className="bg-base-white lg:bg-base-white"
                />
              </div>

              <div className="sm:col-span-2">
                <ControlledInput
                  control={form.control}
                  name="evidenceRef"
                  required
                  disabled={submitting}
                  label="Evidence Reference"
                  placeholder="e.g. Utility bill, ticket SUP-1301"
                  className="bg-base-white lg:bg-base-white"
                />
              </div>

              <div className="flex flex-col gap-1.25 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor={reasonId}
                    className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold tracking-normal text-ink-strong"
                  >
                    Reason for correction
                  </Label>
                  <span className="font-body text-[11px] font-medium text-neutral-400">
                    {reasonValue.length}/1000
                  </span>
                </div>
                <textarea
                  id={reasonId}
                  rows={3}
                  maxLength={1000}
                  disabled={submitting}
                  aria-invalid={Boolean(reasonError)}
                  aria-describedby={reasonError ? reasonErrorId : undefined}
                  placeholder="Explain why this detail is being corrected (at least 10 characters)…"
                  {...form.register('reason')}
                  className="w-full resize-none rounded-lg border border-neutral-50 bg-base-white px-4 py-3 font-body text-body-md leading-relaxed text-ink-strong placeholder:text-neutral-300 focus-visible:border-brand-primary focus-visible:ring-2 focus-visible:ring-brand-primary/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-neutral-25/70 disabled:text-neutral-400"
                />
                {reasonError && (
                  <p
                    id={reasonErrorId}
                    role="alert"
                    className="font-body text-xs font-medium text-error-600"
                  >
                    {reasonError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.25">
                <Label
                  htmlFor={ninId}
                  className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold tracking-normal text-ink-strong"
                >
                  National ID (NIN)
                </Label>
                <Input
                  id={ninId}
                  readOnly
                  value={defaultValues?.nin ?? ''}
                  placeholder="Not provided"
                  className={readOnlyInputClassName}
                />
              </div>
              <div className="flex flex-col gap-1.25">
                <Label
                  htmlFor={bvnId}
                  className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold tracking-normal text-ink-strong"
                >
                  Bank Verification Number (BVN)
                </Label>
                <Input
                  id={bvnId}
                  readOnly
                  value={defaultValues?.bvn ?? ''}
                  placeholder="Not provided"
                  className={readOnlyInputClassName}
                />
              </div>
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
              >
                {submitError}
              </p>
            )}
          </div>

          <div className="grid shrink-0 grid-cols-1 gap-3 px-5 pt-2 pb-5 sm:grid-cols-[140px_1fr] sm:px-6 sm:pb-6">
            <Button
              type="button"
              variant="white"
              size="lg"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-12 w-full rounded-full font-bold sm:text-[15px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="h-12 w-full rounded-full font-bold sm:text-[15px]"
            >
              {submitting ? 'Sending for approval…' : 'Send for approval'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
