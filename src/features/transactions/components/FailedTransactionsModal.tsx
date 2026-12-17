'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'iconsax-reactjs';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DirectionBadge } from '@/components/ui/direction-badge';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { fetchTransactionsClient } from '../actions/transactions.client';
import { parseTransactionsReportResponse } from '../mappers';
import type { PaginatedTransactions, Transaction } from '../types/transaction';
import {
  formatCompactNaira,
  formatDisplayDate,
  formatSignedAmount,
  getTransactionCustomerDisplay,
} from '../utils';
import { TransactionDetailSheet } from './TransactionDetailSheet';

export interface FailedTransactionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  failedCount?: number | null;
}

const MODAL_PER_PAGE = 10;

interface FailedTransactionsFetchState {
  key: string;
  data: PaginatedTransactions | null;
  reportSummary: { failedCount: number; failedAmount: number } | null;
  error: string | null;
}

async function fetchFailedSummaryAndRows(
  targetPage: number,
  knownCount: number | null | undefined,
  signal?: AbortSignal,
): Promise<Omit<FailedTransactionsFetchState, 'key'>> {
  let summary: { failedCount: number; failedAmount: number } | null = null;
  const reportRes = await fetch('/api/authenticated/api/user/admin/reports/transactions', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (reportRes.status === 401) {
    notifyAuthenticationFailure();
    throw new Error('Unable to load failed transactions. Please try again.');
  }

  if (reportRes.ok) {
    const reportPayload: unknown = await reportRes.json();
    const parsed = parseTransactionsReportResponse(reportPayload);
    summary = { failedCount: parsed.failedCount, failedAmount: parsed.failedAmount };
  }

  const effectiveCount = summary?.failedCount ?? knownCount ?? 0;
  if (effectiveCount === 0) {
    return {
      data: {
        data: [],
        meta: { total: 0, page: 1, last_page: 1, per_page: MODAL_PER_PAGE },
      },
      reportSummary: summary ?? { failedCount: 0, failedAmount: 0 },
      error: null,
    };
  }

  try {
    const rows = await fetchTransactionsClient(
      {
        transaction_status: 'FAILED',
        page: targetPage,
        per_page: MODAL_PER_PAGE,
      },
      signal,
    );
    return { data: rows, reportSummary: summary, error: null };
  } catch {
    // When `/api/transactions/transaction` requires a customer user_id on this gateway,
    // fall back cleanly to the admin failed-transactions summary + investigation links.
    if (summary) {
      return { data: null, reportSummary: summary, error: null };
    }
    throw new Error('Unable to load failed transactions. Please try again.');
  }
}

export function FailedTransactionsModal({
  open,
  onOpenChange,
  failedCount = null,
}: FailedTransactionsModalProps) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState<FailedTransactionsFetchState>({
    key: '',
    data: null,
    reportSummary: null,
    error: null,
  });
  const [retrying, setRetrying] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);

  const requestKey = open ? `${page}:${failedCount ?? 'unknown'}` : '';

  const handleRetry = useCallback(async () => {
    const targetKey = `${page}:${failedCount ?? 'unknown'}`;
    setRetrying(true);
    try {
      const next = await fetchFailedSummaryAndRows(page, failedCount);
      setState({ key: targetKey, ...next });
    } catch (err) {
      setState({
        key: targetKey,
        data: null,
        reportSummary: null,
        error: err instanceof Error ? err.message : 'Unable to load failed transactions.',
      });
    } finally {
      setRetrying(false);
    }
  }, [failedCount, page]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let active = true;
    const targetKey = `${page}:${failedCount ?? 'unknown'}`;

    void fetchFailedSummaryAndRows(page, failedCount, controller.signal)
      .then((next) => {
        if (!active) return;
        setState({ key: targetKey, ...next });
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setState({
          key: targetKey,
          data: null,
          reportSummary: null,
          error: err instanceof Error ? err.message : 'Unable to load failed transactions.',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [failedCount, open, page]);

  const loading = (open && state.key !== requestKey) || retrying;
  const items = state.data?.data ?? [];
  const resolvedCount =
    state.data?.meta.total ?? state.reportSummary?.failedCount ?? failedCount ?? 0;
  const pageCount = Math.max(1, state.data?.meta.last_page ?? 1);
  const startItem = resolvedCount === 0 ? 0 : (page - 1) * MODAL_PER_PAGE + 1;
  const endItem =
    resolvedCount === 0 ? 0 : Math.min(startItem + items.length - 1, resolvedCount);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setPage(1);
          }
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent
          size="details"
          className="flex flex-col gap-0 bg-cream sm:max-w-[680px]"
        >
          <div className="shrink-0 px-5 pt-5 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pb-4">
            <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
              Failed transactions
            </DialogTitle>
            <DialogDescription className="mt-1.5 font-body text-xs leading-relaxed text-neutral-400 sm:text-[13px]">
              {resolvedCount > 0
                ? `${resolvedCount.toLocaleString('en-NG')} failed transactions recorded. Check for repeated failures from the same account or recipient.`
                : 'Inspect failed transfers and payments for repeat errors.'}
            </DialogDescription>
          </div>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
            {loading ? (
              <div className="space-y-3.5 py-2" aria-label="Loading failed transactions">
                {Array.from({ length: 3 }, (_, idx) => (
                  <div key={idx} className="flex items-center gap-3 rounded-xl bg-base-white p-3.5">
                    <Skeleton className="size-10 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
            ) : state.error ? (
              <ErrorState
                size="sm"
                heading="Unable to load failed transactions"
                description={state.error}
                onRetry={() => void handleRetry()}
                className="min-h-[190px] px-5 py-8"
              />
            ) : resolvedCount === 0 ? (
              <EmptyState
                size="sm"
                illustration={<EmptyStateIllustration variant="transactions" className="max-w-44" />}
                heading="No failed transactions"
                description="There are no failed transactions recorded right now."
                className="min-h-[190px] px-5 py-8"
              />
            ) : items.length === 0 && state.reportSummary ? (
              <div className="space-y-4 rounded-subcard border border-neutral-25 bg-base-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-body text-xs font-semibold text-neutral-400 uppercase">
                      Failed volume
                    </p>
                    <p className="mt-1 font-numeric text-2xl font-bold text-ink-strong tabular-nums">
                      {formatCompactNaira(state.reportSummary.failedAmount)}
                    </p>
                  </div>
                  <StatusBadge tone="error">
                    {state.reportSummary.failedCount.toLocaleString('en-NG')} failed
                  </StatusBadge>
                </div>

                <p className="font-body text-xs leading-relaxed text-neutral-500">
                  Review individual customer transaction tabs or inspect failed gateway requests in
                  the Audit Trail to check for repeat failures.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/audit-trail?service=transactions-service"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary-500 px-4 py-2 font-body text-xs font-bold text-base-white transition-colors hover:bg-primary-600"
                  >
                    <span>Inspect in Audit Trail</span>
                    <ArrowRight size={14} variant="Linear" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/customers"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-50 bg-cream px-4 py-2 font-body text-xs font-bold text-ink-strong transition-colors hover:bg-cream-dark"
                  >
                    <span>Browse customer accounts</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <ul className="flex flex-col gap-2.5">
                  {items.map((txn) => {
                    const customerDisplay = getTransactionCustomerDisplay(txn);
                    return (
                      <li key={txn.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTxn(txn)}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-25 bg-base-white p-3.5 text-left transition-colors hover:bg-neutral-25/50 focus-visible:outline-2 focus-visible:outline-primary-500"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <DirectionBadge
                              direction={txn.direction}
                              iconSize={18}
                              className="size-10 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-body text-sm font-bold text-ink-strong">
                                {customerDisplay.name}
                              </p>
                              <p className="truncate font-mono text-xs text-neutral-400">
                                {txn.reference} · {formatDisplayDate(txn.date)}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <p className="font-numeric text-sm font-bold text-ink-strong tabular-nums">
                              {formatSignedAmount(txn)}
                            </p>
                            <StatusBadge tone="error">Failed</StatusBadge>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {pageCount > 1 ? (
                  <div className="border-t border-neutral-25 pt-3">
                    <Pagination
                      page={page}
                      pageCount={pageCount}
                      onPageChange={setPage}
                      summary={`Showing ${startItem}–${endItem} of ${resolvedCount.toLocaleString('en-NG')}`}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <TransactionDetailSheet
        transaction={selectedTxn}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedTxn(null);
        }}
      />
    </>
  );
}
