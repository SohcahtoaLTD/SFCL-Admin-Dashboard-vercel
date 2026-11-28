export type TransactionDirection = 'credit' | 'debit';

export type TransactionStatus = 'successful' | 'failed' | 'pending';

export type ApiTransactionType = 'CREDIT' | 'DEBIT';

export type ApiTransactionStatus = 'SUCCESSFUL' | 'FAILED' | 'PENDING' | (string & {});

export interface TransactionDto {
  id: string;
  user_id: string;
  txn_ref: string;
  amount: number;
  transaction_type: ApiTransactionType;
  transaction_status: ApiTransactionStatus;
  recipient_Name: string | null;
  recipient_account: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionPaginationMeta {
  total: number;
  page: number;
  last_page: number;
  per_page: number;
}

export interface TransactionListParams {
  page?: number;
  per_page?: number;
  startDate?: string;
  endDate?: string;
  user_id?: string;
  transaction_type?: ApiTransactionType;
  transaction_status?: 'SUCCESSFUL' | 'FAILED' | 'PENDING';
}

export type TransactionChannel = 'mobile' | 'web';

export type TransactionType =
  | 'transfer'
  | 'airtime'
  | 'data'
  | 'electricity'
  | 'cable_tv'
  | 'investment'
  | 'loan';

/** Low: 0-49, Medium (amber): 50-74, High (red): 75-100. */
export type RiskLevel = 'low' | 'medium' | 'high';

export interface TransactionBeneficiary {
  name: string;
  accountNumber: string;
  bank: string;
}

export interface TransactionFraudFlag {
  flagged: boolean;
  reason: string | null;
}

export interface TransactionAuditEvent {
  /** ISO 8601 timestamp. */
  timestamp: string;
  actor: string;
  action: string;
}

export interface Transaction {
  id: string;
  /** Operator-facing reference/receipt number. */
  reference: string;
  customerName: string;
  customerEmail: string;
  accountNumber: string;
  type: TransactionType;
  narration: string;
  amount: number;
  fee: number;
  direction: TransactionDirection;
  channel: TransactionChannel;
  status: TransactionStatus;
  /** ISO 8601 timestamp. */
  date: string;
  riskScore: number;
  fraudFlag: TransactionFraudFlag;
  /** Only present for transfer-type transactions. */
  beneficiary: TransactionBeneficiary | null;
  auditTrail: TransactionAuditEvent[];
}

export interface PaginatedTransactions {
  data: Transaction[];
  meta: TransactionPaginationMeta;
}
