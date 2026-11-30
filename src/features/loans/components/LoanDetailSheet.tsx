'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Briefcase, Download } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DetailAmount,
  DetailCard,
  DetailRow,
  DetailSheet,
  DetailSheetBody,
  DetailSheetHeader,
  useRetainedValue,
} from '@/components/ui/detail-sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoanDocuments } from '../hooks/useLoanDocuments';
import type {
  ApiLoanStatus,
  IssuedLoanDocument,
  IssuedLoanDocumentType,
  Loan,
  LoanStatementRequest,
} from '../types/loan';
import { getAllowedLoanTransitions, isAdminOnlyLoanTransition, toApiLoanStatus } from '../state-machine';
import { formatNaira, getLoanTerms } from '../utils';
import { CATEGORY_ICON, LOAN_STATUS_LABEL, LOAN_STATUS_TONE } from './LoansView';

const API_STATUS_META: Record<ApiLoanStatus, { label: string; dotClass: string }> = {
  INITIALIZED: { label: 'Initialized', dotClass: 'bg-neutral-400' },
  PENDING: { label: 'Pending', dotClass: 'bg-warning-500' },
  UNDER_REVIEW: { label: 'Under review', dotClass: 'bg-warning-500' },
  APPROVED: { label: 'Approved', dotClass: 'bg-info-500' },
  REJECTED: { label: 'Rejected', dotClass: 'bg-error-500' },
  DISBURSED: { label: 'Disbursed', dotClass: 'bg-success-500' },
  CLOSED: { label: 'Closed', dotClass: 'bg-neutral-600' },
  DEFAULTED: { label: 'Defaulted', dotClass: 'bg-error-500' },
  WITHDRAWN: { label: 'Withdrawn', dotClass: 'bg-neutral-400' },
};

const DOCUMENT_SLOTS: readonly { type: IssuedLoanDocumentType; title: string }[] = [
  { type: 'OFFER_LETTER', title: 'Loan offer letter' },
  { type: 'STATEMENT', title: 'Loan statement' },
];
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
const ALLOWED_DOCUMENT_EXTENSIONS = /\.(pdf|png|jpe?g|webp|gif|docx?|xlsx?)$/i;
const DOCUMENT_ACCEPT_ATTR =
  'application/pdf,image/*,.doc,.docx,.xls,.xlsx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function isAllowedDocumentFile(file: File): boolean {
  if (file.type.startsWith('image/') || ALLOWED_DOCUMENT_MIME_TYPES.has(file.type)) {
    return true;
  }
  return ALLOWED_DOCUMENT_EXTENSIONS.test(file.name);
}

interface DocumentRowProps {
  title: string;
  documentType: IssuedLoanDocumentType;
  issuedDocument?: IssuedLoanDocument;
  isUploading: boolean;
  isDownloading: boolean;
  onUpload: (file: File) => void;
  onDownload?: () => void;
}

function DocumentRow({
  title,
  documentType,
  issuedDocument,
  isUploading,
  isDownloading,
  onUpload,
  onDownload,
}: DocumentRowProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function onFileChosen(file: File | undefined) {
    if (!file) return;
    if (!isAllowedDocumentFile(file)) {
      toast.error('Upload a PDF, image, Word (.doc/.docx), or Excel (.xls/.xlsx) file.');
      return;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      toast.error('That file is over 10MB. Choose a smaller file.');
      return;
    }
    onUpload(file);
  }

  const subtitle = issuedDocument
    ? [issuedDocument.fileName, issuedDocument.issuedOn, issuedDocument.note].filter(Boolean).join(' • ')
    : 'Not uploaded yet';

  const uploadButton = (
    <Button
      type="button"
      variant="white"
      disabled={isUploading}
      onClick={() => inputRef.current?.click()}
      className="h-10 shrink-0 rounded-full border border-neutral-50 px-5 font-body text-sm font-bold"
    >
      {isUploading ? 'Uploading...' : issuedDocument ? 'Replace' : 'Upload'}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3 rounded-subcard border border-neutral-25 bg-cream p-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-neutral-50 text-ink-strong"
        >
          <Image src="/loan.svg" alt="" width={20} height={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-body text-[15px] leading-[140%] font-bold text-ink-strong">{title}</p>
          <p title={subtitle} className="truncate font-body text-[13px] leading-[140%] text-neutral-400">
            {subtitle}
          </p>
        </div>
        {!issuedDocument && uploadButton}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        aria-label={`Choose a file for ${title}`}
        onChange={(event) => {
          onFileChosen(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {issuedDocument && (
        <div className="flex flex-wrap items-center justify-end gap-2 pl-14">
          {onDownload && (
            <Button
              type="button"
              variant="white"
              disabled={isDownloading || isUploading}
              onClick={onDownload}
              className="h-10 shrink-0 rounded-full border border-neutral-50 px-4 font-body text-sm font-bold"
            >
              <Download size={15} aria-hidden="true" />
              <span>{isDownloading ? 'Opening...' : 'Download'}</span>
            </Button>
          )}
          {uploadButton}
        </div>
      )}
    </div>
  );
}

interface LoanDetailSheetProps {
  loan: Loan | null;
  onOpenChange: (open: boolean) => void;
  /** Called when an admin transitions a loan status via the state machine. */
  onDecision?: (loan: Loan, nextStatus: ApiLoanStatus, reason?: string) => void | Promise<void>;
  isSubmitting?: boolean;
  isLiveApi?: boolean;
  activeStatementRequest?: LoanStatementRequest | null;
  onDocumentIssued?: () => void;
}

function LoanDetailSheet({
  loan: selected,
  onOpenChange,
  onDecision,
  isSubmitting = false,
  isLiveApi = false,
  activeStatementRequest = null,
  onDocumentIssued,
}: LoanDetailSheetProps) {
  const loan = useRetainedValue(selected);
  const [draft, setDraft] = useState<{ loanId: string; targetStatus: ApiLoanStatus | ''; reason: string }>({
    loanId: '',
    targetStatus: '',
    reason: '',
  });
  const [statementNoteState, setStatementNoteState] = useState<{ loanId: string; note: string }>({
    loanId: '',
    note: '',
  });
  const [downloadingType, setDownloadingType] = useState<IssuedLoanDocumentType | null>(null);

  const {
    latestByType,
    openStatementRequest,
    isLoading: isDocumentsLoading,
    error: documentsError,
    retry: retryDocuments,
    uploadingType,
    issueDocument,
    getFreshDownloadUrl,
  } = useLoanDocuments({
    loanId: selected ? (loan?.id ?? null) : null,
    isLiveApi,
    initialOpenRequest: activeStatementRequest,
  });

  if (!loan) return null;

  const statementNote = statementNoteState.loanId === loan.id ? statementNoteState.note : '';

  async function handleDocumentUpload(documentType: IssuedLoanDocumentType, title: string, file: File) {
    if (!loan) return;
    const loanId = loan.id;
    if (!isLiveApi) {
      toast.success(`${title} uploaded`);
      return;
    }

    try {
      const noteToAttach = documentType === 'STATEMENT' ? statementNote.trim() || undefined : undefined;
      await issueDocument(documentType, file, noteToAttach);
      if (documentType === 'STATEMENT') {
        setStatementNoteState({ loanId, note: '' });
      }
      toast.success(
        documentType === 'STATEMENT' && openStatementRequest
          ? 'Loan statement issued and request marked fulfilled.'
          : `${title} issued to customer.`,
      );
      onDocumentIssued?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : `Unable to upload ${title.toLowerCase()}.`);
    }
  }

  async function handleDocumentDownload(documentType: IssuedLoanDocumentType) {
    setDownloadingType(documentType);
    try {
      const freshUrl = await getFreshDownloadUrl(documentType);
      const targetUrl = freshUrl ?? latestByType[documentType]?.downloadUrl;
      if (!targetUrl) {
        toast.error('Download link is not available yet.');
        return;
      }
      let safeProtocol = false;
      try {
        const parsed = new URL(targetUrl, window.location.origin);
        safeProtocol = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        safeProtocol = false;
      }
      if (!safeProtocol) {
        toast.error('Download link has an unsupported URL scheme.');
        return;
      }
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to open document download link.');
    } finally {
      setDownloadingType(null);
    }
  }

  const terms = getLoanTerms(loan);
  const currentApiStatus = toApiLoanStatus(loan.status);
  const activeDraft =
    draft.loanId === loan.id ? draft : { loanId: loan.id, targetStatus: currentApiStatus, reason: '' };
  const allowedTransitions = getAllowedLoanTransitions(currentApiStatus);
  const canDecide = currentApiStatus === 'UNDER_REVIEW' && Boolean(onDecision);
  const selectedMeta = activeDraft.targetStatus ? API_STATUS_META[activeDraft.targetStatus] : null;
  const trimmedReason = activeDraft.reason.trim() || undefined;

  return (
    <DetailSheet open={selected !== null} onOpenChange={onOpenChange}>
      <DetailSheetHeader
        icon={
          loan.category ? (
            <Image src={CATEGORY_ICON[loan.category]} alt="" width={20} height={20} />
          ) : (
            <Briefcase size={20} aria-hidden="true" />
          )
        }
        title={terms.productName}
        badge={<StatusBadge tone={LOAN_STATUS_TONE[loan.status]}>{LOAN_STATUS_LABEL[loan.status]}</StatusBadge>}
        subtitle={loan.reference}
        closeLabel="Close loan details"
      />

      <DetailSheetBody>
        <DetailAmount label="Amount requested" amount={loan.amount} />

        {onDecision && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <label htmlFor="loan-change-status" className="font-body text-sm font-bold text-ink-strong">
                Change status
              </label>
              {allowedTransitions.length > 0 ? (
                <Select
                  value={activeDraft.targetStatus}
                  onValueChange={(value) =>
                    setDraft({ loanId: loan.id, targetStatus: value as ApiLoanStatus, reason: activeDraft.reason })
                  }
                  disabled={isSubmitting}
                >
                  <SelectTrigger id="loan-change-status" className="h-12 rounded-lg border-neutral-50 bg-white px-4">
                    <SelectValue placeholder="Select next status">
                      {selectedMeta ? (
                        <span className="flex items-center gap-2.5">
                          <span aria-hidden="true" className={cn('size-2 rounded-full', selectedMeta.dotClass)} />
                          <span>{selectedMeta.label}</span>
                        </span>
                      ) : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {allowedTransitions.map((nextStatus) => {
                      const option = API_STATUS_META[nextStatus];
                      const adminOnly = isAdminOnlyLoanTransition(currentApiStatus, nextStatus);
                      return (
                        <SelectItem key={nextStatus} value={nextStatus}>
                          <span className="flex items-center gap-2.5">
                            <span aria-hidden="true" className={cn('size-2 rounded-full', option.dotClass)} />
                            <span>{option.label}</span>
                            {adminOnly && (
                              <span className="text-xs text-neutral-400">(Admin only)</span>
                            )}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <p className="rounded-lg border border-neutral-25 bg-white px-4 py-3 font-body text-xs text-neutral-400">
                  No further status transitions available from {LOAN_STATUS_LABEL[loan.status].toLowerCase()}.
                </p>
              )}
            </div>

            {allowedTransitions.length > 0 && (
              <>
                {activeDraft.targetStatus === 'REJECTED' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="loan-status-reason" className="font-body text-xs font-semibold text-neutral-600">
                      Reason (optional)
                    </label>
                    <textarea
                      id="loan-status-reason"
                      rows={2}
                      maxLength={500}
                      disabled={isSubmitting}
                      value={activeDraft.reason}
                      onChange={(event) =>
                        setDraft({
                          loanId: loan.id,
                          targetStatus: activeDraft.targetStatus,
                          reason: event.target.value,
                        })
                      }
                      placeholder="Add a note for the status history..."
                      className="w-full resize-none rounded-lg border border-neutral-50 bg-white px-4 py-2.5 font-body text-sm text-ink-strong outline-none placeholder:text-neutral-300 focus-visible:outline-3 focus-visible:outline-primary-200 disabled:opacity-60"
                    />
                  </div>
                )}

                {activeDraft.targetStatus && activeDraft.targetStatus !== currentApiStatus && (
                  <Button
                    type="button"
                    variant="coffee"
                    disabled={isSubmitting}
                    onClick={() =>
                      onDecision(loan, activeDraft.targetStatus as ApiLoanStatus, trimmedReason)
                    }
                    className="h-11 rounded-full font-body text-sm font-bold"
                  >
                    {isSubmitting
                      ? 'Updating status...'
                      : `Update to ${API_STATUS_META[activeDraft.targetStatus].label}`}
                  </Button>
                )}
              </>
            )}
          </div>
        )}

        <DetailCard>
          <DetailRow label="Customer" value={loan.customerName} />
          <DetailRow label="Email" value={loan.customerEmail} />
          <DetailRow label="Loan type" value={terms.loanType} />
          <DetailRow label="Product" value={terms.productName} />
          <DetailRow label="Purpose" value={terms.purpose} />
          <DetailRow label="Tenor" value={`${terms.tenorMonths} months`} />
          <DetailRow label="Interest rate" value={terms.interestRate} />
          <DetailRow label="Monthly repayment" value={formatNaira(terms.monthlyRepayment)} />
          <DetailRow label="Total repayable" value={formatNaira(terms.totalRepayable)} />
          <DetailRow label="Requested on" value={loan.requested} />
        </DetailCard>

        {/* Keyed on the loan so a previous loan's uploads never carry over. */}
        <section key={loan.id} aria-labelledby="loan-documents-title" className="mt-2 flex flex-col gap-3">
          <div>
            <h3 id="loan-documents-title" className="font-body text-base leading-[140%] font-semibold text-ink-strong">
              Documents for the customer
            </h3>
            <p className="mt-0.5 font-body text-[13px] leading-[150%] text-neutral-400">
              PDF, up to 5MB. The customer sees these in their loan details.
            </p>
          </div>

          {openStatementRequest && (
            <div className="rounded-subcard border border-warning-500/30 bg-warning-500/10 px-4 py-3">
              <p className="font-body text-xs font-bold text-ink-strong">
                Open statement request ({openStatementRequest.requestedOn})
              </p>
              <p className="mt-0.5 font-body text-xs text-neutral-600">
                {openStatementRequest.note
                  ? `Customer note: “${openStatementRequest.note}” — uploading a statement will automatically fulfill this request.`
                  : 'Uploading a loan statement will automatically mark this request as fulfilled.'}
              </p>
            </div>
          )}

          {isDocumentsLoading ? (
            <div className="flex flex-col gap-3" aria-label="Loading issued documents">
              {DOCUMENT_SLOTS.map((slot) => (
                <div
                  key={slot.type}
                  className="h-[70px] animate-pulse rounded-subcard border border-neutral-25 bg-cream"
                />
              ))}
            </div>
          ) : documentsError ? (
            <div className="flex items-center justify-between gap-3 rounded-subcard border border-neutral-25 bg-cream px-4 py-3">
              <p className="font-body text-xs text-error-600">{documentsError}</p>
              <Button
                type="button"
                variant="white"
                onClick={retryDocuments}
                className="h-8 shrink-0 rounded-full border border-neutral-50 px-3 font-body text-xs font-bold"
              >
                Retry
              </Button>
            </div>
          ) : (
            <>
              {DOCUMENT_SLOTS.map((slot) => {
                const issuedDocument = latestByType[slot.type];
                return (
                  <DocumentRow
                    key={slot.type}
                    title={slot.title}
                    documentType={slot.type}
                    issuedDocument={issuedDocument}
                    isUploading={uploadingType === slot.type}
                    isDownloading={downloadingType === slot.type}
                    onUpload={(file) => handleDocumentUpload(slot.type, slot.title, file)}
                    onDownload={issuedDocument ? () => handleDocumentDownload(slot.type) : undefined}
                  />
                );
              })}

              {isLiveApi && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="loan-statement-note" className="font-body text-xs font-semibold text-neutral-600">
                    Statement note (optional)
                  </label>
                  <input
                    id="loan-statement-note"
                    type="text"
                    maxLength={160}
                    disabled={uploadingType === 'STATEMENT'}
                    value={statementNote}
                    onChange={(event) =>
                      setStatementNoteState({ loanId: loan.id, note: event.target.value })
                    }
                    placeholder="e.g. Jan - Jun statement"
                    className="h-10 w-full rounded-lg border border-neutral-50 bg-white px-4 font-body text-sm text-ink-strong outline-none placeholder:text-neutral-300 focus-visible:outline-3 focus-visible:outline-primary-200 disabled:opacity-60"
                  />
                </div>
              )}
            </>
          )}
        </section>
      </DetailSheetBody>

      {canDecide && (
        <footer className="sticky bottom-0 mt-auto flex shrink-0 gap-3 border-t border-neutral-25 bg-cream px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            type="button"
            variant="white"
            disabled={isSubmitting}
            onClick={() => onDecision?.(loan, 'REJECTED', trimmedReason)}
            className="h-14 flex-1 rounded-full border border-neutral-50 font-body text-base font-bold text-error-600"
          >
            Decline
          </Button>
          <Button
            type="button"
            variant="coffee"
            disabled={isSubmitting}
            onClick={() => onDecision?.(loan, 'APPROVED', trimmedReason)}
            className="h-14 flex-1 rounded-full font-body text-base font-bold"
          >
            Approve
          </Button>
        </footer>
      )}
    </DetailSheet>
  );
}

export { LoanDetailSheet };
