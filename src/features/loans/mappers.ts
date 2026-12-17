import { toApiLoanStatus } from './state-machine';
import type {
  ApiLoanCategory,
  ApiLoanStatus,
  IssuedLoanDocument,
  IssuedLoanDocumentDto,
  LeaseApplicantType,
  Loan,
  LoanApplicationDetails,
  LoanApplicationDocument,
  LoanBusinessDetails,
  LoanCategorySummary,
  LoanDetailsKind,
  LoanDto,
  LoanEmploymentDetails,
  LoanListParams,
  LoanOtherIncomeDetails,
  LoanPaginationMeta,
  LoanStatementRequest,
  LoanStatementRequestDto,
  LoanStatus,
  LoanSummary,
  PaginatedLoans,
  PaginatedStatementRequests,
  PresignLoanDocumentResponse,
  StatementRequestsParams,
  StatementRequestStatus,
  UploadLoanDocumentResponse,
} from './types/loan';

export const DEFAULT_LOANS_PER_PAGE = 15;
const MAX_LOANS_PER_PAGE = 100;

export const API_LOAN_CATEGORIES: readonly ApiLoanCategory[] = [
  'BUSINESS',
  'PERSONAL',
  'LEASE',
  'PUBLIC_SECTOR',
];

export const API_LOAN_STATUSES: readonly ApiLoanStatus[] = [
  'INITIALIZED',
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'DISBURSED',
  'CLOSED',
  'DEFAULTED',
  'WITHDRAWN',
];

const API_CATEGORY_SET = new Set<string>(API_LOAN_CATEGORIES);
const API_STATUS_SET = new Set<string>(API_LOAN_STATUSES);
const IN_REVIEW_API_STATUSES = new Set<ApiLoanStatus>(['PENDING', 'UNDER_REVIEW']);

const CATEGORY_LABEL: Record<ApiLoanCategory, string> = {
  BUSINESS: 'SMEs / Businesses',
  PERSONAL: 'Personal Loans',
  LEASE: 'Lease',
  PUBLIC_SECTOR: 'Public Sector',
};

const API_TO_UI_STATUS: Record<ApiLoanStatus, LoanStatus> = {
  INITIALIZED: 'initialized',
  PENDING: 'pending',
  UNDER_REVIEW: 'under-review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  DISBURSED: 'disbursed',
  CLOSED: 'closed',
  DEFAULTED: 'defaulted',
  WITHDRAWN: 'withdrawn',
};

export function formatLoanCategoryLabel(category: ApiLoanCategory | string): string {
  if (category in CATEGORY_LABEL) {
    return CATEGORY_LABEL[category as ApiLoanCategory];
  }
  return category;
}

export function normalizeLoanStatus(status: ApiLoanStatus | string): LoanStatus {
  const normalized = status.trim().toUpperCase();
  if (normalized in API_TO_UI_STATUS) {
    return API_TO_UI_STATUS[normalized as ApiLoanStatus];
  }
  return 'pending';
}

export function formatLoanTypeLabel(loanType: string): string {
  const trimmed = loanType.trim();
  if (!trimmed) return '—';
  if (!trimmed.includes('_') && trimmed === trimmed.toUpperCase()) return trimmed;
  return trimmed
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatLoanDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toPositiveInt(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readOptionalString(record: Record<string, unknown>, key: string): string | null {
  const val = record[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function readOptionalNumber(record: Record<string, unknown>, key: string): number | null {
  const val = record[key];
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

const VALID_DETAILS_KINDS = new Set<LoanDetailsKind>(['BUSINESS', 'EMPLOYMENT', 'OTHER_INCOME']);
const VALID_APPLICANT_TYPES = new Set<LeaseApplicantType>(['INDIVIDUAL', 'CORPORATE']);

function parseBusinessDetails(raw: unknown): LoanBusinessDetails | null {
  if (!isRecord(raw)) return null;
  return {
    businessName: readOptionalString(raw, 'businessName'),
    rcNumber: readOptionalString(raw, 'rcNumber'),
    businessAddress: readOptionalString(raw, 'businessAddress'),
    dateOfIncorporation: readOptionalString(raw, 'dateOfIncorporation'),
    yearsInOperation: readOptionalString(raw, 'yearsInOperation'),
    monthlyRevenue: readOptionalString(raw, 'monthlyRevenue'),
    repaymentFrequency: readOptionalString(raw, 'repaymentFrequency'),
    averageMonthlyTurnover: readOptionalNumber(raw, 'averageMonthlyTurnover'),
    industrySector: readOptionalString(raw, 'industrySector'),
    businessType: readOptionalString(raw, 'businessType'),
    disbursementMethod: readOptionalString(raw, 'disbursementMethod'),
    existingObligations: readOptionalString(raw, 'existingObligations'),
    tinNumber: readOptionalString(raw, 'tinNumber'),
  };
}

function parseEmploymentDetails(raw: unknown): LoanEmploymentDetails | null {
  if (!isRecord(raw)) return null;
  return {
    employerName: readOptionalString(raw, 'employerName'),
    employerAddress: readOptionalString(raw, 'employerAddress'),
    workEmail: readOptionalString(raw, 'workEmail'),
    jobTitle: readOptionalString(raw, 'jobTitle'),
    employeeNumber: readOptionalString(raw, 'employeeNumber'),
    employmentType: readOptionalString(raw, 'employmentType'),
    dateOfEmployment: readOptionalString(raw, 'dateOfEmployment'),
    yearsWithEmployer: readOptionalString(raw, 'yearsWithEmployer'),
    monthlyNetSalary: readOptionalNumber(raw, 'monthlyNetSalary'),
  };
}

function parseOtherIncomeDetails(raw: unknown): LoanOtherIncomeDetails | null {
  if (!isRecord(raw)) return null;
  const monthlyRevenue = readOptionalString(raw, 'monthlyRevenue');
  const averageMonthlyTurnover = readOptionalNumber(raw, 'averageMonthlyTurnover');
  const existingObligations = readOptionalString(raw, 'existingObligations');
  if (monthlyRevenue === null && averageMonthlyTurnover === null && existingObligations === null) {
    return null;
  }
  return {
    monthlyRevenue,
    averageMonthlyTurnover,
    existingObligations,
  };
}

export function parseLoanApplicationDetails(raw: unknown): LoanApplicationDetails | null {
  if (!isRecord(raw)) return null;
  const rawKind = readOptionalString(raw, 'kind')?.toUpperCase() ?? null;
  const kind =
    rawKind && VALID_DETAILS_KINDS.has(rawKind as LoanDetailsKind)
      ? (rawKind as LoanDetailsKind)
      : null;
  const rawApplicantType = readOptionalString(raw, 'applicantType')?.toUpperCase() ?? null;
  const applicantType =
    rawApplicantType && VALID_APPLICANT_TYPES.has(rawApplicantType as LeaseApplicantType)
      ? (rawApplicantType as LeaseApplicantType)
      : null;

  return {
    kind,
    required: raw.required === true,
    applicantType,
    business: parseBusinessDetails(raw.business),
    employment: parseEmploymentDetails(raw.employment),
    otherIncome: parseOtherIncomeDetails(raw.otherIncome),
  };
}

function readSafeHttpUrl(record: Record<string, unknown>, key: string): string | null {
  const value = readOptionalString(record, key);
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function parseLoanApplicationDocuments(raw: unknown): LoanApplicationDocument[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(isRecord)
    .filter((item) => item.deletedAt == null)
    .map((item, idx) => {
      const viewUrl = readSafeHttpUrl(item, 'viewUrl');
      const downloadUrl = readSafeHttpUrl(item, 'downloadUrl');
      const uploadedRaw =
        (viewUrl || downloadUrl)
          ? readOptionalString(item, 'updatedAt') ?? readOptionalString(item, 'createdAt')
          : null;

      return {
        id: readOptionalString(item, 'id') ?? `loan-doc-${idx}`,
        documentName: readOptionalString(item, 'documentName') ?? `Document ${idx + 1}`,
        documentStatus: readOptionalString(item, 'documentStatus'),
        required: item.required === true,
        fileName: readOptionalString(item, 'fileName'),
        uploadedAt: uploadedRaw ? formatLoanDate(uploadedRaw) : null,
        viewUrl,
        downloadUrl,
      };
    });
}

/** Maps a `GET /api/loans` item DTO to the UI `Loan` model. */
export function mapLoanDto(dto: LoanDto): Loan {
  const firstName = dto.customer?.firstName?.trim() ?? '';
  const lastName = dto.customer?.lastName?.trim() ?? '';
  const fullName = dto.customer?.fullName?.trim() || [firstName, lastName].filter(Boolean).join(' ').trim();
  const category = dto.loanProduct?.category;
  const productName = dto.loanProduct?.name?.trim() || formatLoanTypeLabel(dto.loanType);
  const tenorMonths = toFiniteNumber(dto.loanTenorInMonths, 0);
  const interestRatePct =
    dto.loanProduct?.interestRatePct !== undefined && dto.loanProduct?.interestRatePct !== null
      ? toFiniteNumber(dto.loanProduct.interestRatePct, 0)
      : undefined;

  return {
    id: dto.id,
    customerName: fullName || '—',
    customerEmail: dto.customer?.email?.trim() || '—',
    customerPhone: dto.customer?.phone?.trim() || null,
    reference: dto.applicationReference,
    category,
    product: category ? formatLoanCategoryLabel(category) : productName,
    productName,
    loanType: formatLoanTypeLabel(dto.loanType),
    amount: toFiniteNumber(dto.loanAmount, 0),
    tenor: tenorMonths > 0 ? `${tenorMonths} ${tenorMonths === 1 ? 'month' : 'months'}` : '—',
    tenorMonths,
    interestRatePct,
    purpose: dto.loanPurpose?.trim() || '—',
    repaymentFrequency: dto.repaymentFrequency,
    monthlyRepayment: toFiniteNumber(dto.monthlyRepayment ?? dto.installmentAmount, 0),
    totalRepayable: toFiniteNumber(dto.totalRepaymentAmount, 0),
    totalInterest: toFiniteNumber(dto.totalInterest, 0),
    status: normalizeLoanStatus(dto.status),
    requested: formatLoanDate(dto.createdAt),
    ...(dto.details !== undefined ? { details: parseLoanApplicationDetails(dto.details) } : {}),
    ...(Array.isArray(dto.requiredLoanApplicationDocument)
      ? { applicationDocuments: parseLoanApplicationDocuments(dto.requiredLoanApplicationDocument) }
      : {}),
    ...(dto.documentLinksExpireAt !== undefined
      ? { documentLinksExpireAt: dto.documentLinksExpireAt ?? null }
      : {}),
  };
}

/** Parses and validates `{ success, data }` from `GET /api/loans/admin/summary`. */
export function parseLoansSummaryResponse(payload: unknown): LoanSummary {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  const record = payload as Record<string, unknown>;
  const data = record.data;
  if (!data || typeof data !== 'object') {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  const summary = data as Record<string, unknown>;
  const rawStatusCounts =
    summary.statusCounts && typeof summary.statusCounts === 'object'
      ? (summary.statusCounts as Record<string, unknown>)
      : {};

  const statusCounts = Object.fromEntries(
    API_LOAN_STATUSES.map((status) => [status, Math.max(0, toFiniteNumber(rawStatusCounts[status], 0))]),
  ) as Record<ApiLoanStatus, number>;

  const rawCategories = Array.isArray(summary.categories) ? summary.categories : [];
  const categories: LoanCategorySummary[] = rawCategories
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .filter((item) => typeof item.category === 'string' && API_CATEGORY_SET.has(item.category))
    .map((item) => {
      const category = item.category as ApiLoanCategory;
      return {
        category,
        title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : formatLoanCategoryLabel(category),
        totalApplications: Math.max(0, toFiniteNumber(item.totalApplications, 0)),
        productCount: Math.max(0, toFiniteNumber(item.productCount, 0)),
        inReviewCount: Math.max(0, toFiniteNumber(item.inReviewCount, 0)),
      };
    });

  return {
    totalApplications: Math.max(0, toFiniteNumber(summary.totalApplications, 0)),
    inReviewCount: Math.max(0, toFiniteNumber(summary.inReviewCount, 0)),
    statusCounts,
    categories,
  };
}

/** Parses `{ success, data }` from `GET /api/user/admin/reports/loans`. */
export function parseLoansReportResponse(payload: unknown): LoanSummary {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Unable to load loans summary. Please try again.');
  }

  let data = payload as Record<string, unknown>;
  while (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    data = data.data as Record<string, unknown>;
  }

  const statusCounts = Object.fromEntries(
    API_LOAN_STATUSES.map((status) => [status, 0]),
  ) as Record<ApiLoanStatus, number>;

  const rawByLoanType = Array.isArray(data.byLoanType) ? data.byLoanType : [];
  const productCountByCategory = new Map<ApiLoanCategory, number>();
  for (const entry of rawByLoanType) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    if (typeof item.category === 'string' && API_CATEGORY_SET.has(item.category)) {
      const cat = item.category as ApiLoanCategory;
      productCountByCategory.set(cat, (productCountByCategory.get(cat) ?? 0) + 1);
    }
  }

  const rawCategories = Array.isArray(data.categories) ? data.categories : [];
  const categories: LoanCategorySummary[] = rawCategories
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .filter((item) => typeof item.category === 'string' && API_CATEGORY_SET.has(item.category))
    .map((item) => {
      const category = item.category as ApiLoanCategory;
      if (item.byStatus && typeof item.byStatus === 'object') {
        const byStatus = item.byStatus as Record<string, unknown>;
        for (const status of API_LOAN_STATUSES) {
          statusCounts[status] += Math.max(0, toFiniteNumber(byStatus[status], 0));
        }
      }
      return {
        category,
        title: formatLoanCategoryLabel(category),
        totalApplications: Math.max(0, toFiniteNumber(item.totalApplications, 0)),
        productCount: productCountByCategory.get(category) ?? 0,
        inReviewCount: Math.max(0, toFiniteNumber(item.inReview, 0)),
      };
    });

  const totals =
    data.totals && typeof data.totals === 'object' ? (data.totals as Record<string, unknown>) : {};

  return {
    totalApplications: Math.max(0, toFiniteNumber(totals.totalApplications, 0)),
    inReviewCount: Math.max(0, toFiniteNumber(totals.inReview, 0)),
    statusCounts,
    categories,
  };
}

/** Computes the loans summary (totals, status counts, and category cards) from a list of loans. */
export function buildLoanSummary(loans: Loan[]): LoanSummary {
  const statusCounts = Object.fromEntries(
    API_LOAN_STATUSES.map((status) => [status, 0]),
  ) as Record<ApiLoanStatus, number>;

  const totalByCategory = new Map<ApiLoanCategory, number>();
  const inReviewByCategory = new Map<ApiLoanCategory, number>();
  const productsByCategory = new Map<ApiLoanCategory, Set<string>>();

  for (const category of API_LOAN_CATEGORIES) {
    totalByCategory.set(category, 0);
    inReviewByCategory.set(category, 0);
    productsByCategory.set(category, new Set());
  }

  let inReviewCount = 0;

  for (const loan of loans) {
    const apiStatus = toApiLoanStatus(loan.status);
    statusCounts[apiStatus] = (statusCounts[apiStatus] ?? 0) + 1;

    const isInReview = IN_REVIEW_API_STATUSES.has(apiStatus);
    if (isInReview) {
      inReviewCount += 1;
    }

    if (loan.category && API_CATEGORY_SET.has(loan.category)) {
      totalByCategory.set(loan.category, (totalByCategory.get(loan.category) ?? 0) + 1);
      if (isInReview) {
        inReviewByCategory.set(loan.category, (inReviewByCategory.get(loan.category) ?? 0) + 1);
      }

      const rawProduct = loan.productName?.trim() || loan.loanType?.trim() || loan.product.trim();
      if (rawProduct && rawProduct !== '—') {
        productsByCategory.get(loan.category)?.add(rawProduct.toLowerCase());
      }
    }
  }

  const categories: LoanCategorySummary[] = API_LOAN_CATEGORIES.map((category) => ({
    category,
    title: formatLoanCategoryLabel(category),
    totalApplications: totalByCategory.get(category) ?? 0,
    productCount: productsByCategory.get(category)?.size ?? 0,
    inReviewCount: inReviewByCategory.get(category) ?? 0,
  }));

  return {
    totalApplications: loans.length,
    inReviewCount,
    statusCounts,
    categories,
  };
}

/** Fetches every page of loans using `MAX_LOANS_PER_PAGE` and returns the combined list. */
export async function collectAllLoanPages(
  fetchPage: (page: number, perPage: number) => Promise<PaginatedLoans>,
): Promise<Loan[]> {
  const firstPage = await fetchPage(1, MAX_LOANS_PER_PAGE);
  const allLoans = [...firstPage.data];

  if (firstPage.meta.lastPage > 1) {
    const remainingPages = Array.from(
      { length: firstPage.meta.lastPage - 1 },
      (_, index) => fetchPage(index + 2, MAX_LOANS_PER_PAGE),
    );
    const results = await Promise.all(remainingPages);
    for (const pageResult of results) {
      allLoans.push(...pageResult.data);
    }
  }

  return allLoans;
}

/** Parses and validates `{ success, data, meta: { pagination } }` from `GET /api/loans`. */
export function parseLoansResponse(
  payload: unknown,
  fallbackPage = 1,
  fallbackPerPage = DEFAULT_LOANS_PER_PAGE,
): PaginatedLoans {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load loans. Please try again.');
  }

  const record = payload as Record<string, unknown>;
  if (!Array.isArray(record.data)) {
    throw new Error('Unable to load loans. Please try again.');
  }

  const rawMeta = record.meta && typeof record.meta === 'object' ? (record.meta as Record<string, unknown>) : {};
  const rawPagination =
    rawMeta.pagination && typeof rawMeta.pagination === 'object'
      ? (rawMeta.pagination as Record<string, unknown>)
      : rawMeta;

  const perPage = Math.min(MAX_LOANS_PER_PAGE, toPositiveInt(rawPagination.perPage ?? rawPagination.per_page, fallbackPerPage));
  const page = toPositiveInt(rawPagination.page, fallbackPage);
  const total =
    typeof rawPagination.total === 'number' && Number.isFinite(rawPagination.total) && rawPagination.total >= 0
      ? rawPagination.total
      : record.data.length;
  const lastPage = Math.max(
    1,
    toPositiveInt(rawPagination.lastPage ?? rawPagination.last_page, Math.ceil(total / perPage) || 1),
  );

  const meta: LoanPaginationMeta = {
    total,
    page,
    perPage,
    lastPage,
  };

  return {
    data: (record.data as LoanDto[]).map(mapLoanDto),
    meta,
  };
}

/** Builds a sanitized URL query string for `GET /api/loans`. */
export function buildLoanQueryString(params: LoanListParams = {}): string {
  const searchParams = new URLSearchParams();

  const page = toPositiveInt(params.page, 1);
  const perPage = Math.min(MAX_LOANS_PER_PAGE, toPositiveInt(params.per_page, DEFAULT_LOANS_PER_PAGE));
  searchParams.set('page', String(page));
  searchParams.set('per_page', String(perPage));

  if (params.category && API_CATEGORY_SET.has(params.category)) {
    searchParams.set('category', params.category);
  }
  if (params.status && API_STATUS_SET.has(params.status)) {
    searchParams.set('status', params.status);
  }
  if (params.loanType && params.loanType.trim()) {
    searchParams.set('loanType', params.loanType.trim());
  }

  return searchParams.toString();
}

const STATEMENT_REQUEST_STATUS_SET = new Set<StatementRequestStatus>([
  'REQUESTED',
  'FULFILLED',
  'CANCELLED',
]);

/** Parses `{ success, data }` from `GET /api/loans/:id`. */
export function parseLoanDetailResponse(payload: unknown): Loan {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load loan details. Please try again.');
  }

  const data = (payload as Record<string, unknown>).data;
  if (!data || typeof data !== 'object' || !('id' in data) || !('status' in data)) {
    throw new Error('Unable to load loan details. Please try again.');
  }

  return mapLoanDto(data as LoanDto);
}

/** Maps a statement request DTO to the UI `LoanStatementRequest` model. */
export function mapStatementRequestDto(dto: LoanStatementRequestDto): LoanStatementRequest {
  return {
    id: dto.id,
    loanApplicationId: dto.loanApplicationId,
    requestedBy: dto.requestedBy,
    requestedByName: dto.requestedByName?.trim() || 'Customer',
    status: dto.status,
    note: dto.note?.trim() || null,
    fulfilledDocumentId: dto.fulfilledDocumentId ?? null,
    fulfilledAt: dto.fulfilledAt ?? null,
    fulfilledBy: dto.fulfilledBy ?? null,
    createdAt: dto.createdAt,
    requestedOn: formatLoanDate(dto.createdAt),
    fulfilledOn: dto.fulfilledAt ? formatLoanDate(dto.fulfilledAt) : null,
  };
}

/** Builds a URL query string for `GET /api/loans/admin/statement-requests`. */
export function buildStatementRequestsQueryString(params: StatementRequestsParams = {}): string {
  const searchParams = new URLSearchParams();
  const page = toPositiveInt(params.page, 1);
  const perPage = Math.min(MAX_LOANS_PER_PAGE, toPositiveInt(params.per_page, 25));
  const status = params.status && STATEMENT_REQUEST_STATUS_SET.has(params.status) ? params.status : 'REQUESTED';

  searchParams.set('status', status);
  searchParams.set('page', String(page));
  searchParams.set('per_page', String(perPage));

  return searchParams.toString();
}

/** Parses `{ success, data: { data, meta } }` from `GET /api/loans/admin/statement-requests`. */
export function parseStatementRequestsResponse(
  payload: unknown,
  fallbackPage = 1,
  fallbackPerPage = 25,
): PaginatedStatementRequests {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load statement requests. Please try again.');
  }

  const outer = (payload as Record<string, unknown>).data;
  if (!outer || typeof outer !== 'object') {
    throw new Error('Unable to load statement requests. Please try again.');
  }

  const inner = outer as Record<string, unknown>;
  if (!Array.isArray(inner.data)) {
    throw new Error('Unable to load statement requests. Please try again.');
  }

  const rawMeta = inner.meta && typeof inner.meta === 'object' ? (inner.meta as Record<string, unknown>) : {};
  const perPage = Math.min(MAX_LOANS_PER_PAGE, toPositiveInt(rawMeta.per_page ?? rawMeta.perPage, fallbackPerPage));
  const page = toPositiveInt(rawMeta.page, fallbackPage);
  const total =
    typeof rawMeta.total === 'number' && Number.isFinite(rawMeta.total) && rawMeta.total >= 0
      ? rawMeta.total
      : inner.data.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage) || 1);

  return {
    data: (inner.data as LoanStatementRequestDto[]).map(mapStatementRequestDto),
    meta: { total, page, perPage, lastPage },
  };
}

/** Parses `{ success, data: [...] }` from `GET /api/loans/:id/statement-requests`. */
export function parseLoanStatementRequestsResponse(payload: unknown): LoanStatementRequest[] {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load loan statement requests. Please try again.');
  }
  const data = (payload as Record<string, unknown>).data;
  if (!Array.isArray(data)) {
    throw new Error('Unable to load loan statement requests. Please try again.');
  }
  return (data as LoanStatementRequestDto[]).map(mapStatementRequestDto);
}

/** Maps a `GET /api/loans/:id/issued-documents` DTO to the UI `IssuedLoanDocument` model. */
export function mapIssuedLoanDocumentDto(dto: IssuedLoanDocumentDto): IssuedLoanDocument {
  return {
    id: dto.id,
    documentType: dto.document_type,
    fileName: dto.file_name,
    note: dto.note?.trim() || null,
    statementRequestId: dto.statement_request_id ?? null,
    issuedAt: dto.issued_at,
    issuedOn: formatLoanDate(dto.issued_at),
    downloadUrl: dto.download_url,
  };
}

/** Parses `{ success, data: [...] }` from `GET /api/loans/:id/issued-documents`. */
export function parseIssuedLoanDocumentsResponse(payload: unknown): IssuedLoanDocument[] {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to load issued documents. Please try again.');
  }
  const data = (payload as Record<string, unknown>).data;
  if (!Array.isArray(data)) {
    throw new Error('Unable to load issued documents. Please try again.');
  }
  return (data as IssuedLoanDocumentDto[]).map(mapIssuedLoanDocumentDto);
}

/** Parses `{ success, data: { key, storedPath, url, mimeType } }` from `POST /api/loans/documents/presign`. */
export function parsePresignLoanDocumentResponse(payload: unknown): PresignLoanDocumentResponse {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to prepare document upload. Please try again.');
  }
  const data = (payload as Record<string, unknown>).data;
  if (!data || typeof data !== 'object') {
    throw new Error('Unable to prepare document upload. Please try again.');
  }
  const record = data as Record<string, unknown>;
  if (typeof record.key !== 'string' || typeof record.url !== 'string') {
    throw new Error('Unable to prepare document upload. Please try again.');
  }
  return {
    key: record.key,
    storedPath: typeof record.storedPath === 'string' ? record.storedPath : record.key,
    url: record.url,
    mimeType: typeof record.mimeType === 'string' ? record.mimeType : 'application/pdf',
  };
}

/** Parses `{ success, data: { documentKey, key, storedPath, ... } }` from `POST /api/loans/documents/upload`. */
export function parseUploadLoanDocumentResponse(payload: unknown): UploadLoanDocumentResponse {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unable to upload document. Please try again.');
  }
  const data = (payload as Record<string, unknown>).data;
  if (!data || typeof data !== 'object') {
    throw new Error('Unable to upload document. Please try again.');
  }
  const record = data as Record<string, unknown>;
  const resolvedKey =
    typeof record.documentKey === 'string'
      ? record.documentKey
      : typeof record.key === 'string'
        ? record.key
        : typeof record.storedPath === 'string'
          ? record.storedPath
          : null;
  if (!resolvedKey) {
    throw new Error('Unable to upload document. Please try again.');
  }
  return {
    documentKey: resolvedKey,
    key: typeof record.key === 'string' ? record.key : resolvedKey,
    storedPath: typeof record.storedPath === 'string' ? record.storedPath : resolvedKey,
    documentType: typeof record.documentType === 'string' ? record.documentType : 'SUPPORTING_DOCUMENT',
    fileName: typeof record.fileName === 'string' ? record.fileName : '',
    mimeType: typeof record.mimeType === 'string' ? record.mimeType : 'application/octet-stream',
    ...(typeof record.url === 'string' ? { url: record.url } : {}),
  };
}
