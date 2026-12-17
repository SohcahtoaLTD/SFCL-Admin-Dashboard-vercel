// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as loanDetailsHook from '../hooks/useLoanDetails';
import * as loanDocumentsHook from '../hooks/useLoanDocuments';
import type { Loan } from '../types/loan';
import { LoanDetailSheet } from './LoanDetailSheet';

vi.mock('../hooks/useLoanDocuments', () => ({
  useLoanDocuments: vi.fn(),
}));
vi.mock('../hooks/useLoanDetails', () => ({
  useLoanDetails: vi.fn(() => ({ details: null, isLoading: false })),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_LOAN: Loan = {
  id: 'loan-1',
  customerName: 'Tunde Bakare',
  customerEmail: 'tunde.bakare@gmail.com',
  reference: 'LN00884284',
  category: 'BUSINESS',
  product: 'SMEs/Businesses',
  productName: 'Distributor Finance',
  amount: 1195000,
  tenor: '12 months',
  status: 'disbursed',
  requested: '22 Oct 2026',
};

function mockUseLoanDocuments(overrides: Partial<ReturnType<typeof loanDocumentsHook.useLoanDocuments>> = {}) {
  const issueDocument = vi.fn().mockResolvedValue(undefined);
  vi.mocked(loanDocumentsHook.useLoanDocuments).mockReturnValue({
    latestByType: {},
    openStatementRequest: null,
    isLoading: false,
    error: null,
    retry: vi.fn(),
    uploadingType: null,
    issueDocument,
    getFreshDownloadUrl: vi.fn().mockResolvedValue(null),
    ...overrides,
  });
  return { issueDocument };
}

describe('LoanDetailSheet', () => {
  it('stages a loan statement file with an optional note and submits on Issue statement', async () => {
    const { issueDocument } = mockUseLoanDocuments();
    const onDocumentIssued = vi.fn();

    render(
      <LoanDetailSheet
        loan={SAMPLE_LOAN}
        onOpenChange={vi.fn()}
        isLiveApi
        onDocumentIssued={onDocumentIssued}
      />,
    );

    expect(screen.queryByLabelText('Statement note (optional)')).toBeNull();

    const statementInput = screen.getByLabelText('Choose a file for Loan statement') as HTMLInputElement;
    const statementFile = new File(['%PDF-1.4'], 'jan-jun-statement.pdf', { type: 'application/pdf' });
    fireEvent.change(statementInput, { target: { files: [statementFile] } });

    expect(issueDocument).not.toHaveBeenCalled();
    expect(screen.getByText('jan-jun-statement.pdf')).toBeTruthy();

    const noteInput = screen.getByLabelText('Statement note (optional)') as HTMLInputElement;
    fireEvent.change(noteInput, { target: { value: '  Congratulations on your loan  ' } });

    fireEvent.click(screen.getByRole('button', { name: 'Issue statement' }));

    await waitFor(() => {
      expect(issueDocument).toHaveBeenCalledWith('STATEMENT', statementFile, 'Congratulations on your loan');
      expect(onDocumentIssued).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.queryByText('jan-jun-statement.pdf')).toBeNull();
      expect(screen.queryByLabelText('Statement note (optional)')).toBeNull();
    });
  });

  it('discards a staged loan statement when Cancel is clicked', () => {
    const { issueDocument } = mockUseLoanDocuments();

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    const statementInput = screen.getByLabelText('Choose a file for Loan statement') as HTMLInputElement;
    const statementFile = new File(['%PDF-1.4'], 'statement.pdf', { type: 'application/pdf' });
    fireEvent.change(statementInput, { target: { files: [statementFile] } });

    fireEvent.change(screen.getByLabelText('Statement note (optional)'), {
      target: { value: 'Draft note' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(issueDocument).not.toHaveBeenCalled();
    expect(screen.queryByText('statement.pdf')).toBeNull();
    expect(screen.queryByLabelText('Statement note (optional)')).toBeNull();
  });

  it('uploads loan offer letter immediately on file selection', async () => {
    const { issueDocument } = mockUseLoanDocuments();

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    const offerInput = screen.getByLabelText('Choose a file for Loan offer letter') as HTMLInputElement;
    const offerFile = new File(['%PDF-1.4'], 'offer-letter.pdf', { type: 'application/pdf' });
    fireEvent.change(offerInput, { target: { files: [offerFile] } });

    await waitFor(() => {
      expect(issueDocument).toHaveBeenCalledWith('OFFER_LETTER', offerFile, undefined);
    });
  });

  it('shows applicant type and other income for an individual lease', () => {
    mockUseLoanDocuments();
    vi.mocked(loanDetailsHook.useLoanDetails).mockReturnValue({
      isLoading: false,
      applicationDocuments: [],
      documentLinksExpireAt: null,
      refresh: vi.fn().mockResolvedValue(null),
      details: {
        kind: 'OTHER_INCOME',
        required: false,
        applicantType: 'INDIVIDUAL',
        business: null,
        employment: null,
        otherIncome: {
          monthlyRevenue: 'BELOW 500K',
          averageMonthlyTurnover: 250000,
          existingObligations: 'YES',
        },
      },
    });

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    expect(screen.getByText('Applicant type')).toBeTruthy();
    expect(screen.getByText('Individual')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Other income' })).toBeTruthy();
    expect(screen.getByText('Below ₦500k')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Business details' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Employment details' })).toBeNull();
  });

  it('shows applicant type and business details for a corporate lease', () => {
    mockUseLoanDocuments();
    vi.mocked(loanDetailsHook.useLoanDetails).mockReturnValue({
      isLoading: false,
      applicationDocuments: [],
      documentLinksExpireAt: null,
      refresh: vi.fn().mockResolvedValue(null),
      details: {
        kind: 'BUSINESS',
        required: true,
        applicantType: 'CORPORATE',
        business: {
          businessName: 'Jane Stores Ltd',
          rcNumber: 'RC1234567',
          businessAddress: '2 Allen Ave, Ikeja',
          dateOfIncorporation: '2020-01-01',
          yearsInOperation: '3_5_YEARS',
          monthlyRevenue: 'BETWEEN 500K TO 2M',
          repaymentFrequency: 'MONTHLY',
          averageMonthlyTurnover: 1500000,
          industrySector: 'RETAIL_AND_COMMERCE',
          businessType: 'LIMITED_LIABILITY',
          disbursementMethod: 'SELF',
          existingObligations: 'NO',
          tinNumber: '12345678-0001',
        },
        employment: null,
        otherIncome: null,
      },
    });

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    expect(screen.getByText('Company')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Business details' })).toBeTruthy();
    expect(screen.getByText('Jane Stores Ltd')).toBeTruthy();
    expect(screen.getByText('RC1234567')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Other income' })).toBeNull();
  });

  it('shows both employment details and other income for employment loans when otherIncome is present', () => {
    mockUseLoanDocuments();
    vi.mocked(loanDetailsHook.useLoanDetails).mockReturnValue({
      isLoading: false,
      applicationDocuments: [],
      documentLinksExpireAt: null,
      refresh: vi.fn().mockResolvedValue(null),
      details: {
        kind: 'EMPLOYMENT',
        required: true,
        applicantType: null,
        business: null,
        employment: {
          employerName: 'Acme Corp Ltd',
          employerAddress: '1 Marina, Lagos',
          workEmail: 'jane@acme.com',
          jobTitle: 'Analyst',
          employeeNumber: 'E-1001',
          employmentType: 'FULL_TIME',
          dateOfEmployment: '2022-03-01',
          yearsWithEmployer: '1_2_YEARS',
          monthlyNetSalary: 350000,
        },
        otherIncome: {
          monthlyRevenue: 'BELOW 500K',
          averageMonthlyTurnover: 250000,
          existingObligations: 'NO',
        },
      },
    });

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    expect(screen.getByRole('heading', { name: 'Employment details' })).toBeTruthy();
    expect(screen.getByText('Acme Corp Ltd')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Other income' })).toBeTruthy();
    expect(screen.queryByText('Applicant type')).toBeNull();
  });

  it('renders submitted application documents from GET /api/loans/:id with View and Download actions', () => {
    mockUseLoanDocuments();
    vi.mocked(loanDetailsHook.useLoanDetails).mockReturnValue({
      isLoading: false,
      details: null,
      documentLinksExpireAt: '2026-12-04T18:00:00.000Z',
      refresh: vi.fn().mockResolvedValue(null),
      applicationDocuments: [
        {
          id: 'app-doc-1',
          documentName: 'Passport Photograph',
          documentStatus: 'PENDING',
          required: true,
          fileName: 'passport-photograph.jpeg',
          uploadedAt: '20 Nov 2026',
          viewUrl: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/passport.jpeg',
          downloadUrl:
            'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/passport.jpeg?dl=1',
        },
        {
          id: 'app-doc-2',
          documentName: 'Utility Bill',
          documentStatus: 'PENDING',
          required: false,
          fileName: null,
          uploadedAt: null,
          viewUrl: null,
          downloadUrl: null,
        },
      ],
    });

    render(<LoanDetailSheet loan={SAMPLE_LOAN} onOpenChange={vi.fn()} isLiveApi />);

    expect(screen.getByRole('heading', { name: 'Application documents' })).toBeTruthy();
    expect(screen.getByText('1 of 2 submitted by the applicant.')).toBeTruthy();
    expect(screen.getByText('Passport Photograph')).toBeTruthy();
    expect(screen.getByText('passport-photograph.jpeg · 20 Nov 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'View' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download' })).toBeTruthy();
    expect(screen.getByText('Utility Bill')).toBeTruthy();
  });
});
