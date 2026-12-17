'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Briefcase, Download } from 'lucide-react';
import { DocumentDownload, DocumentText, Eye } from 'iconsax-reactjs';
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
import { useLoanDetails } from '../hooks/useLoanDetails';
import { useLoanDocuments } from '../hooks/useLoanDocuments';
import { formatLoanDate } from '../mappers';
import type {
  ApiLoanStatus,
  IssuedLoanDocument,
  IssuedLoanDocumentType,
  Loan,
  LoanApplicationDetails,
  LoanApplicationDocument,
  LoanBusinessDetails,
  LoanEmploymentDetails,
  LoanOtherIncomeDetails,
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
  issuedDocument?: IssuedLoanDocument;
  isUploading: boolean;
  isDownloading: boolean;
  onUpload: (file: File) => void;
  onDownload?: () => void;
  stagedFile?: File | null;
  note?: string;
  onNoteChange?: (note: string) => void;
  onConfirmStage?: () => void;
  onCancelStage?: () => void;
}

function DocumentRow({
  title,
  issuedDocument,
  isUploading,
  isDownloading,
  onUpload,
  onDownload,
  stagedFile,
  note,
  onNoteChange,
  onConfirmStage,
  onCancelStage,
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
        {!issuedDocument && !stagedFile && uploadButton}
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
      {issuedDocument && !stagedFile && (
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
      {stagedFile && onConfirmStage && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirmStage();
          }}
          className="flex flex-col gap-3 border-t border-neutral-25 pt-3"
        >
          <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-50 bg-white px-3 py-2">
            <div className="min-w-0">
              <p className="font-body text-[11px] font-semibold text-neutral-400">Selected file</p>
              <p title={stagedFile.name} className="truncate font-body text-sm font-semibold text-ink-strong">
                {stagedFile.name}
              </p>
            </div>
            <Button
              type="button"
              variant="white"
              disabled={isUploading}
              onClick={() => inputRef.current?.click()}
              className="h-8 shrink-0 rounded-full border border-neutral-50 px-3 font-body text-xs font-bold"
            >
              Change file
            </Button>
          </div>

          {onNoteChange && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="loan-statement-note" className="font-body text-xs font-semibold text-neutral-600">
                Statement note (optional)
              </label>
              <input
                id="loan-statement-note"
                type="text"
                maxLength={160}
                disabled={isUploading}
                value={note ?? ''}
                onChange={(event) => onNoteChange(event.target.value)}
                placeholder="e.g. Jan - Jun statement"
                className="h-10 w-full rounded-lg border border-neutral-50 bg-white px-4 font-body text-sm text-ink-strong outline-none placeholder:text-neutral-300 focus-visible:outline-3 focus-visible:outline-primary-200 disabled:opacity-60"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onCancelStage && (
              <Button
                type="button"
                variant="white"
                disabled={isUploading}
                onClick={onCancelStage}
                className="h-10 rounded-full border border-neutral-50 px-4 font-body text-sm font-bold"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="coffee"
              disabled={isUploading}
              className="h-10 rounded-full px-5 font-body text-sm font-bold"
            >
              {isUploading ? 'Issuing...' : 'Issue statement'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

const REVENUE_RANGE_LABEL: Record<string, string> = {
  'BELOW 500K': 'Below ₦500k',
  'BETWEEN 500K TO 2M': '₦500k – ₦2M',
  'BETWEEN 2M TO 10M': '₦2M – ₦10M',
  'ABOVE 10M': 'Above ₦10M',
};

function formatDetailEnum(value: string | null | undefined): string {
  if (!value) return '—';
  const normalized = value.trim().toUpperCase();
  if (!normalized) return '—';
  if (normalized in REVENUE_RANGE_LABEL) return REVENUE_RANGE_LABEL[normalized];
  if (normalized === 'YES') return 'Yes';
  if (normalized === 'NO') return 'No';
  if (normalized === 'INDIVIDUAL') return 'Individual';
  if (normalized === 'CORPORATE') return 'Company';
  const yearsRange = normalized.match(/^(\d+)_(\d+)_YEARS$/);
  if (yearsRange) return `${yearsRange[1]}–${yearsRange[2]} years`;
  return normalized
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function BusinessDetailsSection({ business }: { business: LoanBusinessDetails | null }) {
  return (
    <section aria-labelledby="loan-business-details-title" className="flex flex-col gap-2">
      <h3
        id="loan-business-details-title"
        className="font-body text-base leading-[140%] font-semibold text-ink-strong"
      >
        Business details
      </h3>
      {business ? (
        <DetailCard>
          {business.businessName && <DetailRow label="Business name" value={business.businessName} />}
          {business.rcNumber && <DetailRow label="RC number" value={business.rcNumber} />}
          {business.tinNumber && <DetailRow label="TIN" value={business.tinNumber} />}
          {business.businessType && (
            <DetailRow label="Business type" value={formatDetailEnum(business.businessType)} />
          )}
          {business.industrySector && (
            <DetailRow label="Industry sector" value={formatDetailEnum(business.industrySector)} />
          )}
          {business.dateOfIncorporation && (
            <DetailRow
              label="Date of incorporation"
              value={formatLoanDate(business.dateOfIncorporation)}
            />
          )}
          {business.yearsInOperation && (
            <DetailRow
              label="Years in operation"
              value={formatDetailEnum(business.yearsInOperation)}
            />
          )}
          {business.businessAddress && (
            <DetailRow label="Business address" value={business.businessAddress} />
          )}
          {business.monthlyRevenue && (
            <DetailRow label="Monthly revenue" value={formatDetailEnum(business.monthlyRevenue)} />
          )}
          {business.averageMonthlyTurnover !== null && (
            <DetailRow
              label="Avg. monthly turnover"
              value={formatNaira(business.averageMonthlyTurnover)}
            />
          )}
          {business.existingObligations && (
            <DetailRow
              label="Existing obligations"
              value={formatDetailEnum(business.existingObligations)}
            />
          )}
          {business.disbursementMethod && (
            <DetailRow
              label="Disbursement method"
              value={formatDetailEnum(business.disbursementMethod)}
            />
          )}
        </DetailCard>
      ) : (
        <p className="rounded-subcard border border-neutral-25 bg-cream px-4 py-3 font-body text-xs text-neutral-400">
          No business details submitted yet.
        </p>
      )}
    </section>
  );
}

function EmploymentDetailsSection({ employment }: { employment: LoanEmploymentDetails | null }) {
  return (
    <section aria-labelledby="loan-employment-details-title" className="flex flex-col gap-2">
      <h3
        id="loan-employment-details-title"
        className="font-body text-base leading-[140%] font-semibold text-ink-strong"
      >
        Employment details
      </h3>
      {employment ? (
        <DetailCard>
          {employment.employerName && <DetailRow label="Employer" value={employment.employerName} />}
          {employment.jobTitle && <DetailRow label="Job title" value={employment.jobTitle} />}
          {employment.employmentType && (
            <DetailRow label="Employment type" value={formatDetailEnum(employment.employmentType)} />
          )}
          {employment.employeeNumber && (
            <DetailRow label="Employee number" value={employment.employeeNumber} />
          )}
          {employment.workEmail && <DetailRow label="Work email" value={employment.workEmail} />}
          {employment.dateOfEmployment && (
            <DetailRow
              label="Date of employment"
              value={formatLoanDate(employment.dateOfEmployment)}
            />
          )}
          {employment.yearsWithEmployer && (
            <DetailRow
              label="Years with employer"
              value={formatDetailEnum(employment.yearsWithEmployer)}
            />
          )}
          {employment.monthlyNetSalary !== null && (
            <DetailRow label="Monthly net salary" value={formatNaira(employment.monthlyNetSalary)} />
          )}
          {employment.employerAddress && (
            <DetailRow label="Employer address" value={employment.employerAddress} />
          )}
        </DetailCard>
      ) : (
        <p className="rounded-subcard border border-neutral-25 bg-cream px-4 py-3 font-body text-xs text-neutral-400">
          No employment details submitted yet.
        </p>
      )}
    </section>
  );
}

function OtherIncomeSection({ otherIncome }: { otherIncome: LoanOtherIncomeDetails | null }) {
  return (
    <section aria-labelledby="loan-other-income-title" className="flex flex-col gap-2">
      <h3
        id="loan-other-income-title"
        className="font-body text-base leading-[140%] font-semibold text-ink-strong"
      >
        Other income
      </h3>
      {otherIncome ? (
        <DetailCard>
          {otherIncome.monthlyRevenue && (
            <DetailRow label="Monthly revenue" value={formatDetailEnum(otherIncome.monthlyRevenue)} />
          )}
          {otherIncome.averageMonthlyTurnover !== null && (
            <DetailRow
              label="Avg. monthly turnover"
              value={formatNaira(otherIncome.averageMonthlyTurnover)}
            />
          )}
          {otherIncome.existingObligations && (
            <DetailRow
              label="Existing obligations"
              value={formatDetailEnum(otherIncome.existingObligations)}
            />
          )}
        </DetailCard>
      ) : (
        <p className="rounded-subcard border border-neutral-25 bg-cream px-4 py-3 font-body text-xs text-neutral-400">
          No other income details provided.
        </p>
      )}
    </section>
  );
}

function LoanApplicationDetailsSections({
  details,
  isLoading,
}: {
  details: LoanApplicationDetails | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div
        className="h-[110px] animate-pulse rounded-subcard border border-neutral-25 bg-cream"
        aria-label="Loading application details"
      />
    );
  }
  if (!details) return null;

  const showBusiness = details.kind === 'BUSINESS';
  const showEmployment = details.kind === 'EMPLOYMENT';
  const showOtherIncome =
    details.kind === 'OTHER_INCOME' ||
    (details.kind === 'EMPLOYMENT' && details.otherIncome !== null);

  if (!showBusiness && !showEmployment && !showOtherIncome) return null;

  return (
    <>
      {showBusiness && <BusinessDetailsSection business={details.business} />}
      {showEmployment && <EmploymentDetailsSection employment={details.employment} />}
      {showOtherIncome && <OtherIncomeSection otherIncome={details.otherIncome} />}
    </>
  );
}

function LoanApplicationDocumentsSection({
  documents,
  isLoading,
  busyDocId,
  onOpenDocument,
}: {
  documents: LoanApplicationDocument[];
  isLoading: boolean;
  busyDocId: string | null;
  onOpenDocument: (doc: LoanApplicationDocument, mode: 'view' | 'download') => void;
}) {
  if (isLoading) {
    return (
      <section aria-label="Loading application documents" className="mt-2 flex flex-col gap-3">
        <div className="h-5 w-44 animate-pulse rounded bg-neutral-50" />
        <div className="h-[68px] animate-pulse rounded-subcard border border-neutral-25 bg-cream" />
        <div className="h-[68px] animate-pulse rounded-subcard border border-neutral-25 bg-cream" />
      </section>
    );
  }

  if (documents.length === 0) return null;

  const uploadedCount = documents.filter((doc) => Boolean(doc.viewUrl || doc.downloadUrl)).length;

  return (
    <section aria-labelledby="loan-application-documents-title" className="mt-2 flex flex-col gap-3">
      <div>
        <h3
          id="loan-application-documents-title"
          className="font-body text-base leading-[140%] font-semibold text-ink-strong"
        >
          Application documents
        </h3>
        <p className="mt-0.5 font-body text-[13px] leading-[150%] text-neutral-400">
          {uploadedCount} of {documents.length} submitted by the applicant.
        </p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {documents.map((doc) => {
          const hasFile = Boolean(doc.viewUrl || doc.downloadUrl);
          const isBusy = busyDocId === doc.id;
          const subtitle = hasFile
            ? [doc.fileName ?? 'Uploaded file', doc.uploadedAt].filter(Boolean).join(' · ')
            : 'Not uploaded yet';

          return (
            <li
              key={doc.id}
              className="flex flex-col gap-3 rounded-subcard border border-neutral-25 bg-cream p-3"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-50 text-ink-strong"
                >
                  <DocumentText size={18} variant="Linear" color="currentColor" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate font-body text-sm leading-[140%] font-bold text-ink-strong">
                      {doc.documentName}
                    </p>
                    {doc.required && (
                      <span className="rounded-full bg-neutral-25 px-2 py-0.5 font-body text-[10px] font-semibold text-neutral-500">
                        Required
                      </span>
                    )}
                  </div>
                  <p
                    title={subtitle}
                    className="mt-0.5 truncate font-body text-xs leading-[140%] text-neutral-400"
                  >
                    {subtitle}
                  </p>
                </div>
              </div>

              {hasFile && (
                <div className="flex flex-wrap items-center justify-end gap-2 pl-13">
                  {doc.viewUrl && (
                    <Button
                      type="button"
                      variant="white"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onOpenDocument(doc, 'view')}
                      className="h-9 gap-1.5 rounded-full border border-neutral-50 px-3.5 font-body text-xs font-bold text-ink-strong"
                    >
                      <Eye size={14} variant="Linear" color="currentColor" aria-hidden="true" />
                      View
                    </Button>
                  )}
                  {(doc.downloadUrl || doc.viewUrl) && (
                    <Button
                      type="button"
                      variant="white"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onOpenDocument(doc, 'download')}
                      className="h-9 gap-1.5 rounded-full border border-neutral-50 px-3.5 font-body text-xs font-bold text-ink-strong"
                    >
                      <DocumentDownload
                        size={14}
                        variant="Linear"
                        color="currentColor"
                        aria-hidden="true"
                      />
                      {isBusy ? 'Opening...' : 'Download'}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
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
  const [stagedStatementState, setStagedStatementState] = useState<{
    loanId: string;
    file: File | null;
    note: string;
  }>({
    loanId: '',
    file: null,
    note: '',
  });
  const [downloadingType, setDownloadingType] = useState<IssuedLoanDocumentType | null>(null);
  const [openingAppDocId, setOpeningAppDocId] = useState<string | null>(null);

  const {
    details: loanDetails,
    applicationDocuments = [],
    documentLinksExpireAt = null,
    isLoading: isDetailsLoading,
    refresh: refreshLoanDetails,
  } = useLoanDetails({
    loanId: selected ? (loan?.id ?? null) : null,
    initialDetails: loan?.details,
    initialApplicationDocuments: loan?.applicationDocuments,
    initialDocumentLinksExpireAt: loan?.documentLinksExpireAt,
    isLiveApi,
  });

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

  const stagedStatementFile = stagedStatementState.loanId === loan.id ? stagedStatementState.file : null;
  const statementNote = stagedStatementState.loanId === loan.id ? stagedStatementState.note : '';

  async function handleDocumentUpload(documentType: IssuedLoanDocumentType, title: string, file: File) {
    if (!loan) return;
    const loanId = loan.id;
    if (!isLiveApi) {
      if (documentType === 'STATEMENT') {
        setStagedStatementState({ loanId, file: null, note: '' });
      }
      toast.success(`${title} uploaded`);
      return;
    }

    try {
      const noteToAttach = documentType === 'STATEMENT' ? statementNote.trim() || undefined : undefined;
      await issueDocument(documentType, file, noteToAttach);
      if (documentType === 'STATEMENT') {
        setStagedStatementState({ loanId, file: null, note: '' });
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

  async function handleOpenApplicationDocument(
    doc: LoanApplicationDocument,
    mode: 'view' | 'download',
  ) {
    setOpeningAppDocId(doc.id);
    try {
      let targetDoc = doc;
      if (documentLinksExpireAt) {
        const expiresMs = Date.parse(documentLinksExpireAt);
        if (Number.isFinite(expiresMs) && expiresMs - Date.now() < 60_000) {
          const refreshed = await refreshLoanDetails();
          targetDoc =
            refreshed?.find(
              (item) => item.id === doc.id || item.documentName === doc.documentName,
            ) ?? doc;
        }
      }
      const url =
        mode === 'download'
          ? (targetDoc.downloadUrl ?? targetDoc.viewUrl)
          : (targetDoc.viewUrl ?? targetDoc.downloadUrl);
      if (!url) {
        toast.error('Document link is unavailable. Please try again.');
        return;
      }
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      if (mode === 'download' && targetDoc.fileName) {
        anchor.download = targetDoc.fileName;
      }
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      toast.error('Unable to open document. Please try again.');
    } finally {
      setOpeningAppDocId(null);
    }
  }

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
          {loanDetails?.applicantType && (
            <DetailRow
              label="Applicant type"
              value={formatDetailEnum(loanDetails.applicantType)}
            />
          )}
          <DetailRow label="Purpose" value={terms.purpose} />
          <DetailRow label="Tenor" value={`${terms.tenorMonths} months`} />
          <DetailRow label="Interest rate" value={terms.interestRate} />
          <DetailRow label="Monthly repayment" value={formatNaira(terms.monthlyRepayment)} />
          <DetailRow label="Total repayable" value={formatNaira(terms.totalRepayable)} />
          <DetailRow label="Requested on" value={loan.requested} />
        </DetailCard>

        <LoanApplicationDetailsSections details={loanDetails} isLoading={isDetailsLoading} />

        <LoanApplicationDocumentsSection
          documents={applicationDocuments}
          isLoading={isDetailsLoading}
          busyDocId={openingAppDocId}
          onOpenDocument={(doc, mode) => void handleOpenApplicationDocument(doc, mode)}
        />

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
                const isStatement = slot.type === 'STATEMENT';
                return (
                  <DocumentRow
                    key={slot.type}
                    title={slot.title}
                    issuedDocument={issuedDocument}
                    isUploading={uploadingType === slot.type}
                    isDownloading={downloadingType === slot.type}
                    onUpload={(file) => {
                      if (isStatement) {
                        setStagedStatementState({
                          loanId: loan.id,
                          file,
                          note: statementNote,
                        });
                        return;
                      }
                      void handleDocumentUpload(slot.type, slot.title, file);
                    }}
                    onDownload={issuedDocument ? () => handleDocumentDownload(slot.type) : undefined}
                    stagedFile={isStatement ? stagedStatementFile : null}
                    note={isStatement ? statementNote : undefined}
                    onNoteChange={
                      isStatement
                        ? (nextNote) =>
                            setStagedStatementState((current) => ({
                              loanId: loan.id,
                              file: current.loanId === loan.id ? current.file : null,
                              note: nextNote,
                            }))
                        : undefined
                    }
                    onConfirmStage={
                      isStatement && stagedStatementFile
                        ? () => void handleDocumentUpload(slot.type, slot.title, stagedStatementFile)
                        : undefined
                    }
                    onCancelStage={
                      isStatement
                        ? () => setStagedStatementState({ loanId: loan.id, file: null, note: '' })
                        : undefined
                    }
                  />
                );
              })}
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
