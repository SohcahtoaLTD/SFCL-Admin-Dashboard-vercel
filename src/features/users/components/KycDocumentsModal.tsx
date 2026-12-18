'use client';

import { useState } from 'react';
import { DocumentDownload, DocumentText } from 'iconsax-reactjs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { EmptyState, EmptyStateIllustration } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomerKycDocument } from '../types/user';

export interface KycDocumentsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName: string;
  tier?: string | null;
  documents: CustomerKycDocument[];
  expectedCount?: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onDownloadDocument?: (document: CustomerKycDocument) => Promise<void> | void;
  onDownloadAll?: (documents: CustomerKycDocument[]) => Promise<void> | void;
}

export function KycDocumentsModal({
  open,
  onOpenChange,
  customerName,
  tier,
  documents,
  expectedCount,
  loading = false,
  error = null,
  onRetry,
  onDownloadDocument,
  onDownloadAll,
}: KycDocumentsModalProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const countText =
    documents.length > 0
      ? expectedCount
        ? `${documents.length} of ${expectedCount} documents on file`
        : `${documents.length} ${documents.length === 1 ? 'document' : 'documents'} on file`
      : error
        ? 'Documents unavailable'
        : 'No documents on file yet';
  const subtitle = `${countText}${tier ? ` · ${tier}` : ''}`;

  async function handleDownloadOne(doc: CustomerKycDocument) {
    setActionError(null);
    if (!onDownloadDocument) {
      setActionError('KYC document downloads are not yet connected to the backend API.');
      return;
    }
    setDownloadingId(doc.id);
    try {
      await onDownloadDocument(doc);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to download document.');
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDownloadAll() {
    if (documents.length === 0) return;
    setActionError(null);
    if (!onDownloadAll) {
      setActionError('Bulk KYC document download is not yet connected to the backend API.');
      return;
    }
    setDownloadingAll(true);
    try {
      await onDownloadAll(documents);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to download documents.');
    } finally {
      setDownloadingAll(false);
    }
  }

  const isBusy = downloadingAll || downloadingId !== null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isBusy) {
          if (!nextOpen) setActionError(null);
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent
        size="details"
        showCloseButton={!isBusy}
        className="flex flex-col gap-0 bg-cream sm:max-w-[647px]"
      >
        <div className="shrink-0 px-5 pt-5 pb-3 pr-14 sm:px-6 sm:pt-6 sm:pb-4">
          <DialogTitle className="font-display text-xl leading-tight font-extrabold text-ink-strong sm:text-2xl">
            KYC documents · {customerName}
          </DialogTitle>
          <DialogDescription className="mt-1 font-body text-xs font-medium text-neutral-400 sm:text-[13px]">
            {subtitle}
          </DialogDescription>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-4 sm:px-6 sm:pb-5">
          {actionError && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-error-200 bg-error-50 px-3.5 py-2.5 font-body text-xs font-medium text-error-700"
            >
              {actionError}
            </p>
          )}

          {loading ? (
            <div
              className="flex flex-col gap-3"
              aria-busy="true"
              aria-label="Loading KYC documents"
            >
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-25 bg-base-white/80 px-4 py-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <Skeleton className="size-11 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-4 w-44" />
                      <Skeleton className="h-3 w-64" />
                    </div>
                  </div>
                  <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              size="sm"
              heading="Unable to load KYC documents"
              description={error}
              onRetry={onRetry}
              className="min-h-[200px] px-4 py-8"
            />
          ) : documents.length === 0 ? (
            <EmptyState
              size="sm"
              illustration={<EmptyStateIllustration variant="transactions" className="max-w-44" />}
              heading="No KYC documents available"
              description="Uploaded identity, address, and registration documents for this customer will appear here once synced."
              className="min-h-[200px] px-4 py-8"
            />
          ) : (
            <ul className="flex flex-col gap-3.5">
              {documents.map((doc) => {
                const isRowDownloading = downloadingId === doc.id;
                const metadata = [
                  doc.fileName,
                  doc.fileType,
                  doc.fileSize,
                  doc.identificationNumber ? `ID ${doc.identificationNumber}` : null,
                  doc.uploadedAt ? `uploaded ${doc.uploadedAt}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <li
                    key={doc.id}
                    className="flex flex-col gap-3 rounded-2xl border border-neutral-25 bg-base-white/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-neutral-25/80 text-ink-strong">
                        <DocumentText size={20} variant="Linear" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-body text-sm font-bold text-ink-strong sm:text-[15px]">
                          {doc.title}
                        </p>
                        <p
                          className="mt-0.5 truncate font-body text-xs text-neutral-400"
                          title={metadata}
                        >
                          {metadata}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="white"
                      size="sm"
                      disabled={isBusy}
                      loading={isRowDownloading}
                      onClick={() => void handleDownloadOne(doc)}
                      className="h-10 shrink-0 gap-2 rounded-full border-neutral-50 px-4 font-body text-xs font-bold text-ink-strong sm:text-[13px]"
                    >
                      <DocumentDownload size={16} variant="Linear" aria-hidden="true" />
                      Download
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-neutral-25 bg-cream px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-body text-xs text-neutral-400 sm:text-[13px]">
            Every download is logged in the audit trail.
          </p>
          <Button
            type="button"
            variant="white"
            size="sm"
            disabled={documents.length === 0 || isBusy}
            loading={downloadingAll}
            onClick={() => void handleDownloadAll()}
            className="h-10 shrink-0 gap-2 rounded-full border-neutral-50 px-5 font-body text-xs font-bold text-ink-strong sm:text-[13px]"
          >
            <DocumentDownload size={16} variant="Linear" aria-hidden="true" />
            Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
