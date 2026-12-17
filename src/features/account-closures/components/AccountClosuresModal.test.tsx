// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountClosureRecord } from '../types/account-closure';
import { AccountClosuresModal } from './AccountClosuresModal';

vi.mock('@/lib/auth-session-client', () => ({ notifyAuthenticationFailure: vi.fn() }));
const showSuccessToast = vi.hoisted(() => vi.fn());
vi.mock('@/lib/notify', () => ({ showSuccessToast }));

const ID = '6f1c2a9e-3b7d-4e2a-9c1f-2d8e5a7b4c10';
const USER_ID = '85390dc2-669a-4662-825c-d88c28ddee2a';

const apiRecord = {
  id: ID,
  user_id: USER_ID,
  status: 'PENDING',
  reason: "I'm moving to another app",
  recommended_by: null,
  recommended_by_email: null,
  recommended_at: null,
  recommend_note: null,
  decided_by: null,
  decided_by_email: null,
  decided_at: null,
  decision_note: null,
  checks: null,
  created_at: '2026-12-17T09:12:45.120Z',
  updated_at: '2026-12-17T09:12:45.120Z',
};

const initialRecord: AccountClosureRecord = {
  id: ID,
  userId: USER_ID,
  status: 'PENDING',
  reason: "I'm moving to another app",
  recommendedBy: null,
  recommendedByEmail: null,
  recommendedAt: null,
  recommendNote: null,
  decidedBy: null,
  decidedByEmail: null,
  decidedAt: null,
  decisionNote: null,
  checks: null,
  checksNow: null,
  canCloseNow: null,
  reminder: null,
  createdAt: apiRecord.created_at,
  updatedAt: apiRecord.updated_at,
};

function envelope(data: unknown) {
  return Response.json({ success: true, data: { success: true, data } });
}

function mockApi(detail: Record<string, unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === 'POST') {
      return envelope({ ...apiRecord, status: 'DECLINED', decision_note: 'x' });
    }
    if (url.includes('?status=PENDING')) return envelope([apiRecord]);
    if (url.includes('?status=')) return envelope([]);
    return envelope({ ...apiRecord, ...detail });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderModal(props: Partial<Parameters<typeof AccountClosuresModal>[0]> = {}) {
  return render(
    <AccountClosuresModal
      open
      onOpenChange={vi.fn()}
      initialRecords={[initialRecord]}
      customers={{ [USER_ID]: { name: 'Bayo Salami', email: 'bayo.salami@gmail.com' } }}
      canReview
      canApprove={false}
      staffEmail="reviewer@example.com"
      {...props}
    />,
  );
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(cleanup);

describe('AccountClosuresModal', () => {
  it('disables recommending while a live check fails', async () => {
    mockApi({
      checks_now: [
        { check: 'loans', ok: true, detail: 'No open loans' },
        { check: 'balance', ok: false, detail: '******4821: balance is not zero' },
      ],
      can_close_now: false,
    });
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: /Bayo Salami/ }));
    expect(await screen.findByText('******4821: balance is not zero')).toBeTruthy();

    const recommend = screen.getByRole('button', { name: 'Recommend for approval' });
    expect((recommend as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/checks didn’t pass/)).toBeTruthy();
  });

  it('asks for a note before recommending', async () => {
    const fetchMock = mockApi({ checks_now: [], can_close_now: true });
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: /Bayo Salami/ }));
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Recommend for approval' }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Recommend for approval' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recommend for approval' }));

    expect(await screen.findByText('Write at least 10 characters.')).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('declines with the chosen reason, then closes with a toast', async () => {
    const fetchMock = mockApi({ checks_now: [], can_close_now: true });
    const onOpenChange = vi.fn();
    renderModal({ onOpenChange });

    fireEvent.click(screen.getByRole('button', { name: /Bayo Salami/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    expect(screen.getByRole('heading', { name: /Decline DEL-6F1C2A\?/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Has a running investment' }));
    fireEvent.change(screen.getByLabelText(/Message to the customer/), {
      target: { value: 'Wait until it matures' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Decline request' }));

    await waitFor(() =>
      expect(showSuccessToast).toHaveBeenCalledWith(
        'DEL-6F1C2A declined. The customer can sign in again.',
      ),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(String(post?.[0])).toContain(`/account-closures/${ID}/decline`);
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      note: 'Has a running investment. Wait until it matures',
    });
  });

  it('does not let an admin approve their own recommendation', async () => {
    mockApi({
      status: 'RECOMMENDED',
      recommended_by_email: 'reviewer@example.com',
      recommended_at: '2026-12-17T09:25:00.000Z',
      checks_now: [],
      can_close_now: true,
    });
    renderModal({
      initialRecords: [{ ...initialRecord, status: 'RECOMMENDED' }],
      canApprove: true,
    });

    fireEvent.click(screen.getByRole('button', { name: /Bayo Salami/ }));
    expect(await screen.findByText(/a different admin has to approve it/)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Approve and close account' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
