'use client';

import { useEffect, useState } from 'react';
import { fetchLoanByIdClient } from '../actions/loans.client';
import type { LoanApplicationDetails } from '../types/loan';

export interface UseLoanDetailsOptions {
  loanId: string | null;
  initialDetails?: LoanApplicationDetails | null;
  isLiveApi?: boolean;
}

/**
 * Loads full loan application `details` from `GET /api/loans/:id` when a loan
 * row from the paginated list does not include them yet.
 */
export function useLoanDetails({
  loanId,
  initialDetails,
  isLiveApi = false,
}: UseLoanDetailsOptions) {
  const needsFetch = Boolean(loanId && isLiveApi && initialDetails === undefined);
  const [resolved, setResolved] = useState<{
    loanId: string;
    details: LoanApplicationDetails | null;
  }>({
    loanId: '',
    details: null,
  });

  useEffect(() => {
    if (!needsFetch || !loanId) return;

    const controller = new AbortController();
    fetchLoanByIdClient(loanId, controller.signal)
      .then((fullLoan) => {
        setResolved({
          loanId,
          details: fullLoan.details ?? null,
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResolved({
          loanId,
          details: null,
        });
      });

    return () => controller.abort();
  }, [needsFetch, loanId]);

  const details =
    initialDetails !== undefined
      ? initialDetails
      : loanId && resolved.loanId === loanId
        ? resolved.details
        : null;
  const isLoading = needsFetch && resolved.loanId !== loanId;

  return { details, isLoading };
}
