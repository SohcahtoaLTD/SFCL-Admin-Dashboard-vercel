import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOANS_PER_PAGE,
  buildLoanQueryString,
  buildLoanSummary,
  buildStatementRequestsQueryString,
  collectAllLoanPages,
  mapLoanDto,
  normalizeLoanStatus,
  parseIssuedLoanDocumentsResponse,
  parseLoanDetailResponse,
  parseLoansReportResponse,
  parseLoansResponse,
  parseLoansSummaryResponse,
  parseLoanStatementRequestsResponse,
  parsePresignLoanDocumentResponse,
  parseStatementRequestsResponse,
  parseUploadLoanDocumentResponse,
} from './mappers';
import { buildLoanServerParams } from './hooks/useLoansTable';
import type { Loan, LoanDto } from './types/loan';

const SAMPLE_LOAN_DTO: LoanDto = {
  id: 'a7f2c110-1b2c-4d3e-8f9a-1234567890ab',
  applicationReference: 'LN00884284',
  loanType: 'DISTRIBUTOR_FINANCE',
  status: 'PENDING',
  userId: '48a57318-e01a-4594-a42b-d758a00726ca',
  businessId: null,
  loanAmount: 1195000,
  loanTenorInMonths: 12,
  loanPurpose: 'Inventory restock',
  repaymentFrequency: 'MONTHLY',
  totalRepaymentAmount: 1326450,
  totalInterest: 131450,
  monthlyRepayment: 110537.5,
  installmentAmount: 110537.5,
  bankoneLoanAccountNumber: null,
  bankoneBookingStatus: null,
  loanProduct: {
    id: 'b1c2d3e4-0000-0000-0000-000000000000',
    code: 'LN_205',
    name: 'Distributor Finance',
    loanType: 'DISTRIBUTOR_FINANCE',
    category: 'BUSINESS',
    interestRatePct: 54,
  },
  requiredLoanApplicationDocument: [],
  customer: {
    id: '48a57318-e01a-4594-a42b-d758a00726ca',
    firstName: 'Tunde',
    lastName: 'Bakare',
    fullName: 'Tunde Bakare',
    email: 'tunde.bakare@gmail.com',
    phone: '+2348057604751',
  },
  createdAt: '2026-10-22T09:15:00.000Z',
  updatedAt: '2026-10-22T09:15:00.000Z',
};

describe('loans mappers', () => {
  it('normalizes backend loan statuses', () => {
    expect(normalizeLoanStatus('PENDING')).toBe('pending');
    expect(normalizeLoanStatus('UNDER_REVIEW')).toBe('under-review');
    expect(normalizeLoanStatus('APPROVED')).toBe('approved');
    expect(normalizeLoanStatus('REJECTED')).toBe('rejected');
    expect(normalizeLoanStatus('DISBURSED')).toBe('disbursed');
    expect(normalizeLoanStatus('CLOSED')).toBe('closed');
    expect(normalizeLoanStatus('INITIALIZED')).toBe('initialized');
    expect(normalizeLoanStatus('DEFAULTED')).toBe('defaulted');
    expect(normalizeLoanStatus('WITHDRAWN')).toBe('withdrawn');
  });

  it('maps LoanDto to UI Loan view model', () => {
    const mapped = mapLoanDto(SAMPLE_LOAN_DTO);

    expect(mapped).toEqual({
      id: 'a7f2c110-1b2c-4d3e-8f9a-1234567890ab',
      customerName: 'Tunde Bakare',
      customerEmail: 'tunde.bakare@gmail.com',
      customerPhone: '+2348057604751',
      reference: 'LN00884284',
      category: 'BUSINESS',
      product: 'SMEs / Businesses',
      productName: 'Distributor Finance',
      loanType: 'Distributor Finance',
      amount: 1195000,
      tenor: '12 months',
      tenorMonths: 12,
      interestRatePct: 54,
      purpose: 'Inventory restock',
      repaymentFrequency: 'MONTHLY',
      monthlyRepayment: 110537.5,
      totalRepayable: 1326450,
      totalInterest: 131450,
      status: 'pending',
      requested: '22 Oct 2026',
      applicationDocuments: [],
    });
  });

  it('maps requiredLoanApplicationDocument and documentLinksExpireAt with safe URL validation', () => {
    const mapped = mapLoanDto({
      ...SAMPLE_LOAN_DTO,
      documentLinksExpireAt: '2026-12-04T16:00:00.000Z',
      requiredLoanApplicationDocument: [
        {
          id: 'doc-1',
          createdAt: '2026-11-20T10:17:08.912Z',
          updatedAt: '2026-11-20T10:17:27.000Z',
          deletedAt: null,
          documentName: 'Passport Photograph',
          documentStatus: 'PENDING',
          required: true,
          fileName: 'passport-photograph.jpeg',
          viewUrl: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/doc.jpeg',
          downloadUrl: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/doc.jpeg?dl=1',
        },
        {
          id: 'doc-2',
          createdAt: '2026-11-20T10:17:08.912Z',
          updatedAt: '2026-11-20T10:17:27.000Z',
          deletedAt: null,
          documentName: 'Bank Statement',
          documentStatus: 'PENDING',
          required: false,
          fileName: null,
          viewUrl: 'javascript:alert(1)',
          downloadUrl: null,
        },
      ],
    });

    expect(mapped.documentLinksExpireAt).toBe('2026-12-04T16:00:00.000Z');
    expect(mapped.applicationDocuments).toHaveLength(2);
    expect(mapped.applicationDocuments?.[0]).toEqual({
      id: 'doc-1',
      documentName: 'Passport Photograph',
      documentStatus: 'PENDING',
      required: true,
      fileName: 'passport-photograph.jpeg',
      uploadedAt: '20 Nov 2026',
      viewUrl: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/doc.jpeg',
      downloadUrl: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/doc.jpeg?dl=1',
    });
    expect(mapped.applicationDocuments?.[1]?.viewUrl).toBeNull();
  });

  it('parses GET /api/loans/admin/summary response envelope', () => {
    const parsed = parseLoansSummaryResponse({
      success: true,
      data: {
        totalApplications: 24,
        inReviewCount: 14,
        statusCounts: {
          INITIALIZED: 4,
          PENDING: 14,
          UNDER_REVIEW: 0,
          APPROVED: 1,
          REJECTED: 0,
          DISBURSED: 0,
          CLOSED: 1,
          DEFAULTED: 0,
          WITHDRAWN: 4,
        },
        categories: [
          {
            category: 'BUSINESS',
            title: 'SMEs / Businesses',
            totalApplications: 10,
            productCount: 5,
            inReviewCount: 5,
          },
          {
            category: 'PERSONAL',
            title: 'Personal Loans',
            totalApplications: 8,
            productCount: 4,
            inReviewCount: 3,
          },
          {
            category: 'LEASE',
            title: 'Lease',
            totalApplications: 3,
            productCount: 3,
            inReviewCount: 3,
          },
          {
            category: 'PUBLIC_SECTOR',
            title: 'Public Sector',
            totalApplications: 3,
            productCount: 3,
            inReviewCount: 3,
          },
        ],
      },
      meta: {
        timestamp: '2026-11-17T15:57:00.000Z',
        statusCode: 200,
      },
    });

    expect(parsed.totalApplications).toBe(24);
    expect(parsed.inReviewCount).toBe(14);
    expect(parsed.statusCounts.PENDING).toBe(14);
    expect(parsed.categories).toHaveLength(4);
    expect(parsed.categories[0]).toEqual({
      category: 'BUSINESS',
      title: 'SMEs / Businesses',
      totalApplications: 10,
      productCount: 5,
      inReviewCount: 5,
    });
  });

  it('parses GET /api/loans paginated response envelope', () => {
    const parsed = parseLoansResponse({
      success: true,
      data: [SAMPLE_LOAN_DTO],
      meta: {
        timestamp: '2026-11-17T15:57:00.000Z',
        statusCode: 200,
        pagination: {
          total: 10,
          page: 1,
          perPage: 10,
          lastPage: 1,
        },
      },
    });

    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].reference).toBe('LN00884284');
    expect(parsed.meta).toEqual({
      total: 10,
      page: 1,
      perPage: 10,
      lastPage: 1,
    });
  });

  it('throws on malformed API payloads', () => {
    expect(() => parseLoansSummaryResponse(null)).toThrow('Unable to load loans summary. Please try again.');
    expect(() => parseLoansSummaryResponse({ success: true })).toThrow('Unable to load loans summary. Please try again.');
    expect(() => parseLoansResponse(null)).toThrow('Unable to load loans. Please try again.');
    expect(() => parseLoansResponse({ success: true })).toThrow('Unable to load loans. Please try again.');
  });

  it('builds sanitized query strings and server params', () => {
    expect(buildLoanQueryString()).toBe(`page=1&per_page=${DEFAULT_LOANS_PER_PAGE}`);

    const query = buildLoanQueryString({
      category: 'BUSINESS',
      status: 'PENDING',
      loanType: 'DISTRIBUTOR_FINANCE',
      page: 2,
      per_page: 10,
    });
    expect(query).toBe('page=2&per_page=10&category=BUSINESS&status=PENDING&loanType=DISTRIBUTOR_FINANCE');

    expect(
      buildLoanServerParams({
        page: 3,
        category: 'PERSONAL',
        status: 'APPROVED',
      }),
    ).toEqual({
      page: 3,
      per_page: DEFAULT_LOANS_PER_PAGE,
      category: 'PERSONAL',
      status: 'APPROVED',
    });
  });
});

describe('loan statement & document mappers', () => {
  it('builds statement requests query string with defaults and valid status', () => {
    expect(buildStatementRequestsQueryString()).toBe('status=REQUESTED&page=1&per_page=25');
    expect(
      buildStatementRequestsQueryString({ status: 'FULFILLED', page: 2, per_page: 15 }),
    ).toBe('status=FULFILLED&page=2&per_page=15');
  });

  it('parses admin statement requests queue response with requestedByName and meta', () => {
    const result = parseStatementRequestsResponse({
      success: true,
      data: {
        data: [
          {
            id: '9b2a4d1e-7c33-4a56-9123-111111111111',
            createdAt: '2026-11-18T17:30:00.000Z',
            updatedAt: '2026-11-18T17:30:00.000Z',
            deletedAt: null,
            loanApplicationId: '3f9a1c2d-8888-4444-aaaa-222222222222',
            requestedBy: '00000000-0000-4000-8000-000000000001',
            requestedByName: 'Tunde Bakare',
            status: 'REQUESTED',
            note: 'January 2026 to June 2026',
            fulfilledDocumentId: null,
            fulfilledAt: null,
            fulfilledBy: null,
          },
        ],
        meta: { page: 1, per_page: 25, total: 26 },
      },
    });

    expect(result.meta).toEqual({ page: 1, perPage: 25, total: 26, lastPage: 2 });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      id: '9b2a4d1e-7c33-4a56-9123-111111111111',
      loanApplicationId: '3f9a1c2d-8888-4444-aaaa-222222222222',
      requestedByName: 'Tunde Bakare',
      status: 'REQUESTED',
      note: 'January 2026 to June 2026',
      requestedOn: '18 Nov 2026',
      fulfilledOn: null,
    });
  });

  it('parses per-loan statement requests list', () => {
    const result = parseLoanStatementRequestsResponse({
      success: true,
      data: [
        {
          id: 'req-1',
          createdAt: '2026-11-18T17:30:00.000Z',
          updatedAt: '2026-11-18T17:30:00.000Z',
          deletedAt: null,
          loanApplicationId: 'loan-1',
          requestedBy: 'user-1',
          status: 'REQUESTED',
          note: null,
          fulfilledDocumentId: null,
          fulfilledAt: null,
          fulfilledBy: null,
        },
      ],
    });

    expect(result[0]?.requestedByName).toBe('Customer');
    expect(result[0]?.status).toBe('REQUESTED');
  });

  it('maps snake_case issued documents to camelCase domain objects', () => {
    const docs = parseIssuedLoanDocumentsResponse({
      success: true,
      data: [
        {
          id: 'doc-1',
          document_type: 'STATEMENT',
          file_name: 'loan-statement.pdf',
          note: 'Jan - Jun statement',
          statement_request_id: 'req-1',
          issued_at: '2026-11-18T17:35:00.000Z',
          download_url: 'https://example.com/signed.pdf',
        },
      ],
    });

    expect(docs).toEqual([
      {
        id: 'doc-1',
        documentType: 'STATEMENT',
        fileName: 'loan-statement.pdf',
        note: 'Jan - Jun statement',
        statementRequestId: 'req-1',
        issuedAt: '2026-11-18T17:35:00.000Z',
        issuedOn: '18 Nov 2026',
        downloadUrl: 'https://example.com/signed.pdf',
      },
    ]);
  });

  it('parses presign document response', () => {
    const presign = parsePresignLoanDocumentResponse({
      success: true,
      data: {
        key: 'loans/2026/11/staff/file.pdf',
        storedPath: 'loans/2026/11/staff/file.pdf',
        url: 'https://s3.example.com/put',
        mimeType: 'application/pdf',
      },
    });

    expect(presign.key).toBe('loans/2026/11/staff/file.pdf');
    expect(presign.url).toBe('https://s3.example.com/put');
  });

  it('parses direct upload document response', () => {
    const uploaded = parseUploadLoanDocumentResponse({
      success: true,
      data: {
        documentKey: 'loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf',
        key: 'loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf',
        storedPath: 'loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf',
        documentType: 'SUPPORTING_DOCUMENT',
        fileName: 'loan-statement.pdf',
        mimeType: 'application/pdf',
        url: 'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com/loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf',
      },
    });

    expect(uploaded.documentKey).toBe('loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf');
    expect(uploaded.key).toBe('loans/2026/11/staff-user-id/5f4e3d2c-loan-statement.pdf');
    expect(uploaded.documentType).toBe('SUPPORTING_DOCUMENT');
    expect(uploaded.fileName).toBe('loan-statement.pdf');
  });

  it('parses single loan detail response', () => {
    const loan = parseLoanDetailResponse({
      success: true,
      data: SAMPLE_LOAN_DTO,
    });

    expect(loan.customerName).toBe('Tunde Bakare');
    expect(loan.reference).toBe('LN00884284');
    expect(loan.status).toBe('pending');
  });

  it('parses loan details object for individual lease, corporate lease, and employment loans', () => {
    const individualLease = parseLoanDetailResponse({
      success: true,
      data: {
        ...SAMPLE_LOAN_DTO,
        loanType: 'FINANCE_LEASE',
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
      },
    });
    expect(individualLease.details).toEqual({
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
    });

    const employmentLoan = parseLoanDetailResponse({
      success: true,
      data: {
        ...SAMPLE_LOAN_DTO,
        loanType: 'PERSONAL',
        details: {
          kind: 'EMPLOYMENT',
          required: true,
          applicantType: null,
          business: null,
          employment: {
            employerName: 'Acme Corp Ltd',
            jobTitle: 'Analyst',
            employmentType: 'FULL_TIME',
            monthlyNetSalary: 350000,
          },
          otherIncome: {
            monthlyRevenue: 'BETWEEN 500K TO 2M',
            averageMonthlyTurnover: 600000,
            existingObligations: 'NO',
          },
        },
      },
    });
    expect(employmentLoan.details?.kind).toBe('EMPLOYMENT');
    expect(employmentLoan.details?.employment?.employerName).toBe('Acme Corp Ltd');
    expect(employmentLoan.details?.employment?.monthlyNetSalary).toBe(350000);
    expect(employmentLoan.details?.otherIncome?.averageMonthlyTurnover).toBe(600000);
  });

  it('computes loan card summary from a list of loans', () => {
    const loans: Loan[] = [
      {
        id: '1',
        customerName: 'A',
        customerEmail: 'a@test.com',
        reference: 'LN1',
        category: 'BUSINESS',
        product: 'SMEs / Businesses',
        productName: 'Distributor Finance',
        amount: 100000,
        tenor: '12 months',
        status: 'pending',
        requested: '22 Oct 2026',
      },
      {
        id: '2',
        customerName: 'B',
        customerEmail: 'b@test.com',
        reference: 'LN2',
        category: 'BUSINESS',
        product: 'SMEs / Businesses',
        productName: 'distributor finance',
        amount: 200000,
        tenor: '6 months',
        status: 'under-review',
        requested: '23 Oct 2026',
      },
      {
        id: '3',
        customerName: 'C',
        customerEmail: 'c@test.com',
        reference: 'LN3',
        category: 'BUSINESS',
        product: 'SMEs / Businesses',
        productName: 'Working Capital',
        amount: 300000,
        tenor: '6 months',
        status: 'approved',
        requested: '24 Oct 2026',
      },
      {
        id: '4',
        customerName: 'D',
        customerEmail: 'd@test.com',
        reference: 'LN4',
        category: 'PERSONAL',
        product: 'Personal Loans',
        productName: 'Salary Advance',
        amount: 50000,
        tenor: '3 months',
        status: 'initialized',
        requested: '25 Oct 2026',
      },
      {
        id: '5',
        customerName: 'E',
        customerEmail: 'e@test.com',
        reference: 'LN5',
        category: 'LEASE',
        product: 'Lease',
        productName: 'Equipment Lease',
        amount: 500000,
        tenor: '24 months',
        status: 'disbursed',
        requested: '26 Oct 2026',
      },
    ];

    const summary = buildLoanSummary(loans);

    expect(summary.totalApplications).toBe(5);
    expect(summary.inReviewCount).toBe(2);
    expect(summary.statusCounts).toMatchObject({
      INITIALIZED: 1,
      PENDING: 1,
      UNDER_REVIEW: 1,
      APPROVED: 1,
      DISBURSED: 1,
      REJECTED: 0,
      CLOSED: 0,
      DEFAULTED: 0,
      WITHDRAWN: 0,
    });
    expect(summary.categories).toEqual([
      {
        category: 'BUSINESS',
        title: 'SMEs / Businesses',
        totalApplications: 3,
        productCount: 2,
        inReviewCount: 2,
      },
      {
        category: 'PERSONAL',
        title: 'Personal Loans',
        totalApplications: 1,
        productCount: 1,
        inReviewCount: 0,
      },
      {
        category: 'LEASE',
        title: 'Lease',
        totalApplications: 1,
        productCount: 1,
        inReviewCount: 0,
      },
      {
        category: 'PUBLIC_SECTOR',
        title: 'Public Sector',
        totalApplications: 0,
        productCount: 0,
        inReviewCount: 0,
      },
    ]);
  });

  it('collects all pages of loans when lastPage > 1', async () => {
    const sampleLoan = mapLoanDto(SAMPLE_LOAN_DTO);
    const calls: Array<{ page: number; perPage: number }> = [];

    const all = await collectAllLoanPages(async (page, perPage) => {
      calls.push({ page, perPage });
      return {
        data: [{ ...sampleLoan, id: `loan-${page}` }],
        meta: { total: 3, page, perPage, lastPage: 3 },
      };
    });

    expect(calls).toEqual([
      { page: 1, perPage: 100 },
      { page: 2, perPage: 100 },
      { page: 3, perPage: 100 },
    ]);
    expect(all.map((item) => item.id)).toEqual(['loan-1', 'loan-2', 'loan-3']);
  });

  it('parses GET /api/user/admin/reports/loans response envelope', () => {
    const summary = parseLoansReportResponse({
      success: true,
      data: {
        categories: [
          {
            category: 'PERSONAL',
            totalApplications: 47,
            inReview: 10,
            active: 30,
            activeAmount: 150000000,
            byStatus: { DISBURSED: 30, PENDING: 10, CLOSED: 7 },
          },
          {
            category: 'LEASE',
            totalApplications: 25,
            inReview: 4,
            active: 21,
            activeAmount: 195200000,
            byStatus: { DISBURSED: 21, UNDER_REVIEW: 4 },
          },
        ],
        byLoanType: [
          { loanType: 'PERSONAL', category: 'PERSONAL', totalApplications: 47, inReview: 10, active: 30, activeAmount: 150000000 },
          { loanType: 'FINANCE_LEASE', category: 'LEASE', totalApplications: 25, inReview: 4, active: 21, activeAmount: 195200000 },
        ],
        totals: { totalApplications: 106, inReview: 19, statementRequests: 28 },
      },
    });

    expect(summary.totalApplications).toBe(106);
    expect(summary.inReviewCount).toBe(19);
    expect(summary.statusCounts.DISBURSED).toBe(51);
    expect(summary.statusCounts.PENDING).toBe(10);
    expect(summary.statusCounts.UNDER_REVIEW).toBe(4);
    expect(summary.categories).toEqual([
      {
        category: 'PERSONAL',
        title: 'Personal Loans',
        totalApplications: 47,
        productCount: 1,
        inReviewCount: 10,
      },
      {
        category: 'LEASE',
        title: 'Lease',
        totalApplications: 25,
        productCount: 1,
        inReviewCount: 4,
      },
    ]);
  });
});
