import type { AccountClosureRecord } from './types/account-closure';

export interface ClosureViewer {
  canReview: boolean;
  canApprove: boolean;
  staffId?: string;
  staffEmail?: string;
}

export type ClosurePrimaryAction = 'recommend' | 'approve';

export interface ClosureActionAvailability {
  /** The main action this admin can take at this stage, if any. */
  primary: ClosurePrimaryAction | null;
  /** Whether the main action can be taken right now. */
  primaryEnabled: boolean;
  /** Why the main action is disabled, or why there is none. */
  hint: string | null;
  canDecline: boolean;
  isOwnRecommendation: boolean;
}

function matches(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = a?.trim().toLowerCase();
  const right = b?.trim().toLowerCase();
  return Boolean(left && right && left === right);
}

export function isOwnRecommendation(
  record: AccountClosureRecord,
  viewer: Pick<ClosureViewer, 'staffId' | 'staffEmail'>,
): boolean {
  return (
    matches(record.recommendedBy, viewer.staffId) ||
    matches(record.recommendedByEmail, viewer.staffEmail)
  );
}

/**
 * Works out what an admin can do with a request. The backend enforces every
 * rule; this only keeps the UI from offering actions it would refuse.
 */
export function getClosureActions(
  record: AccountClosureRecord,
  viewer: ClosureViewer,
): ClosureActionAvailability {
  const own = isOwnRecommendation(record, viewer);
  const isOpen = record.status === 'PENDING' || record.status === 'RECOMMENDED';
  const canDecline = isOpen && (viewer.canReview || viewer.canApprove);
  const checksFailing = record.canCloseNow === false;
  const checksHint = 'Some checks didn’t pass. Sort them out with the customer, or decline.';

  if (record.status === 'PENDING') {
    if (!viewer.canReview) {
      return {
        primary: null,
        primaryEnabled: false,
        hint: 'Waiting for someone with the Account Closure Reviewer role.',
        canDecline,
        isOwnRecommendation: own,
      };
    }
    return {
      primary: 'recommend',
      primaryEnabled: !checksFailing,
      hint: checksFailing ? checksHint : null,
      canDecline,
      isOwnRecommendation: own,
    };
  }

  if (record.status === 'RECOMMENDED') {
    if (!viewer.canApprove) {
      return {
        primary: null,
        primaryEnabled: false,
        hint: 'Waiting for someone with the Account Closure Approver role.',
        canDecline,
        isOwnRecommendation: own,
      };
    }
    if (own) {
      return {
        primary: 'approve',
        primaryEnabled: false,
        hint: 'You recommended this, so a different admin has to approve it.',
        canDecline,
        isOwnRecommendation: own,
      };
    }
    return {
      primary: 'approve',
      primaryEnabled: !checksFailing,
      hint: checksFailing ? checksHint : null,
      canDecline,
      isOwnRecommendation: own,
    };
  }

  return {
    primary: null,
    primaryEnabled: false,
    hint: null,
    canDecline: false,
    isOwnRecommendation: own,
  };
}
