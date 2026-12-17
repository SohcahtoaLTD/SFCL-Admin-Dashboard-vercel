export type AccountClosureStatus = 'PENDING' | 'RECOMMENDED' | 'APPROVED' | 'DECLINED';

/** One closure check, as returned in `checks` or `checks_now`. */
export interface AccountClosureCheck {
  check: string;
  ok: boolean;
  detail: string;
}

/** A customer's account deletion request, from `/api/user/admin/account-closures`. */
export interface AccountClosureRecord {
  id: string;
  userId: string;
  status: AccountClosureStatus;
  reason: string | null;
  recommendedBy: string | null;
  recommendedByEmail: string | null;
  recommendedAt: string | null;
  recommendNote: string | null;
  decidedBy: string | null;
  decidedByEmail: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  /** Checks as they stood when the request was last recommended or decided. */
  checks: AccountClosureCheck[] | null;
  /** Checks run live by the detail endpoint. `null` once the request is decided. */
  checksNow: AccountClosureCheck[] | null;
  /** Whether every live check passes. `null` once the request is decided or in list rows. */
  canCloseNow: boolean | null;
  /** Operations reminder returned when a request is approved. */
  reminder: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountClosureCustomer {
  name: string;
  email: string;
}

export type ClosureTimelineState = 'done' | 'current' | 'upcoming' | 'declined';

export interface ClosureTimelineStep {
  key: 'requested' | 'review' | 'approval';
  title: string;
  description: string;
  state: ClosureTimelineState;
}
