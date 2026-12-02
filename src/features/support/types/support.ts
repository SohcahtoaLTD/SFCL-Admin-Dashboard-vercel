export type SupportRequestCategory =
  | 'TRANSACTION'
  | 'ACCOUNT'
  | 'KYC'
  | 'LOANS'
  | 'INVESTMENTS'
  | 'APP'
  | 'OTHER';

export type SupportRequestStatus = 'in_progress' | 'resolved';

export type SupportRequestAction = 'RESOLVE' | 'REOPEN' | 'NOTE';

export interface SupportCustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  customerReference: string | null;
}

export interface SupportHistoryEntry {
  id: string;
  action: string;
  note: string | null;
  actor: string;
  createdAt: string;
}

export interface SupportRequestItem {
  id: string;
  reference: string;
  category: SupportRequestCategory;
  subject: string;
  status: SupportRequestStatus;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  transactionId: string | null;
  loanId: string | null;
  investmentId: string | null;
  customer: SupportCustomerSummary;
}

export interface SupportRequestDetail extends SupportRequestItem {
  description: string;
  resolutionNote: string | null;
  resolvedBy: string | null;
  linkedRecord: Record<string, unknown> | null;
  history: SupportHistoryEntry[];
}

export interface SupportQueueParams {
  status?: SupportRequestStatus | 'all';
  category?: SupportRequestCategory | 'all';
  user_id?: string;
  page?: number;
  per_page?: number;
}

export interface PaginatedSupportRequests {
  items: SupportRequestItem[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}
