'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  attachLoanDocumentClient,
  fetchIssuedLoanDocumentsClient,
  fetchLoanStatementRequestsClient,
  uploadLoanDocumentClient,
} from '../actions/loans.client';
import type {
  IssuedLoanDocument,
  IssuedLoanDocumentType,
  LoanStatementRequest,
} from '../types/loan';

export interface UseLoanDocumentsOptions {
  loanId: string | null;
  isLiveApi?: boolean;
  initialOpenRequest?: LoanStatementRequest | null;
}

/**
 * Loads issued documents and open statement requests for a loan, and handles
 * the direct upload -> attach workflow.
 */
export function useLoanDocuments({
  loanId,
  isLiveApi = false,
  initialOpenRequest = null,
}: UseLoanDocumentsOptions) {
  const [uploadingType, setUploadingType] = useState<IssuedLoanDocumentType | null>(null);
  const [nonce, setNonce] = useState(0);

  const requestKey = loanId && isLiveApi ? `${loanId}:${nonce}` : null;
  const [resolved, setResolved] = useState<{
    key: string;
    documents: IssuedLoanDocument[];
    requests: LoanStatementRequest[];
    error: string | null;
  }>({
    key: '',
    documents: [],
    requests: [],
    error: null,
  });

  const refresh = useCallback(() => {
    setNonce((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!loanId || !isLiveApi || !requestKey) return;

    const controller = new AbortController();
    const activeKey = requestKey;

    Promise.all([
      fetchIssuedLoanDocumentsClient(loanId, controller.signal),
      fetchLoanStatementRequestsClient(loanId, controller.signal).catch(() => [] as LoanStatementRequest[]),
    ])
      .then(([issuedDocs, requests]) => {
        setResolved({
          key: activeKey,
          documents: issuedDocs,
          requests,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResolved({
          key: activeKey,
          documents: [],
          requests: [],
          error: err instanceof Error ? err.message : 'Unable to load loan documents.',
        });
      });

    return () => controller.abort();
  }, [loanId, isLiveApi, requestKey]);

  const isLoading = requestKey !== null && resolved.key !== requestKey;
  const documents = useMemo(
    () => (requestKey !== null && resolved.key === requestKey ? resolved.documents : []),
    [requestKey, resolved],
  );
  const loanRequests = useMemo(
    () => (requestKey !== null && resolved.key === requestKey ? resolved.requests : []),
    [requestKey, resolved],
  );
  const error = requestKey !== null && resolved.key === requestKey ? resolved.error : null;

  const latestByType = useMemo(() => {
    const map: Partial<Record<IssuedLoanDocumentType, IssuedLoanDocument>> = {};
    const sorted = [...documents].sort(
      (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
    );
    for (const doc of sorted) {
      if (!map[doc.documentType]) {
        map[doc.documentType] = doc;
      }
    }
    return map;
  }, [documents]);

  const openStatementRequest = useMemo(() => {
    const fromLoan = loanRequests.find((req) => req.status === 'REQUESTED') ?? null;
    if (fromLoan) return fromLoan;
    if (
      initialOpenRequest &&
      initialOpenRequest.loanApplicationId === loanId &&
      initialOpenRequest.status === 'REQUESTED'
    ) {
      return initialOpenRequest;
    }
    return null;
  }, [loanRequests, initialOpenRequest, loanId]);

  const issueDocument = useCallback(
    async (
      documentType: IssuedLoanDocumentType,
      file: File,
      note?: string,
    ): Promise<void> => {
      if (!loanId) return;

      setUploadingType(documentType);
      try {
        const uploaded = await uploadLoanDocumentClient(file, 'SUPPORTING_DOCUMENT');

        await attachLoanDocumentClient(loanId, {
          documentType,
          key: uploaded.documentKey,
          fileName: file.name,
          note,
          ...(documentType === 'STATEMENT' && openStatementRequest
            ? { statementRequestId: openStatementRequest.id }
            : {}),
        });

        refresh();
      } finally {
        setUploadingType(null);
      }
    },
    [loanId, openStatementRequest, refresh],
  );

  const getFreshDownloadUrl = useCallback(
    async (documentType: IssuedLoanDocumentType): Promise<string | null> => {
      if (!loanId || !isLiveApi || !requestKey) return null;
      const freshDocs = await fetchIssuedLoanDocumentsClient(loanId);
      setResolved((prev) => ({
        ...prev,
        key: requestKey,
        documents: freshDocs,
        error: null,
      }));
      const latest = freshDocs
        .filter((doc) => doc.documentType === documentType)
        .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime())[0];
      return latest?.downloadUrl ?? null;
    },
    [loanId, isLiveApi, requestKey],
  );

  return {
    latestByType,
    openStatementRequest,
    isLoading,
    error,
    retry: refresh,
    uploadingType,
    issueDocument,
    getFreshDownloadUrl,
  };
}
