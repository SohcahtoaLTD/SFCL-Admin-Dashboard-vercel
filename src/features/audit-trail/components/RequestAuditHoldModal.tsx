'use client';

import { useEffect, useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ControlledDatePicker } from '@/components/ui/controlled-date-picker';
import { ControlledInput } from '@/components/ui/controlled-input';
import { parseDateValue } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toIsoDate } from '@/lib/filters';
import { cn } from '@/lib/utils';
import { AuditActionError, requestAuditHoldClient } from '../actions/audit-trail.client';
import {
  KNOWN_AUDIT_SERVICES,
  MAX_AUDIT_HOLD_RANGE_DAYS,
  isUuidString,
  toExclusiveUtcIsoRange,
  validateAuditDateWindow,
} from '../mappers';
import type {
  AuditHoldFilterCriteria,
  AuditHoldPrefill,
  AuditHoldRecord,
} from '../types/audit-trail';

function normalizePickerDateToIso(raw: string): string {
  const parsed = parseDateValue(raw.trim());
  return parsed ? toIsoDate(parsed) : '';
}

const requestAuditHoldSchema = z
  .object({
    caseId: z
      .string()
      .trim()
      .min(3, 'Case ID must be at least 3 characters')
      .max(64, 'Case ID must be 64 characters or fewer')
      .regex(
        /^[A-Za-z0-9._-]+$/,
        'Case ID may only contain letters, numbers, dots (.), hyphens (-), or underscores (_)',
      ),
    reason: z
      .string()
      .trim()
      .min(10, 'Reason must be at least 10 characters')
      .max(1000, 'Reason must be 1000 characters or fewer'),
    fromDate: z.string().trim().min(1, 'Start date is required'),
    toDate: z.string().trim().min(1, 'End date is required'),
    actorId: z.string().trim().optional(),
    targetId: z.string().trim().optional(),
    service: z.string().trim().optional(),
    route: z.string().trim().optional(),
    action: z.string().trim().optional(),
    correlationId: z.string().trim().optional(),
    statusCode: z.string().trim().optional(),
    ownerMismatch: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    const isoFrom = normalizePickerDateToIso(values.fromDate);
    const isoTo = normalizePickerDateToIso(values.toDate);
    if (!isoFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromDate'],
        message: 'Choose a valid start date',
      });
    }
    if (!isoTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toDate'],
        message: 'Choose a valid end date',
      });
    }
    if (isoFrom && isoTo) {
      const rangeErr = validateAuditDateWindow(isoFrom, isoTo, MAX_AUDIT_HOLD_RANGE_DAYS);
      if (rangeErr) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toDate'],
          message: rangeErr,
        });
      }
    }

    if (values.actorId && !isUuidString(values.actorId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['actorId'],
        message: 'Actor ID must be a valid UUID',
      });
    }

    if (values.statusCode) {
      const parsed = Number(values.statusCode);
      if (!Number.isInteger(parsed) || parsed < 100 || parsed > 599) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['statusCode'],
          message: 'Status code must be between 100 and 599',
        });
      }
    }
  });

type RequestAuditHoldFormValues = z.infer<typeof requestAuditHoldSchema>;

interface RequestAuditHoldModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill?: AuditHoldPrefill | null;
  onCreated?: (hold: AuditHoldRecord) => void;
}

function defaultFormValues(prefill?: AuditHoldPrefill | null): RequestAuditHoldFormValues {
  const todayIso = toIsoDate(new Date());
  const f = prefill?.filters;
  return {
    caseId: '',
    reason: '',
    fromDate: prefill?.fromDate || todayIso,
    toDate: prefill?.toDate || todayIso,
    actorId: f?.actor_id ?? '',
    targetId: f?.target_id ?? '',
    service: f?.service ?? '',
    route: f?.route ?? '',
    action: f?.action ?? '',
    correlationId: f?.correlation_id ?? '',
    statusCode: f?.status_code !== undefined ? String(f.status_code) : '',
    ownerMismatch: Boolean(f?.owner_mismatch),
  };
}

export function RequestAuditHoldModal({
  open,
  onOpenChange,
  prefill,
  onCreated,
}: RequestAuditHoldModalProps) {
  const reasonId = useId();
  const reasonErrorId = useId();
  const mismatchCheckboxId = useId();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<RequestAuditHoldFormValues>({
    resolver: zodResolver(requestAuditHoldSchema),
    defaultValues: defaultFormValues(prefill),
  });

  const reasonValue = useWatch({ control: form.control, name: 'reason' }) ?? '';
  const selectedService = useWatch({ control: form.control, name: 'service' }) ?? '';
  const ownerMismatch = useWatch({ control: form.control, name: 'ownerMismatch' }) ?? false;

  useEffect(() => {
    if (open) {
      form.reset(defaultFormValues(prefill));
    }
  }, [form, open, prefill]);

  async function onSubmit(values: RequestAuditHoldFormValues) {
    setSubmitError(null);
    const isoFrom = normalizePickerDateToIso(values.fromDate);
    const isoTo = normalizePickerDateToIso(values.toDate);
    const range = toExclusiveUtcIsoRange(isoFrom, isoTo);
    if (!range) {
      setSubmitError('Choose a valid start and end date.');
      return;
    }

    const criteria: AuditHoldFilterCriteria = {};
    if (values.actorId?.trim()) criteria.actor_id = values.actorId.trim();
    if (values.targetId?.trim()) criteria.target_id = values.targetId.trim();
    if (values.service?.trim()) criteria.service = values.service.trim();
    if (values.route?.trim()) criteria.route = values.route.trim();
    if (values.action?.trim()) criteria.action = values.action.trim();
    if (values.correlationId?.trim()) criteria.correlation_id = values.correlationId.trim();
    if (values.statusCode?.trim()) criteria.status_code = Number(values.statusCode.trim());
    if (values.ownerMismatch) criteria.owner_mismatch = true;

    const hasCriteria = Object.keys(criteria).length > 0;

    setSubmitting(true);
    try {
      const created = await requestAuditHoldClient({
        case_id: values.caseId.trim(),
        reason: values.reason.trim(),
        from: range.fromIso,
        to: range.toIso,
        ...(hasCriteria ? { filters: criteria } : {}),
      });
      toast.success(`Legal hold ${created.caseId} sent for approval.`);
      onCreated?.(created);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof AuditActionError) {
        if (err.status === 409) {
          form.setError('caseId', { message: err.message });
          form.setFocus('caseId');
          return;
        }
        for (const ve of err.validationErrors) {
          if (ve.property === 'case_id') form.setError('caseId', { message: ve.message });
          else if (ve.property === 'reason') form.setError('reason', { message: ve.message });
          else if (ve.property === 'from') form.setError('fromDate', { message: ve.message });
          else if (ve.property === 'to') form.setError('toDate', { message: ve.message });
        }
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit legal hold request.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const reasonError = form.formState.errors.reason?.message;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) {
          setSubmitError(null);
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
            Request a legal hold
          </DialogTitle>
          <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
            Prevents matching audit records from expiring during an investigation. Another admin
            with approval permission must review and activate the hold.
          </DialogDescription>
        </div>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6"
        >
          {submitError ? (
            <p
              role="alert"
              className="rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
            >
              {submitError}
            </p>
          ) : null}

          <ControlledInput
            control={form.control}
            name="caseId"
            label="Case ID"
            required
            disabled={submitting}
            placeholder="e.g. INC-2026-0042"
            description="3–64 characters: letters, numbers, dots, hyphens, or underscores. Must be unique."
          />

          <div className="flex flex-col gap-1.25">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor={reasonId}
                className="font-body text-(length:--text-body-sm) leading-(--text-body-sm--line-height) font-bold text-ink-strong"
              >
                Investigation reason
              </Label>
              <span className="font-numeric text-xs text-neutral-400 tabular-nums">
                {reasonValue.length}/1000
              </span>
            </div>
            <textarea
              id={reasonId}
              rows={3}
              disabled={submitting}
              placeholder="Explain why these audit records need preservation (e.g. suspected account takeover reported by customer)."
              aria-invalid={Boolean(reasonError) || undefined}
              aria-describedby={reasonError ? reasonErrorId : undefined}
              {...form.register('reason')}
              className="w-full rounded-control border border-neutral-50 bg-base-white px-4 py-3 font-body text-sm font-medium text-ink-strong outline-none transition-colors placeholder:text-neutral-300 focus:border-primary-500 disabled:opacity-60"
            />
            {reasonError ? (
              <p id={reasonErrorId} role="alert" className="text-sm text-destructive">
                {reasonError}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <ControlledDatePicker
              control={form.control}
              name="fromDate"
              label="From date (UTC)"
              required
              disabled={submitting}
              placeholder="DD/MM/YYYY"
            />
            <ControlledDatePicker
              control={form.control}
              name="toDate"
              label="To date (inclusive, max 366 days)"
              required
              disabled={submitting}
              placeholder="DD/MM/YYYY"
            />
          </div>

          <div className="space-y-4 rounded-subcard border border-neutral-25 bg-base-white/70 p-4">
            <div>
              <h3 className="font-body text-sm font-bold text-ink-strong">
                Optional scope filters
              </h3>
              <p className="mt-0.5 font-body text-xs text-neutral-400">
                Leave blank to preserve every audit record across the selected date range, or narrow
                the hold to a specific customer, service, or request chain.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <ControlledInput
                control={form.control}
                name="actorId"
                label="Actor ID (UUID)"
                disabled={submitting}
                placeholder="8f1c2d3e-4b5a-..."
              />
              <ControlledInput
                control={form.control}
                name="targetId"
                label="Target ID"
                disabled={submitting}
                placeholder="Record ID acted on"
              />
            </div>

            <div className="space-y-2">
              <ControlledInput
                control={form.control}
                name="service"
                label="Service"
                disabled={submitting}
                placeholder="e.g. transactions-service"
              />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Service quick picks">
                {KNOWN_AUDIT_SERVICES.map((svc) => {
                  const active = selectedService.trim().toLowerCase() === svc;
                  return (
                    <button
                      key={svc}
                      type="button"
                      disabled={submitting}
                      aria-pressed={active}
                      onClick={() =>
                        form.setValue('service', active ? '' : svc, { shouldDirty: true })
                      }
                      className={cn(
                        'inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full border px-3 font-body text-xs leading-none font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary-500',
                        active
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-neutral-50 bg-base-white text-neutral-600 hover:bg-cream-dark hover:text-ink-strong',
                      )}
                    >
                      {svc}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <ControlledInput
                control={form.control}
                name="action"
                label="Action"
                disabled={submitting}
                placeholder="e.g. TransferFunds"
              />
              <ControlledInput
                control={form.control}
                name="statusCode"
                label="HTTP status code"
                type="number"
                inputMode="numeric"
                min={100}
                max={599}
                disabled={submitting}
                placeholder="100–599"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <ControlledInput
                control={form.control}
                name="route"
                label="Route pattern"
                disabled={submitting}
                placeholder="/api/accounts/:id"
              />
              <ControlledInput
                control={form.control}
                name="correlationId"
                label="Correlation ID"
                disabled={submitting}
                placeholder="c7a1e2b3-..."
              />
            </div>

            <label
              htmlFor={mismatchCheckboxId}
              className="flex cursor-pointer items-center gap-2.5 pt-1 font-body text-xs font-semibold text-ink-strong"
            >
              <input
                id={mismatchCheckboxId}
                type="checkbox"
                disabled={submitting}
                checked={ownerMismatch}
                onChange={(e) =>
                  form.setValue('ownerMismatch', e.target.checked, { shouldDirty: true })
                }
                className="size-4 rounded border-neutral-100 accent-primary-500 focus-visible:outline-2 focus-visible:outline-primary-500"
              />
              <span>Only hold responses flagged with owner mismatch</span>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-neutral-25 pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="white"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting} disabled={submitting}>
              {submitting ? 'Sending for approval…' : 'Send hold for approval'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
