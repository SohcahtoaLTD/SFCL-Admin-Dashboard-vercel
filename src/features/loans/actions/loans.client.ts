'use client';

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { COLLECTION_PAGE_SIZE, collectPages, type CollectedRows } from '@/lib/collect-pages';
import {
  buildLoanQueryString,
  buildStatementRequestsQueryString,
  mapLoanDto,
  parseIssuedLoanDocumentsResponse,
  parseLoanDetailResponse,
  parseLoansReportResponse,
  parseLoansResponse,
  parseLoanStatementRequestsResponse,
  parsePresignLoanDocumentResponse,
  parseStatementRequestsResponse,
  parseUploadLoanDocumentResponse,
} from '../mappers';
import type {
  AttachLoanDocumentRequest,
  IssuedLoanDocument,
  Loan,
  LoanDto,
  LoanListParams,
  LoanStatementRequest,
  LoanSummary,
  PaginatedLoans,
  PaginatedStatementRequests,
  PresignLoanDocumentRequest,
  PresignLoanDocumentResponse,
  StatementRequestsParams,
  UpdateLoanStatusRequest,
  UploadLoanDocumentResponse,
} from '../types/loan';

const BFF_LOANS_PATH = '/api/authenticated/api/loans';
const BFF_LOANS_REPORT_PATH = '/api/authenticated/api/user/admin/reports/loans';
const BFF_STATEMENT_REQUESTS_PATH = '/api/authenticated/api/loans/admin/statement-requests';
const BFF_DOCUMENTS_PRESIGN_PATH = '/api/authenticated/api/loans/documents/presign';
const BFF_DOCUMENTS_UPLOAD_PATH = '/api/authenticated/api/loans/documents/upload';

function safeClientErrorMessage(status: number, resource: string): string {
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return `You do not have permission to view ${resource}.`;
  return `Unable to load ${resource}. Please try again.`;
}

/**
 * Fetches admin loans summary (category cards & tab counts) from `GET /api/user/admin/reports/loans`.
 */
export async function fetchLoansSummaryClient(signal?: AbortSignal): Promise<LoanSummary> {
  const response = await fetch(BFF_LOANS_REPORT_PATH, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'loans summary'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  return parseLoansReportResponse(payload);
}

/**
 * Fetches paginated loans from the Next.js BFF proxy so the HttpOnly
 * admin session token never leaves the server.
 */
export async function fetchLoansClient(
  params: LoanListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedLoans> {
  const query = buildLoanQueryString(params);
  const response = await fetch(`${BFF_LOANS_PATH}?${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, 'loans'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load loans. Please try again.');
  }

  return parseLoansResponse(payload, params.page, params.per_page);
}

/**
 * Fetches the pages of loans matching server-side filters (`category`, `status`)
 * so client-side search operates across the matching dataset. Stops after
 * `MAX_COLLECTION_PAGES` pages and says so with `truncated`.
 */
export async function fetchAllLoansClient(
  params: Omit<LoanListParams, 'page' | 'per_page'> = {},
  signal?: AbortSignal,
): Promise<CollectedRows<Loan>> {
  return collectPages(
    async (page) => {
      const result = await fetchLoansClient({ ...params, page, per_page: COLLECTION_PAGE_SIZE }, signal);
      return { items: result.data, lastPage: result.meta.lastPage };
    },
    { signal },
  );
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: unknown } | null;
    if (payload && typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message.trim();
    }
    if (payload && Array.isArray(payload.message) && typeof payload.message[0] === 'string') {
      return payload.message[0];
    }
  } catch {
    // Ignore non-JSON error bodies and return the fallback message.
  }
  return fallback;
}

/**
 * Updates a loan application's status via the Next.js BFF proxy (`PATCH /api/loans/:id/status`).
 */
export async function updateLoanStatusClient(
  loanId: string,
  request: UpdateLoanStatusRequest,
  signal?: AbortSignal,
): Promise<Loan | null> {
  const reason = request.reason?.trim();
  const body: UpdateLoanStatusRequest = {
    status: request.status,
    ...(reason ? { reason } : {}),
  };

  const response = await fetch(`${BFF_LOANS_PATH}/${encodeURIComponent(loanId)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) {
      notifyAuthenticationFailure();
      throw new Error('Your session has expired. Please sign in again.');
    }
    if (response.status === 403) {
      throw new Error(
        await readErrorMessage(response, 'You do not have permission to perform this loan status update.'),
      );
    }
    throw new Error(await readErrorMessage(response, 'Unable to update loan status. Please try again.'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }

  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'id' in data && 'status' in data) {
      return mapLoanDto(data as LoanDto);
    }
  }

  return null;
}

async function fetchBffGet(url: string, resource: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationFailure();
    throw new Error(safeClientErrorMessage(response.status, resource));
  }

  try {
    return await response.json();
  } catch {
    throw new Error(`Unable to load ${resource}. Please try again.`);
  }
}

async function fetchBffPost(
  url: string,
  body: unknown,
  fallbackError: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) {
      notifyAuthenticationFailure();
      throw new Error('Your session has expired. Please sign in again.');
    }
    throw new Error(await readErrorMessage(response, fallbackError));
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Fetches a single loan application by ID (`GET /api/loans/:id`). */
export async function fetchLoanByIdClient(loanId: string, signal?: AbortSignal): Promise<Loan> {
  const payload = await fetchBffGet(
    `${BFF_LOANS_PATH}/${encodeURIComponent(loanId)}`,
    'loan details',
    signal,
  );
  return parseLoanDetailResponse(payload);
}

/** Fetches the admin statement requests queue (`GET /api/loans/admin/statement-requests`). */
export async function fetchStatementRequestsClient(
  params: StatementRequestsParams = {},
  signal?: AbortSignal,
): Promise<PaginatedStatementRequests> {
  const query = buildStatementRequestsQueryString(params);
  const payload = await fetchBffGet(
    `${BFF_STATEMENT_REQUESTS_PATH}?${query}`,
    'statement requests',
    signal,
  );
  return parseStatementRequestsResponse(payload, params.page, params.per_page);
}

/**
 * Fetches the pages of statement requests for a given status so client-side
 * search operates across the queue rather than a single server page. Stops after
 * `MAX_COLLECTION_PAGES` pages and says so with `truncated`.
 */
export async function fetchAllStatementRequestsClient(
  status: StatementRequestsParams['status'],
  signal?: AbortSignal,
): Promise<CollectedRows<LoanStatementRequest>> {
  return collectPages(
    async (page) => {
      const result = await fetchStatementRequestsClient(
        { status, page, per_page: COLLECTION_PAGE_SIZE },
        signal,
      );
      return { items: result.data, lastPage: result.meta.lastPage };
    },
    { signal },
  );
}

/** Fetches statement requests for a single loan (`GET /api/loans/:id/statement-requests`). */
export async function fetchLoanStatementRequestsClient(
  loanId: string,
  signal?: AbortSignal,
): Promise<LoanStatementRequest[]> {
  const payload = await fetchBffGet(
    `${BFF_LOANS_PATH}/${encodeURIComponent(loanId)}/statement-requests`,
    'loan statement requests',
    signal,
  );
  return parseLoanStatementRequestsResponse(payload);
}

/** Fetches issued documents (`STATEMENT` / `OFFER_LETTER`) with presigned download URLs (`GET /api/loans/:id/issued-documents`). */
export async function fetchIssuedLoanDocumentsClient(
  loanId: string,
  signal?: AbortSignal,
): Promise<IssuedLoanDocument[]> {
  const payload = await fetchBffGet(
    `${BFF_LOANS_PATH}/${encodeURIComponent(loanId)}/issued-documents`,
    'issued loan documents',
    signal,
  );
  return parseIssuedLoanDocumentsResponse(payload);
}

/** Uploads a loan document directly via multipart/form-data (`POST /api/loans/documents/upload`). */
export async function uploadLoanDocumentClient(
  file: File,
  documentType = 'SUPPORTING_DOCUMENT',
  signal?: AbortSignal,
): Promise<UploadLoanDocumentResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('documentType', documentType);

  const response = await fetch(BFF_DOCUMENTS_UPLOAD_PATH, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: formData,
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) {
      notifyAuthenticationFailure();
      throw new Error('Your session has expired. Please sign in again.');
    }
    throw new Error(await readErrorMessage(response, 'Failed to upload the document file. Please try again.'));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to upload document. Please try again.');
  }

  return parseUploadLoanDocumentResponse(payload);
}

/** Requests a presigned S3 upload URL (`POST /api/loans/documents/presign`). */
export async function presignLoanDocumentClient(
  request: PresignLoanDocumentRequest,
  signal?: AbortSignal,
): Promise<PresignLoanDocumentResponse> {
  const payload = await fetchBffPost(
    BFF_DOCUMENTS_PRESIGN_PATH,
    request,
    'Unable to prepare document upload. Please try again.',
    signal,
  );
  return parsePresignLoanDocumentResponse(payload);
}

/** Uploads a file directly to the presigned S3 URL (`PUT`). */
export async function uploadFileToPresignedUrl(
  presignedUrl: string,
  file: File,
  mimeType: string,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(presignedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType || file.type || 'application/pdf' },
    body: file,
    signal,
  });

  if (!response.ok) {
    throw new Error('Failed to upload the document file. Please try again.');
  }
}

/** Attaches / issues an uploaded document to a loan (`POST /api/loans/:id/issued-documents`). */
export async function attachLoanDocumentClient(
  loanId: string,
  request: AttachLoanDocumentRequest,
  signal?: AbortSignal,
): Promise<void> {
  const trimmedNote = request.note?.trim();
  await fetchBffPost(
    `${BFF_LOANS_PATH}/${encodeURIComponent(loanId)}/issued-documents`,
    {
      documentType: request.documentType,
      key: request.key,
      fileName: request.fileName,
      ...(trimmedNote ? { note: trimmedNote } : {}),
      ...(request.statementRequestId ? { statementRequestId: request.statementRequestId } : {}),
    },
    'Unable to issue document to this loan. Please try again.',
    signal,
  );
}
