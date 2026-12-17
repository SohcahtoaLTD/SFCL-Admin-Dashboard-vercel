// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CustomerKycDocument } from '../types/user';
import { KycDocumentsModal } from './KycDocumentsModal';

afterEach(cleanup);

const DOCS: CustomerKycDocument[] = [
  {
    id: 'doc-1',
    title: 'Government ID · NIN slip',
    fileName: 'nin-slip-chinedu-okafor.jpg',
    fileType: 'JPG',
    fileSize: '1.4 MB',
    uploadedAt: '23 Oct 2026',
  },
  {
    id: 'doc-2',
    title: 'Proof of address · utility bill',
    fileName: 'utility-bill-chinedu-okafor.pdf',
    fileType: 'PDF',
    fileSize: '2.1 MB',
    uploadedAt: '25 Oct 2026',
  },
];

describe('KycDocumentsModal', () => {
  it('renders documents and invokes single and bulk download handlers', async () => {
    const onDownloadDocument = vi.fn().mockResolvedValue(undefined);
    const onDownloadAll = vi.fn().mockResolvedValue(undefined);

    render(
      <KycDocumentsModal
        open
        onOpenChange={vi.fn()}
        customerName="Chinedu Okafor"
        tier="Tier 2"
        documents={DOCS}
        expectedCount={4}
        onDownloadDocument={onDownloadDocument}
        onDownloadAll={onDownloadAll}
      />,
    );

    expect(screen.getByRole('heading', { name: 'KYC documents · Chinedu Okafor' })).toBeTruthy();
    expect(screen.getByText('2 of 4 documents on file · Tier 2')).toBeTruthy();
    expect(screen.getByText('Government ID · NIN slip')).toBeTruthy();
    expect(screen.getByText('Every download is logged in the audit trail.')).toBeTruthy();

    const downloadButtons = screen.getAllByRole('button', { name: 'Download' });
    expect(downloadButtons).toHaveLength(3); // 2 rows + 1 footer

    fireEvent.click(downloadButtons[0]);
    await waitFor(() => {
      expect(onDownloadDocument).toHaveBeenCalledWith(DOCS[0]);
    });

    fireEvent.click(downloadButtons[2]);
    await waitFor(() => {
      expect(onDownloadAll).toHaveBeenCalledWith(DOCS);
    });
  });

  it('renders an empty state and disables bulk download when no documents exist', () => {
    render(
      <KycDocumentsModal
        open
        onOpenChange={vi.fn()}
        customerName="Chinedu Okafor"
        tier="Tier 2"
        documents={[]}
      />,
    );

    expect(screen.getByText('No KYC documents available')).toBeTruthy();
    const footerDownload = screen.getByRole('button', { name: 'Download' });
    expect(footerDownload.hasAttribute('disabled')).toBe(true);
  });

  it('shows a failed load in place of the list, with Try again', () => {
    const onRetry = vi.fn();
    render(
      <KycDocumentsModal
        open
        onOpenChange={vi.fn()}
        customerName="Chinedu Okafor"
        documents={[]}
        error="Unable to load KYC documents."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Unable to load KYC documents' })).toBeTruthy();
    expect(screen.queryByText('No KYC documents available')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
