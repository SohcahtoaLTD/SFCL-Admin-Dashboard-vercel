'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight2 } from 'iconsax-reactjs';
import { AvatarInitials } from '@/components/ui/avatar-initials';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { showSuccessToast } from '@/lib/notify';
import { fetchOpenAccountClosuresClient } from '../actions/account-closures.client';
import type { ClosureViewer } from '../closure-actions';
import {
  formatClosureReference,
  formatClosureStatusLabel,
  formatClosureTimestamp,
} from '../mappers';
import type { AccountClosureCustomer, AccountClosureRecord } from '../types/account-closure';
import { AccountClosureDetail } from './AccountClosureDetail';
import { ClosureMessage } from './ClosureDetailParts';

export interface AccountClosuresModalProps extends ClosureViewer {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialRecords?: AccountClosureRecord[];
  customers?: Record<string, AccountClosureCustomer>;
  onCountChange?: (count: number) => void;
}

function loadErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Unable to load account deletion requests.';
}

export function AccountClosuresModal({
  open,
  onOpenChange,
  initialRecords,
  customers = {},
  onCountChange,
  ...viewer
}: AccountClosuresModalProps) {
  const [records, setRecords] = useState<AccountClosureRecord[]>(initialRecords ?? []);
  const [loading, setLoading] = useState(initialRecords === undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const updateRecords = useCallback(
    (next: AccountClosureRecord[]) => {
      setRecords(next);
      onCountChange?.(next.length);
    },
    [onCountChange],
  );

  const retryController = useRef<AbortController | null>(null);

  async function retryLoad() {
    retryController.current?.abort();
    const controller = new AbortController();
    retryController.current = controller;
    setLoading(true);
    setLoadError(null);
    try {
      updateRecords(await fetchOpenAccountClosuresClient(controller.signal));
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(loadErrorMessage(error));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  // Refresh the queue each time the modal opens; the server-rendered list shows meanwhile.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetchOpenAccountClosuresClient(controller.signal)
      .then((next) => {
        updateRecords(next);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(loadErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, updateRecords]);

  function handleOpenChange(nextOpen: boolean) {
    if (busy) return;
    if (!nextOpen) {
      retryController.current?.abort();
      setSelectedId(null);
    }
    onOpenChange(nextOpen);
  }

  const selected = selectedId ? records.find((record) => record.id === selectedId) : undefined;
  const toReview = records.filter((record) => record.status === 'PENDING').length;
  const toApprove = records.length - toReview;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="details"
        showCloseButton={!busy && !selected}
        className="flex flex-col gap-0 bg-cream sm:max-w-[647px]"
      >
        {selected ? (
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
            <AccountClosureDetail
              key={selected.id}
              initialRecord={selected}
              customer={customers[selected.userId]}
              viewer={viewer}
              onBack={() => setSelectedId(null)}
              onNavigateAway={() => handleOpenChange(false)}
              onBusyChange={setBusy}
              onRecordChange={(updated) =>
                updateRecords(
                  records.map((record) => (record.id === updated.id ? updated : record)),
                )
              }
              onClosed={(closed) =>
                updateRecords(records.filter((record) => record.id !== closed.id))
              }
              onDecided={(decided, message) => {
                updateRecords(records.filter((record) => record.id !== decided.id));
                setSelectedId(null);
                showSuccessToast(message);
                onOpenChange(false);
              }}
            />
          </div>
        ) : (
          <>
            <div className="shrink-0 px-5 pt-5 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pb-4">
              <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
                Account deletion requests
              </DialogTitle>
              <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
                {records.length > 0
                  ? `${toReview} to review, ${toApprove} to approve. Closing takes two admins: one recommends, another approves.`
                  : 'Customers who want to close their account.'}
              </DialogDescription>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
              {loading && records.length === 0 ? (
                <div className="flex flex-col gap-4 py-2" aria-label="Loading requests">
                  {Array.from({ length: 3 }, (_, index) => (
                    <Skeleton key={index} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : loadError && records.length === 0 ? (
                <ErrorState
                  size="sm"
                  heading="Unable to load requests"
                  description={loadError}
                  onRetry={() => void retryLoad()}
                  className="min-h-[180px] px-5 py-8"
                />
              ) : records.length === 0 ? (
                <EmptyState
                  size="sm"
                  illustration={
                    <EmptyStateIllustration variant="transactions" className="max-w-44" />
                  }
                  heading="All caught up"
                  description="New account deletion requests will appear here."
                  className="min-h-[180px] px-5 py-8"
                />
              ) : (
                <>
                  {loadError ? (
                    <div className="mb-3">
                      <ClosureMessage tone="error">
                        Couldn&apos;t refresh the list, so it may be out of date. {loadError}
                      </ClosureMessage>
                    </div>
                  ) : null}
                  <ul className="flex flex-col divide-y divide-neutral-50">
                    {records.map((record) => {
                      const customer = customers[record.userId];
                      const name =
                        customer?.name && customer.name !== 'N/A'
                          ? customer.name
                          : `Customer · ${record.userId.slice(0, 8)}`;
                      return (
                        <li key={record.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(record.id);
                            }}
                            className="group flex w-full items-center gap-3 rounded-xl px-2 py-3.5 text-left transition-colors hover:bg-neutral-25 focus-visible:bg-neutral-25 focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:outline-none"
                          >
                            <AvatarInitials
                              name={customer?.name && customer.name !== 'N/A' ? customer.name : 'C'}
                              size="sm"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-body text-sm font-bold text-ink-strong">
                                {name}
                              </span>
                              <span className="block truncate font-body text-xs text-neutral-400">
                                {formatClosureReference(record.id)} ·{' '}
                                {formatClosureTimestamp(record.createdAt)}
                                {record.reason ? ` · ${record.reason}` : ''}
                              </span>
                            </span>
                            <StatusBadge tone={record.status === 'PENDING' ? 'warning' : 'info'}>
                              {formatClosureStatusLabel(record.status)}
                            </StatusBadge>
                            <ArrowRight2
                              variant="Linear"
                              className="size-4 shrink-0 text-neutral-400"
                              aria-hidden="true"
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
