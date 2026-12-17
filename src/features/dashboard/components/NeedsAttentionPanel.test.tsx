// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NeedsAttentionPanel } from './NeedsAttentionPanel';

afterEach(cleanup);

describe('NeedsAttentionPanel', () => {
  it('renders all attention links and approval/inspection triggers in order with counts and subtitles', () => {
    render(
      <NeedsAttentionPanel
        counts={{
          loansInReview: 19,
          kycCorrectionsPending: 2,
          legalHoldsPending: 4,
          loanWithdrawalRequests: 5,
          frozenAccounts: 3,
          loanStatementRequests: 28,
          openSupportRequests: 13,
          unassignedSupportRequests: 7,
          failedTransactions: 28,
          incompleteRegistrations: 27,
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Needs attention' })).toBeTruthy();

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(6);

    expect(links[0]?.getAttribute('href')).toBe('/loans?status=in-review');
    expect(links[0]?.textContent).toContain('19 loan requests in review');
    expect(links[0]?.textContent).toContain('Waiting for a decision');

    const kycButton = screen.getByRole('button', { name: /2 KYC corrections to approve/i });
    expect(kycButton.textContent).toContain('Requested by other admins');

    const holdsButton = screen.getByRole('button', { name: /4 legal holds to approve/i });
    expect(holdsButton.textContent).toContain("Records aren't held until approved");

    expect(links[1]?.getAttribute('href')).toBe('/loans?status=withdrawn');
    expect(links[1]?.textContent).toContain('5 loan withdrawal requests');

    expect(links[2]?.getAttribute('href')).toBe('/customers?status=frozen');
    expect(links[2]?.textContent).toContain('3 frozen accounts');

    expect(links[3]?.getAttribute('href')).toBe('/loans?view=statement-requests');
    expect(links[3]?.textContent).toContain('28 loan statement requests');

    expect(links[4]?.getAttribute('href')).toBe('/support');
    expect(links[4]?.textContent).toContain('13 open support requests');
    expect(links[4]?.textContent).toContain('7 not assigned to anyone yet');

    const failedButton = screen.getByRole('button', { name: /28 failed transactions/i });
    expect(failedButton.textContent).toContain('Check for repeat failures');

    expect(links[5]?.getAttribute('href')).toBe('/customers?status=pending');
    expect(links[5]?.textContent).toContain('27 incomplete registrations');
  });

  it('formats singular labels, hides legal holds when lacks audit access, and falls back to 0 when counts are null', () => {
    render(
      <NeedsAttentionPanel
        showLegalHolds={false}
        counts={{
          loansInReview: 1,
          incompleteRegistrations: null,
          loanStatementRequests: 1,
          kycCorrectionsPending: 1,
          loanWithdrawalRequests: 1,
          openSupportRequests: 1,
          failedTransactions: 1,
        }}
      />,
    );

    expect(screen.getByText('1 loan request in review')).toBeTruthy();
    expect(screen.getByText('1 KYC correction to approve')).toBeTruthy();
    expect(screen.queryByText(/legal hold/i)).toBeNull();
    expect(screen.getByText('1 loan withdrawal request')).toBeTruthy();
    expect(screen.getByText('1 open support request')).toBeTruthy();
    expect(screen.getByText('1 failed transaction')).toBeTruthy();
    expect(screen.getByText('0 incomplete registrations')).toBeTruthy();
    expect(screen.getByText('1 loan statement request')).toBeTruthy();
  });

  it('shows 100+ when the corrections list is at its 100-record limit', () => {
    render(
      <NeedsAttentionPanel
        counts={{
          loansInReview: 0,
          incompleteRegistrations: 0,
          loanStatementRequests: 0,
          kycCorrectionsPending: 100,
        }}
      />,
    );

    expect(screen.getByText('100+ KYC corrections to approve')).toBeTruthy();
  });
});
