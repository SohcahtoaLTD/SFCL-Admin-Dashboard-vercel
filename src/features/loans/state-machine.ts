import type { ApiLoanStatus, LoanStatus } from './types/loan';

const UI_TO_API_STATUS: Record<LoanStatus, ApiLoanStatus> = {
  initialized: 'INITIALIZED',
  pending: 'PENDING',
  'under-review': 'UNDER_REVIEW',
  'in-review': 'UNDER_REVIEW',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  declined: 'REJECTED',
  disbursed: 'DISBURSED',
  active: 'DISBURSED',
  closed: 'CLOSED',
  repay: 'CLOSED',
  defaulted: 'DEFAULTED',
  withdrawn: 'WITHDRAWN',
};

/**
 * Allowed admin/staff status transitions matching backend `state-machine.ts`.
 * Note: `DEFAULTED -> UNDER_REVIEW` is restricted to `ADMIN` / `SUPER_ADMIN` on the server.
 */
export const ALLOWED_LOAN_TRANSITIONS: Record<ApiLoanStatus, readonly ApiLoanStatus[]> = {
  INITIALIZED: ['PENDING', 'WITHDRAWN'],
  PENDING: ['UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: ['DISBURSED', 'REJECTED'],
  DISBURSED: ['CLOSED', 'DEFAULTED'],
  DEFAULTED: ['UNDER_REVIEW'],
  REJECTED: [],
  CLOSED: [],
  WITHDRAWN: [],
};

/** Converts a UI `LoanStatus` (including legacy mock aliases) to the backend `ApiLoanStatus`. */
export function toApiLoanStatus(status: LoanStatus | ApiLoanStatus): ApiLoanStatus {
  if (status in ALLOWED_LOAN_TRANSITIONS) {
    return status as ApiLoanStatus;
  }
  return UI_TO_API_STATUS[status as LoanStatus] ?? 'PENDING';
}

/** Returns the permitted next `ApiLoanStatus` values for a loan's current status. */
export function getAllowedLoanTransitions(status: LoanStatus | ApiLoanStatus): readonly ApiLoanStatus[] {
  return ALLOWED_LOAN_TRANSITIONS[toApiLoanStatus(status)];
}

/** Checks whether transitioning from `from` to `to` is permitted by the state machine. */
export function canTransitionLoanStatus(from: LoanStatus | ApiLoanStatus, to: ApiLoanStatus): boolean {
  return getAllowedLoanTransitions(from).includes(to);
}

/** Returns true when the transition requires `ADMIN` or `SUPER_ADMIN` privileges. */
export function isAdminOnlyLoanTransition(from: LoanStatus | ApiLoanStatus, to: ApiLoanStatus): boolean {
  return toApiLoanStatus(from) === 'DEFAULTED' && to === 'UNDER_REVIEW';
}
