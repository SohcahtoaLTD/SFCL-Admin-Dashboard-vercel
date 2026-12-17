'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchLoanByIdClient } from '../actions/loans.client';
import type { LoanApplicationDetails, LoanApplicationDocument } from '../types/loan';

export interface UseLoanDetailsOptions {
  loanId: string | null;
  initialDetails?: LoanApplicationDetails | null;
  initialApplicationDocuments?: LoanApplicationDocument[];
  initialDocumentLinksExpireAt?: string | null;
  isLiveApi?: boolean;
}

/**
 * Loads full loan application `details` and `requiredLoanApplicationDocument`
 * from `GET /api/loans/:id` when a loan row from the paginated list does not
 * include them yet (or when presigned document links need refreshing).
 */
export function useLoanDetails({
  loanId,
  initialDetails,
  initialApplicationDocuments,
  initialDocumentLinksExpireAt,
  isLiveApi = false,
}: UseLoanDetailsOptions) {
  const [refreshNonce, setRefreshNonce] = useState(0);
  const needsInitialFetch = Boolean(
    loanId &&
      isLiveApi &&
      (initialDetails === undefined || initialApplicationDocuments === undefined),
  );
  const needsFetch = Boolean(loanId && isLiveApi && (needsInitialFetch || refreshNonce > 0));
  const [resolved, setResolved] = useState<{
    loanId: string;
    nonce: number;
    details: LoanApplicationDetails | null;
    applicationDocuments: LoanApplicationDocument[];
    documentLinksExpireAt: string | null;
  }>({
    loanId: '',
    nonce: -1,
    details: null,
    applicationDocuments: [],
    documentLinksExpireAt: null,
  });

  useEffect(() => {
    if (!needsFetch || !loanId) return;

    const controller = new AbortController();
    fetchLoanByIdClient(loanId, controller.signal)
      .then((fullLoan) => {
        setResolved({
          loanId,
          nonce: refreshNonce,
          details: fullLoan.details ?? null,
          applicationDocuments: fullLoan.applicationDocuments ?? [],
          documentLinksExpireAt: fullLoan.documentLinksExpireAt ?? null,
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResolved((prev) => ({
          loanId,
          nonce: refreshNonce,
          details: prev.loanId === loanId ? prev.details : null,
          applicationDocuments: prev.loanId === loanId ? prev.applicationDocuments : [],
          documentLinksExpireAt: prev.loanId === loanId ? prev.documentLinksExpireAt : null,
        }));
      });

    return () => controller.abort();
  }, [needsFetch, loanId, refreshNonce]);

  const refresh = useCallback(async (): Promise<LoanApplicationDocument[] | null> => {
    if (!loanId || !isLiveApi) return null;
    try {
      const fullLoan = await fetchLoanByIdClient(loanId);
      const nextDocs = fullLoan.applicationDocuments ?? [];
      setResolved({
        loanId,
        nonce: refreshNonce,
        details: fullLoan.details ?? null,
        applicationDocuments: nextDocs,
        documentLinksExpireAt: fullLoan.documentLinksExpireAt ?? null,
      });
      return nextDocs;
    } catch {
      setRefreshNonce((value) => value + 1);
      return null;
    }
  }, [loanId, isLiveApi, refreshNonce]);

  const hasResolvedForLoan = Boolean(loanId && resolved.loanId === loanId);
  const details =
    hasResolvedForLoan
      ? resolved.details
      : initialDetails !== undefined
        ? initialDetails
        : null;
  const applicationDocuments =
    hasResolvedForLoan
      ? resolved.applicationDocuments
      : initialApplicationDocuments ?? [];
  const documentLinksExpireAt =
    hasResolvedForLoan
      ? resolved.documentLinksExpireAt
      : initialDocumentLinksExpireAt ?? null;
  const isLoading = needsFetch && (!hasResolvedForLoan || resolved.nonce !== refreshNonce);

  return {
    details,
    applicationDocuments,
    documentLinksExpireAt,
    isLoading,
    refresh,
  };
}
