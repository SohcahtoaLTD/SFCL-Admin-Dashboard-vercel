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

export type LoanDetailsKind = 'BUSINESS' | 'EMPLOYMENT' | 'OTHER_INCOME';

export type LeaseApplicantType = 'INDIVIDUAL' | 'CORPORATE';

export interface LoanBusinessDetails {
  businessName: string | null;
  rcNumber: string | null;
  businessAddress: string | null;
  dateOfIncorporation: string | null;
  yearsInOperation: string | null;
  monthlyRevenue: string | null;
  repaymentFrequency: string | null;
  averageMonthlyTurnover: number | null;
  industrySector: string | null;
  businessType: string | null;
  disbursementMethod: string | null;
  existingObligations: string | null;
  tinNumber: string | null;
}

export interface LoanEmploymentDetails {
  employerName: string | null;
  employerAddress: string | null;
  workEmail: string | null;
  jobTitle: string | null;
  employeeNumber: string | null;
  employmentType: string | null;
  dateOfEmployment: string | null;
  yearsWithEmployer: string | null;
  monthlyNetSalary: number | null;
}

export interface LoanOtherIncomeDetails {
  monthlyRevenue: string | null;
  averageMonthlyTurnover: number | null;
  existingObligations: string | null;
}

export interface LoanApplicationDetails {
  kind: LoanDetailsKind | null;
  required: boolean;
  applicantType: LeaseApplicantType | null;
  business: LoanBusinessDetails | null;
  employment: LoanEmploymentDetails | null;
  otherIncome: LoanOtherIncomeDetails | null;
}

export interface LoanApplicationDocument {
  id: string;
  documentName: string;
  documentStatus: string | null;
  required: boolean;
  fileName: string | null;
  uploadedAt: string | null;
  viewUrl: string | null;
  downloadUrl: string | null;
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
  requiredLoanApplicationDocument?: unknown[];
  documentLinksExpireAt?: string | null;
  customer: LoanCustomerDto | null;
  details?: unknown;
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
  details?: LoanApplicationDetails | null;
  applicationDocuments?: LoanApplicationDocument[];
  documentLinksExpireAt?: string | null;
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
