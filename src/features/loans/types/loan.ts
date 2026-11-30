export type ApiLoanCategory = 'BUSINESS' | 'PERSONAL' | 'LEASE' | 'PUBLIC_SECTOR';

export type ApiLoanStatus =
  | 'INITIALIZED'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'DISBURSED'
  | 'CLOSED'
  | 'DEFAULTED'
  | 'WITHDRAWN';

export type LoanStatus =
  | 'initialized'
  | 'pending'
  | 'under-review'
  | 'approved'
  | 'rejected'
  | 'disbursed'
  | 'closed'
  | 'defaulted'
  | 'withdrawn'
  | 'in-review'
  | 'active'
  | 'declined'
  | 'repay';

export type LoanProduct = 'SMEs/Businesses' | 'Personal' | 'Public sector loans' | 'Lease';

export interface LoanCategorySummary {
  category: ApiLoanCategory;
  title: string;
  totalApplications: number;
  productCount: number;
  inReviewCount: number;
}

export interface LoanSummary {
  totalApplications: number;
  inReviewCount: number;
  statusCounts: Record<ApiLoanStatus, number>;
  categories: LoanCategorySummary[];
}

export interface LoanProductDto {
  id: string;
  code: string;
  name: string;
  loanType: string;
  category: ApiLoanCategory;
  interestRatePct: number;
}

export interface LoanCustomerDto {
  id: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
}

export interface LoanDto {
  id: string;
  applicationReference: string;
  loanType: string;
  status: ApiLoanStatus;
  userId: string;
  businessId: string | null;
  loanAmount: number;
  loanTenorInMonths: number;
  loanPurpose: string | null;
  repaymentFrequency: string;
  totalRepaymentAmount: number;
  totalInterest: number;
  monthlyRepayment: number;
  installmentAmount: number;
  bankoneLoanAccountNumber: string | null;
  bankoneBookingStatus: string | null;
  loanProduct: LoanProductDto | null;
  requiredLoanApplicationDocument: unknown[];
  customer: LoanCustomerDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface Loan {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  reference: string;
  category?: ApiLoanCategory;
  product: LoanProduct | string;
  productName?: string;
  loanType?: string;
  amount: number;
  tenor: string;
  tenorMonths?: number;
  interestRatePct?: number;
  purpose?: string;
  repaymentFrequency?: string;
  monthlyRepayment?: number;
  totalRepayable?: number;
  totalInterest?: number;
  status: LoanStatus;
  requested: string;
}

export interface LoanListParams {
  category?: ApiLoanCategory;
  status?: ApiLoanStatus;
  loanType?: string;
  page?: number;
  per_page?: number;
}

export interface UpdateLoanStatusRequest {
  status: ApiLoanStatus;
  reason?: string;
}

export interface LoanPaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface PaginatedLoans {
  data: Loan[];
  meta: LoanPaginationMeta;
}

export type StatementRequestStatus = 'REQUESTED' | 'FULFILLED' | 'CANCELLED';

export interface LoanStatementRequestDto {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  loanApplicationId: string;
  requestedBy: string;
  requestedByName?: string | null;
  status: StatementRequestStatus;
  note: string | null;
  fulfilledDocumentId: string | null;
  fulfilledAt: string | null;
  fulfilledBy: string | null;
}

export interface LoanStatementRequest {
  id: string;
  loanApplicationId: string;
  requestedBy: string;
  requestedByName: string;
  status: StatementRequestStatus;
  note: string | null;
  fulfilledDocumentId: string | null;
  fulfilledAt: string | null;
  fulfilledBy: string | null;
  createdAt: string;
  requestedOn: string;
  fulfilledOn: string | null;
}

export interface StatementRequestsParams {
  status?: StatementRequestStatus;
  page?: number;
  per_page?: number;
}

export interface PaginatedStatementRequests {
  data: LoanStatementRequest[];
  meta: LoanPaginationMeta;
}

export type IssuedLoanDocumentType = 'STATEMENT' | 'OFFER_LETTER';

export interface IssuedLoanDocumentDto {
  id: string;
  document_type: IssuedLoanDocumentType;
  file_name: string;
  note: string | null;
  statement_request_id: string | null;
  issued_at: string;
  download_url: string;
}

export interface IssuedLoanDocument {
  id: string;
  documentType: IssuedLoanDocumentType;
  fileName: string;
  note: string | null;
  statementRequestId: string | null;
  issuedAt: string;
  issuedOn: string;
  downloadUrl: string;
}

export interface PresignLoanDocumentRequest {
  fileName: string;
  mimeType: string;
}

export interface PresignLoanDocumentResponse {
  key: string;
  storedPath: string;
  url: string;
  mimeType: string;
}

export interface UploadLoanDocumentResponse {
  documentKey: string;
  key: string;
  storedPath: string;
  documentType: string;
  fileName: string;
  mimeType: string;
  url?: string;
}

export interface AttachLoanDocumentRequest {
  documentType: IssuedLoanDocumentType;
  key: string;
  fileName: string;
  note?: string;
  statementRequestId?: string;
}
