// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NeedsAttentionPanel } from './NeedsAttentionPanel';

afterEach(cleanup);

describe('NeedsAttentionPanel', () => {
  it('renders the three attention items in order with counts, subtitles, and links', () => {
    render(
      <NeedsAttentionPanel
        counts={{
          loansInReview: 19,
          incompleteRegistrations: 28,
          loanStatementRequests: 28,
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Needs attention' })).toBeTruthy();

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(3);

    expect(links[0]?.getAttribute('href')).toBe('/loans');
    expect(links[0]?.textContent).toContain('19 loan requests in review');
    expect(links[0]?.textContent).toContain('Waiting for a decision');

    expect(links[1]?.getAttribute('href')).toBe('/customers');
    expect(links[1]?.textContent).toContain('28 incomplete registrations');
    expect(links[1]?.textContent).toContain("Customers who didn't finish sign-up");

    expect(links[2]?.getAttribute('href')).toBe('/loans?view=statement-requests');
    expect(links[2]?.textContent).toContain('28 loan statement requests');
    expect(links[2]?.textContent).toContain('Customers who requested for their loan statement');
  });

  it('formats singular labels and falls back to 0 when counts are null', () => {
    render(
      <NeedsAttentionPanel
        counts={{
          loansInReview: 1,
          incompleteRegistrations: null,
          loanStatementRequests: 1,
        }}
      />,
    );

    expect(screen.getByText('1 loan request in review')).toBeTruthy();
    expect(screen.getByText('0 incomplete registrations')).toBeTruthy();
    expect(screen.getByText('1 loan statement request')).toBeTruthy();
  });
});
