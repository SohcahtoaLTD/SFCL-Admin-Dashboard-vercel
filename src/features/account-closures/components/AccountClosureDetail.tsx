'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Add, ArrowLeft } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import {
  AccountClosureActionError,
  approveAccountClosureClient,
  declineAccountClosureClient,
  fetchAccountClosureClient,
  recommendAccountClosureClient,
} from '../actions/account-closures.client';
import { getClosureActions, type ClosureViewer } from '../closure-actions';
import {
  buildClosureTimeline,
  formatClosureReference,
  formatClosureStatusLabel,
  getDisplayedChecks,
} from '../mappers';
import type {
  AccountClosureCustomer,
  AccountClosureRecord,
  AccountClosureStatus,
} from '../types/account-closure';
import {
  ClosureChecks,
  ClosureCustomerCard,
  ClosureMessage,
  ClosureNotice,
  ClosureTimeline,
} from './ClosureDetailParts';
import { ClosureNoteForm } from './ClosureNoteForm';
import { DeclineClosureForm } from './DeclineClosureForm';

type Pane = 'overview' | 'recommend' | 'approve' | 'decline' | 'closed';

const STATUS_TONE: Record<AccountClosureStatus, StatusTone> = {
  PENDING: 'warning',
  RECOMMENDED: 'info',
  APPROVED: 'neutral',
  DECLINED: 'error',
};

function CloseDialogButton({ disabled }: { disabled: boolean }) {
  return (
    <DialogClose asChild>
      <button
        type="button"
        disabled={disabled}
        className="ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-neutral-25/60 text-neutral-400 transition-colors hover:bg-neutral-50 hover:text-ink-strong focus-visible:outline-3 focus-visible:outline-primary-500 disabled:opacity-50"
      >
        <Add variant="Linear" className="size-6 rotate-45" aria-hidden="true" />
        <span className="sr-only">Close</span>
      </button>
    </DialogClose>
  );
}

export interface AccountClosureDetailProps {
  initialRecord: AccountClosureRecord;
  customer?: AccountClosureCustomer;
  viewer: ClosureViewer;
  onBack: () => void;
  onNavigateAway: () => void;
  onBusyChange: (busy: boolean) => void;
  /** Called with the updated record after a recommend. */
  onRecordChange: (record: AccountClosureRecord) => void;
  /** Called as soon as an approval succeeds, before the admin leaves the success pane. */
  onClosed: (record: AccountClosureRecord) => void;
  /** Called when a request leaves the queue (approved or declined). */
  onDecided: (record: AccountClosureRecord, message: string) => void;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function AccountClosureDetail({
  initialRecord,
  customer,
  viewer,
  onBack,
  onNavigateAway,
  onBusyChange,
  onRecordChange,
  onClosed,
  onDecided,
}: AccountClosureDetailProps) {
  const [record, setRecord] = useState(initialRecord);
  const [checksLoading, setChecksLoading] = useState(true);
  const [checksError, setChecksError] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>('overview');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reference = formatClosureReference(record.id);
  const rootRef = useRef<HTMLDivElement>(null);
  const isFirstPane = useRef(true);

  // Move focus to the new heading whenever the view changes, so keyboard and
  // screen-reader users aren't left on a button that no longer exists.
  useEffect(() => {
    if (isFirstPane.current) {
      isFirstPane.current = false;
      return;
    }
    const target =
      pane === 'recommend' || pane === 'approve'
        ? rootRef.current?.querySelector<HTMLElement>('textarea')
        : rootRef.current?.querySelector<HTMLElement>('h2');
    if (target && target.tagName === 'H2') target.tabIndex = -1;
    target?.focus();
  }, [pane]);

  const loadDetail = useCallback(async () => {
    setChecksLoading(true);
    setChecksError(null);
    try {
      setRecord(await fetchAccountClosureClient(initialRecord.id));
    } catch (error) {
      setChecksError(errorMessage(error, 'Unable to run the closure checks.'));
    } finally {
      setChecksLoading(false);
    }
  }, [initialRecord.id]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAccountClosureClient(initialRecord.id, controller.signal)
      .then(setRecord)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setChecksError(errorMessage(error, 'Unable to run the closure checks.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecksLoading(false);
      });
    return () => controller.abort();
  }, [initialRecord.id]);

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  async function runAction(
    action: () => Promise<AccountClosureRecord>,
    fallback: string,
    onSuccess: (updated: AccountClosureRecord) => void,
  ) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      onSuccess(await action());
    } catch (error) {
      const message = errorMessage(error, fallback);
      setActionError(message);
      if (error instanceof AccountClosureActionError && error.status === 409) {
        // The request or the customer changed since this was opened. The backend
        // says "… Decline this request." when the customer is no longer closable.
        if (/decline this request/i.test(message)) {
          setPane('decline');
        } else {
          setPane('overview');
        }
        void loadDetail();
      }
    } finally {
      setBusy(false);
    }
  }

  const actions = getClosureActions(record, viewer);
  const checks = getDisplayedChecks(record);
  const checksAreLive = record.checksNow !== null;
  const balanceUnreachable = checks.some(
    (check) => !check.ok && /could not be reached/i.test(check.detail),
  );
  const primaryEnabled = actions.primaryEnabled && !checksLoading && !checksError;

  if (pane === 'closed') {
    return (
      <div ref={rootRef} className="flex flex-col gap-6 px-5 pt-5 pb-6 sm:px-6 sm:pt-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display text-2xl leading-[130%] font-extrabold tracking-[-0.24px] text-ink-strong focus:outline-none">
              Account closed
            </DialogTitle>
            <DialogDescription className="mt-1 font-body text-sm text-neutral-400">
              {reference} · The customer is signed out and has been emailed.
            </DialogDescription>
          </div>
          <CloseDialogButton disabled={false} />
        </div>
        <ClosureMessage tone="warning">
          {record.reminder ??
            'The account is closed here. Operations must also close it in BankOne.'}
        </ClosureMessage>
        <Button
          type="button"
          variant="dark"
          onClick={() => onDecided(record, `${reference} approved. The account is closed.`)}
          className="rounded-full font-bold"
        >
          Done
        </Button>
      </div>
    );
  }

  if (pane === 'decline') {
    return (
      <div ref={rootRef} className="flex flex-col gap-6 px-5 pt-5 pb-6 sm:px-6 sm:pt-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display text-2xl leading-[130%] font-extrabold tracking-[-0.24px] text-ink-strong focus:outline-none">
              Decline {reference}?
            </DialogTitle>
            <DialogDescription className="mt-1 font-body text-sm text-neutral-400">
              The account stays open. We email the customer so they know what to sort out.
            </DialogDescription>
          </div>
          <CloseDialogButton disabled={busy} />
        </div>
        {actionError ? <ClosureMessage tone="error">{actionError}</ClosureMessage> : null}
        <ClosureCustomerCard
          userId={record.userId}
          customer={customer}
          reason={record.reason}
          onNavigate={onNavigateAway}
        />
        <DeclineClosureForm
          busy={busy}
          onCancel={() => {
            setActionError(null);
            setPane('overview');
          }}
          onSubmit={(note) =>
            void runAction(
              () => declineAccountClosureClient(record.id, note),
              'Unable to decline this request.',
              (updated) =>
                onDecided(updated, `${reference} declined. The customer can sign in again.`),
            )
          }
        />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="flex flex-col px-5 pt-5 pb-5 sm:px-6 sm:pt-6">
      <div className="flex items-center">
        <button
          type="button"
          onClick={onBack}
          // A note form has its own Back button; leaving from here would lose the note.
          disabled={busy || pane !== 'overview'}
          aria-label="Back to all requests"
          className="back-button size-11 shrink-0 disabled:opacity-50"
        >
          <ArrowLeft variant="Linear" className="size-5" aria-hidden="true" />
        </button>
        <CloseDialogButton disabled={busy} />
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <DialogTitle className="font-display text-2xl leading-[130%] font-extrabold tracking-[-0.24px] text-ink-strong focus:outline-none">
            Account deletion request
          </DialogTitle>
          <StatusBadge tone={STATUS_TONE[record.status]}>
            {formatClosureStatusLabel(record.status)}
          </StatusBadge>
        </div>
        <DialogDescription className="mt-0.5 font-body text-[15px] leading-[150%] text-neutral-400">
          {reference}
        </DialogDescription>
      </div>

      <div aria-live="polite" className="mt-6 empty:hidden">
        {notice ? <ClosureMessage tone="success">{notice}</ClosureMessage> : null}
      </div>
      {actionError ? (
        <div className="mt-6">
          <ClosureMessage tone="error">{actionError}</ClosureMessage>
        </div>
      ) : null}

      <div className="mt-11" />
      <ClosureCustomerCard
        userId={record.userId}
        customer={customer}
        reason={record.reason}
        onNavigate={onNavigateAway}
      />

      <div className="mt-8">
        <ClosureTimeline steps={buildClosureTimeline(record)} />
      </div>

      {record.recommendNote ? (
        <div className="mt-6">
          <p className="font-body text-xs font-bold tracking-wide text-neutral-400 uppercase">
            Reviewer&apos;s note
          </p>
          <p className="mt-1 font-body text-sm break-words whitespace-pre-line text-neutral-600">
            {record.recommendNote}
          </p>
        </div>
      ) : null}

      <div className="mt-9 flex flex-col gap-2">
        <ClosureChecks checks={checks} loading={checksLoading} live={checksAreLive} />
        {checksError ? <ClosureMessage tone="error">{checksError}</ClosureMessage> : null}
        {(checksError || balanceUnreachable) && !checksLoading ? (
          <Button
            type="button"
            variant="white"
            size="sm"
            onClick={() => void loadDetail()}
            className="self-start rounded-full font-bold"
          >
            Run checks again
          </Button>
        ) : null}
      </div>

      <div className="mt-7" />
      <ClosureNotice>
        Closing signs the customer out everywhere and stops them signing in. Nothing is deleted:
        their records are kept, as the law requires. This can&apos;t be undone from here.
      </ClosureNotice>

      <div className="mt-10" />
      {pane === 'recommend' || pane === 'approve' ? (
        <ClosureNoteForm
          mode={pane}
          busy={busy}
          onCancel={() => {
            setActionError(null);
            setPane('overview');
          }}
          onSubmit={(note) =>
            pane === 'recommend'
              ? void runAction(
                  () => recommendAccountClosureClient(record.id, note),
                  'Unable to recommend this request.',
                  (updated) => {
                    setRecord(updated);
                    setPane('overview');
                    setNotice('Recommended. A different admin needs to approve it.');
                    onRecordChange(updated);
                  },
                )
              : void runAction(
                  () => approveAccountClosureClient(record.id, note),
                  'Unable to approve this request.',
                  (updated) => {
                    setRecord(updated);
                    setPane('closed');
                    onClosed(updated);
                  },
                )
          }
        />
      ) : actions.canDecline || actions.primary ? (
        <div className="flex flex-col gap-2">
          {actions.hint ? (
            <p className="font-body text-sm text-neutral-500">{actions.hint}</p>
          ) : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-[18px]">
            {actions.canDecline ? (
              <Button
                type="button"
                variant="white"
                onClick={() => {
                  setActionError(null);
                  setPane('decline');
                }}
                className="h-[50px] rounded-full text-base font-bold sm:w-[136px]"
              >
                Decline
              </Button>
            ) : null}
            {actions.primary ? (
              <Button
                type="button"
                variant="destructive"
                disabled={!primaryEnabled}
                onClick={() => {
                  setActionError(null);
                  setPane(actions.primary === 'recommend' ? 'recommend' : 'approve');
                }}
                className="h-[50px] flex-1 rounded-full text-base font-bold"
              >
                {actions.primary === 'recommend'
                  ? 'Recommend for approval'
                  : 'Approve and close account'}
              </Button>
            ) : null}
          </div>
        </div>
      ) : actions.hint ? (
        <p className="font-body text-sm text-neutral-500">{actions.hint}</p>
      ) : null}
    </div>
  );
}
