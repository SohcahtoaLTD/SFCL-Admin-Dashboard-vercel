'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight2,
  Back,
  Lock1,
  MessageQuestion,
  ShieldSecurity,
  UserEdit,
  UserMinus,
} from 'iconsax-reactjs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AccountClosuresModal,
  type AccountClosureCustomer,
  type AccountClosureRecord,
} from '@/features/account-closures';
import { LegalHoldsApprovalModal, type AuditHoldRecord } from '@/features/audit-trail';
import { FailedTransactionsModal } from '@/features/transactions';
import { KycCorrectionsModal, type KycCorrectionRecord } from '@/features/users';
import type { NeedsAttentionCounts } from '../types/dashboard';

export interface NeedsAttentionPanelProps {
  counts: NeedsAttentionCounts;
  initialKycCorrections?: KycCorrectionRecord[];
  initialLegalHolds?: AuditHoldRecord[];
  currentStaffId?: string;
  currentStaffEmail?: string;
  canApproveKycCorrection?: boolean;
  canApproveAuditHold?: boolean;
  showLegalHolds?: boolean;
  initialAccountClosures?: AccountClosureRecord[];
  accountClosureCustomers?: Record<string, AccountClosureCustomer>;
  canReviewAccountClosure?: boolean;
  canApproveAccountClosure?: boolean;
}

/** Most records `GET /api/user/admin/kyc-corrections` returns. */
const KYC_CORRECTIONS_LIST_LIMIT = 100;

function formatCountLabel(
  count: number | null | undefined,
  singular: string,
  plural: string,
): string {
  const resolved = count ?? 0;
  return `${resolved.toLocaleString('en-NG')} ${resolved === 1 ? singular : plural}`;
}

interface AttentionRowContentProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
}

function AttentionRowContent({ icon, title, subtitle }: AttentionRowContentProps) {
  return (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-[15px] leading-[165%] font-bold text-neutral-900">
          {title}
        </span>
        <span className="block truncate font-body text-[13px] leading-[150%] font-normal text-neutral-400">
          {subtitle}
        </span>
      </span>
      <ArrowRight2
        variant="Linear"
        className="size-4 shrink-0 text-neutral-400 transition-colors group-hover:text-neutral-600"
        aria-hidden="true"
      />
    </>
  );
}

const rowInteractiveClass =
  'group flex w-full cursor-pointer items-center gap-3 px-6 py-2.5 text-left transition-colors hover:bg-neutral-25 focus-visible:bg-neutral-25 focus-visible:outline-none';

function NeedsAttentionPanel({
  counts,
  initialKycCorrections,
  initialLegalHolds,
  currentStaffId,
  currentStaffEmail,
  canApproveKycCorrection = false,
  canApproveAuditHold = false,
  showLegalHolds = true,
  initialAccountClosures,
  accountClosureCustomers,
  canReviewAccountClosure = false,
  canApproveAccountClosure = false,
}: NeedsAttentionPanelProps) {
  const showAccountClosures = canReviewAccountClosure || canApproveAccountClosure;
  const [closuresModalOpen, setClosuresModalOpen] = useState(false);
  // null means the queue couldn't be loaded, so no count is shown.
  const [closuresCount, setClosuresCount] = useState<number | null>(
    counts.accountClosuresOpen === undefined
      ? (initialAccountClosures?.length ?? 0)
      : counts.accountClosuresOpen,
  );

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [kycPendingCount, setKycPendingCount] = useState<number>(
    counts.kycCorrectionsPending ?? initialKycCorrections?.length ?? 0,
  );

  const [holdsModalOpen, setHoldsModalOpen] = useState(false);
  const [holdsPendingCount, setHoldsPendingCount] = useState<number>(
    counts.legalHoldsPending ?? initialLegalHolds?.length ?? 0,
  );

  const [failedTxnsModalOpen, setFailedTxnsModalOpen] = useState(false);

  const supportSubtitle =
    typeof counts.unassignedSupportRequests === 'number' && counts.unassignedSupportRequests >= 0
      ? `${counts.unassignedSupportRequests.toLocaleString('en-NG')} not assigned to anyone yet`
      : 'Problems customers reported in the app';

  return (
    <section
      aria-labelledby="needs-attention-heading"
      className="flex h-[380px] flex-col rounded-xl border border-neutral-25 bg-cream pt-6 pb-3 sm:h-[420px]"
    >
      <h2
        id="needs-attention-heading"
        className="shrink-0 px-6 pb-3 font-display text-[20px] leading-[130%] font-extrabold tracking-[-0.1px] text-ink-strong"
      >
        Needs attention
      </h2>

      <ul className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto py-1">
        {/* Account deletion requests (two-admin review and approval) */}
        {showAccountClosures ? (
          <li>
            <button
              type="button"
              onClick={() => setClosuresModalOpen(true)}
              className={rowInteractiveClass}
            >
              <AttentionRowContent
                icon={
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-error-100 bg-error-50 text-error-600"
                    aria-hidden="true"
                  >
                    <UserMinus variant="Linear" className="size-5 shrink-0" />
                  </span>
                }
                title={
                  closuresCount === null
                    ? 'Account deletion requests'
                    : formatCountLabel(
                        closuresCount,
                        'account deletion request',
                        'account deletion requests',
                      )
                }
                subtitle={
                  closuresCount === null
                    ? "Couldn't load the count. Open to try again."
                    : 'Customers who want to close their account'
                }
              />
            </button>
          </li>
        ) : null}

        {/* 1. Loan requests in review */}
        <li>
          <Link href="/loans?status=in-review" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <Image
                  src="/control-first-need-attention.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 shrink-0"
                />
              }
              title={formatCountLabel(
                counts.loansInReview,
                'loan request in review',
                'loan requests in review',
              )}
              subtitle="Waiting for a decision"
            />
          </Link>
        </li>

        {/* 2. KYC corrections to approve */}
        <li>
          <button
            type="button"
            onClick={() => setKycModalOpen(true)}
            className={rowInteractiveClass}
          >
            <AttentionRowContent
              icon={
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border border-error-100 bg-error-50 text-error-600"
                  aria-hidden="true"
                >
                  <UserEdit variant="Linear" className="size-5 shrink-0" />
                </span>
              }
              title={
                // The corrections list returns at most 100 records, so 100 means "100 or more".
                kycPendingCount >= KYC_CORRECTIONS_LIST_LIMIT
                  ? `${KYC_CORRECTIONS_LIST_LIMIT}+ KYC corrections to approve`
                  : formatCountLabel(
                      kycPendingCount,
                      'KYC correction to approve',
                      'KYC corrections to approve',
                    )
              }
              subtitle="Requested by other admins. Nothing changes until approved."
            />
          </button>
        </li>

        {/* 3. Legal holds to approve (Audit Trail dual-control) */}
        {showLegalHolds ? (
          <li>
            <button
              type="button"
              onClick={() => setHoldsModalOpen(true)}
              className={rowInteractiveClass}
            >
              <AttentionRowContent
                icon={
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-warning-200 bg-warning-50 text-warning-700"
                    aria-hidden="true"
                  >
                    <ShieldSecurity variant="Linear" className="size-5 shrink-0" />
                  </span>
                }
                title={formatCountLabel(
                  holdsPendingCount,
                  'legal hold to approve',
                  'legal holds to approve',
                )}
                subtitle="Requested by other admins. Records aren't held until approved."
              />
            </button>
          </li>
        ) : null}

        {/* 4. Loan withdrawal requests */}
        <li>
          <Link href="/loans?status=withdrawn" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border border-warning-200 bg-warning-50 text-warning-600"
                  aria-hidden="true"
                >
                  <Back variant="Linear" className="size-5 shrink-0" />
                </span>
              }
              title={formatCountLabel(
                counts.loanWithdrawalRequests,
                'loan withdrawal request',
                'loan withdrawal requests',
              )}
              subtitle="Customers who want to cancel an application"
            />
          </Link>
        </li>

        {/* 5. Frozen accounts */}
        <li>
          <Link href="/customers?status=frozen" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border border-error-100 bg-error-50 text-error-600"
                  aria-hidden="true"
                >
                  <Lock1 variant="Linear" className="size-5 shrink-0" />
                </span>
              }
              title={formatCountLabel(counts.frozenAccounts, 'frozen account', 'frozen accounts')}
              subtitle="Call the customer, confirm it's them before unfreezing"
            />
          </Link>
        </li>

        {/* 6. Loan statement requests */}
        <li>
          <Link href="/loans?view=statement-requests" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <Image
                  src="/statement-requests-need-attention.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 shrink-0"
                />
              }
              title={formatCountLabel(
                counts.loanStatementRequests,
                'loan statement request',
                'loan statement requests',
              )}
              subtitle="Customers who requested for their loan statement"
            />
          </Link>
        </li>

        {/* 7. Open support requests */}
        <li>
          <Link href="/support" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-50 bg-base-white text-ink-strong"
                  aria-hidden="true"
                >
                  <MessageQuestion variant="Linear" className="size-5 shrink-0" />
                </span>
              }
              title={formatCountLabel(
                counts.openSupportRequests,
                'open support request',
                'open support requests',
              )}
              subtitle={supportSubtitle}
            />
          </Link>
        </li>

        {/* 8. Failed transactions */}
        <li>
          <button
            type="button"
            onClick={() => setFailedTxnsModalOpen(true)}
            className={rowInteractiveClass}
          >
            <AttentionRowContent
              icon={
                <Image
                  src="/failed-second-need-attention.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 shrink-0"
                />
              }
              title={formatCountLabel(
                counts.failedTransactions,
                'failed transaction',
                'failed transactions',
              )}
              subtitle="Check for repeat failures"
            />
          </button>
        </li>

        {/* 9. Incomplete registrations */}
        <li>
          <Link href="/customers?status=pending" className={rowInteractiveClass}>
            <AttentionRowContent
              icon={
                <Image
                  src="/registration-need-attention.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 shrink-0"
                />
              }
              title={formatCountLabel(
                counts.incompleteRegistrations,
                'incomplete registration',
                'incomplete registrations',
              )}
              subtitle="Customers who didn't finish sign-up"
            />
          </Link>
        </li>
      </ul>

      <KycCorrectionsModal
        open={kycModalOpen}
        onOpenChange={setKycModalOpen}
        initialCorrections={initialKycCorrections}
        currentStaffId={currentStaffId}
        currentStaffEmail={currentStaffEmail}
        canApprove={canApproveKycCorrection}
        onCountChange={setKycPendingCount}
      />

      <LegalHoldsApprovalModal
        open={holdsModalOpen}
        onOpenChange={setHoldsModalOpen}
        initialHolds={initialLegalHolds}
        currentStaffId={currentStaffId}
        currentStaffEmail={currentStaffEmail}
        canApprove={canApproveAuditHold}
        onCountChange={setHoldsPendingCount}
      />

      {showAccountClosures ? (
        <AccountClosuresModal
          open={closuresModalOpen}
          onOpenChange={setClosuresModalOpen}
          initialRecords={initialAccountClosures}
          customers={accountClosureCustomers}
          canReview={canReviewAccountClosure}
          canApprove={canApproveAccountClosure}
          staffId={currentStaffId}
          staffEmail={currentStaffEmail}
          onCountChange={setClosuresCount}
        />
      ) : null}

      <FailedTransactionsModal
        open={failedTxnsModalOpen}
        onOpenChange={setFailedTxnsModalOpen}
        failedCount={counts.failedTransactions ?? 0}
      />
    </section>
  );
}

function NeedsAttentionPanelSkeleton() {
  return (
    <div
      className="flex h-[380px] flex-col gap-5 rounded-xl border border-neutral-25 bg-cream p-6 sm:h-[420px]"
      aria-hidden="true"
    >
      <Skeleton className="h-6 w-36" />
      <div className="flex flex-col gap-5 pt-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 py-2">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export { NeedsAttentionPanel, NeedsAttentionPanelSkeleton };
