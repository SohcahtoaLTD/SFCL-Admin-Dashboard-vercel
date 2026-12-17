import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authenticatedServerFetch = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/auth-session', () => ({ authenticatedServerFetch }));

const { DELETE, GET, PATCH, POST } = await import('./route');

const SUPPORT_ID = '6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const CUSTOMER_ID = '0a1b2c3d-4e5f-4061-8273-94a5b6c7d8e9';

function call(handler: typeof GET, method: string, path: string, body?: string): Promise<Response> {
  const url = `https://admin.example.test/api/authenticated${path}`;
  const request = new Request(url, {
    method,
    headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
    ...(body ? { body } : {}),
  });
  return handler(request, { params: Promise.resolve({ path: path.slice(1).split('/') }) });
}

describe('authenticated API proxy allowlist', () => {
  beforeEach(() => {
    authenticatedServerFetch.mockResolvedValue(Response.json({ success: true }));
  });
  afterEach(() => authenticatedServerFetch.mockReset());

  it('passes the support queue, a request, and its update through', async () => {
    expect((await call(GET, 'GET', '/api/user/admin/support-requests')).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/support-requests/${SUPPORT_ID}`)).status).toBe(
      200,
    );
    expect(
      (
        await call(
          PATCH,
          'PATCH',
          `/api/user/admin/support-requests/${SUPPORT_ID}`,
          JSON.stringify({ action: 'NOTE', note: 'Checked the transfer' }),
        )
      ).status,
    ).toBe(200);
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(3);
  });

  it('only reads the support queue', async () => {
    expect((await call(POST, 'POST', '/api/user/admin/support-requests', '{}')).status).toBe(404);
  });

  it('allows admin report summaries, customer detail tabs, and customer status updates with strict methods', async () => {
    expect((await call(GET, 'GET', '/api/user/admin/reports/loans')).status).toBe(200);
    expect((await call(GET, 'GET', '/api/user/admin/reports/customers')).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/transactions`)).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/investments`)).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/loans`)).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/status-history`)).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/documents`)).status).toBe(200);
    expect(
      (
        await call(
          PATCH,
          'PATCH',
          `/api/user/admin/customers/${CUSTOMER_ID}/status`,
          JSON.stringify({ action: 'DEACTIVATE', reason: 'Reported compromised device' }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/customers/${CUSTOMER_ID}/freeze`,
          JSON.stringify({
            reason_code: 'SUSPECTED_FRAUD',
            reason: 'Customer called from registered number; ticket #1234',
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/customers/${CUSTOMER_ID}/unfreeze`,
          JSON.stringify({ reason: 'Called the customer and confirmed identity' }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/kyc-corrections/users/${CUSTOMER_ID}`,
          JSON.stringify({
            address: '12 Adeola Odeku Street, Victoria Island',
            reason: 'Customer moved house; confirmed on call',
            evidence_ref: 'Utility bill, ticket SUP-1301',
          }),
        )
      ).status,
    ).toBe(200);
    expect((await call(GET, 'GET', '/api/user/admin/kyc-corrections')).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/kyc-corrections/${SUPPORT_ID}`)).status).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/kyc-corrections/${SUPPORT_ID}/approve`,
          JSON.stringify({ note: 'Verified against utility bill' }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/kyc-corrections/${SUPPORT_ID}/reject`,
          JSON.stringify({ note: 'Document was blurry' }),
        )
      ).status,
    ).toBe(200);
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(15);

    expect((await call(POST, 'POST', '/api/user/admin/reports/customers', '{}')).status).toBe(404);
    expect((await call(PATCH, 'PATCH', `/api/user/user/${CUSTOMER_ID}`, '{}')).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/user/${CUSTOMER_ID}`)).status).toBe(404);
    expect((await call(POST, 'POST', '/api/user/admin/kyc-corrections', '{}')).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/kyc-corrections/users/${CUSTOMER_ID}`)).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/kyc-corrections/${SUPPORT_ID}/approve`)).status).toBe(404);
    expect((await call(POST, 'POST', `/api/user/admin/customers/${CUSTOMER_ID}/documents`, '{}')).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/status`)).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/freeze`)).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/unfreeze`)).status).toBe(404);
  });

  it('allows audit trail event search, full detail, and legal hold lifecycle routes with strict methods', async () => {
    const EVENT_ID = '3b9e6c1a-7d2f-4e8b-a1c5-9f0d2e4b6a8c';
    const HOLD_ID = 'a4f1c9e2-6b3d-4e7a-9c8b-1d2e3f4a5b6c';

    expect((await call(GET, 'GET', '/api/user/admin/audit/events')).status).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/audit/events/${EVENT_ID}/full`)).status).toBe(
      200,
    );
    expect((await call(GET, 'GET', '/api/user/admin/audit/holds')).status).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          '/api/user/admin/audit/holds',
          JSON.stringify({
            case_id: 'INC-2026-0042',
            reason: 'Suspected account takeover',
            from: '2026-11-01T00:00:00Z',
            to: '2026-12-08T00:00:00Z',
          }),
        )
      ).status,
    ).toBe(200);
    expect((await call(GET, 'GET', `/api/user/admin/audit/holds/${HOLD_ID}`)).status).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/audit/holds/${HOLD_ID}/approve`,
          JSON.stringify({ note: 'Scope checked with Legal' }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          POST,
          'POST',
          `/api/user/admin/audit/holds/${HOLD_ID}/reject`,
          JSON.stringify({ note: 'Range too broad' }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          PATCH,
          'PATCH',
          `/api/user/admin/audit/holds/${HOLD_ID}/release`,
          JSON.stringify({ note: 'Investigation closed' }),
        )
      ).status,
    ).toBe(200);
    expect((await call(GET, 'GET', '/api/user/admin/reports/transactions')).status).toBe(200);
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(9);

    expect((await call(POST, 'POST', '/api/user/admin/audit/events', '{}')).status).toBe(404);
    expect((await call(POST, 'POST', `/api/user/admin/audit/events/${EVENT_ID}/full`, '{}')).status).toBe(404);
    expect((await call(PATCH, 'PATCH', `/api/user/admin/audit/holds/${HOLD_ID}`, '{}')).status).toBe(404);
    expect((await call(PATCH, 'PATCH', `/api/user/admin/audit/holds/${HOLD_ID}/approve`, '{}')).status).toBe(404);
    expect((await call(POST, 'POST', `/api/user/admin/audit/holds/${HOLD_ID}/release`, '{}')).status).toBe(404);
  });

  it('allows the account closure queue, detail, and decisions with strict methods', async () => {
    const CLOSURE_ID = '6f1c2a9e-3b7d-4e2a-9c1f-2d8e5a7b4c10';
    const base = '/api/user/admin/account-closures';
    expect((await call(GET, 'GET', base)).status).toBe(200);
    expect((await call(GET, 'GET', `${base}/${CLOSURE_ID}`)).status).toBe(200);
    for (const action of ['recommend', 'approve', 'decline']) {
      expect(
        (await call(POST, 'POST', `${base}/${CLOSURE_ID}/${action}`, JSON.stringify({ note: 'ok' })))
          .status,
      ).toBe(200);
    }
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(5);

    expect((await call(POST, 'POST', base, '{}')).status).toBe(404);
    expect((await call(GET, 'GET', `${base}/${CLOSURE_ID}/approve`)).status).toBe(404);
    expect((await call(POST, 'POST', `${base}/${CLOSURE_ID}/close`, '{}')).status).toBe(404);
    expect((await call(DELETE, 'DELETE', `${base}/${CLOSURE_ID}`)).status).toBe(404);
    expect((await call(GET, 'GET', `${base}/not-a-uuid`)).status).toBe(404);
  });

  it('only flips an admin status from a PATCH, sent upstream as the GET the API expects', async () => {
    const path = `/api/user/admin/toggle/${CUSTOMER_ID}`;
    expect((await call(GET, 'GET', path)).status).toBe(404);
    expect(authenticatedServerFetch).not.toHaveBeenCalled();

    expect((await call(PATCH, 'PATCH', path)).status).toBe(200);
    const [target, init] = authenticatedServerFetch.mock.calls[0];
    expect(target).toBe(path);
    expect(init.method).toBe('GET');
    expect(init.retry).toBe(false);
    expect(init).not.toHaveProperty('body');
  });

  it('deletes a single admin by ID only', async () => {
    expect((await call(DELETE, 'DELETE', `/api/user/admin/${CUSTOMER_ID}`)).status).toBe(200);
    expect((await call(DELETE, 'DELETE', `/api/user/admin/a/${CUSTOMER_ID}`)).status).toBe(404);
    expect((await call(DELETE, 'DELETE', '/api/user/admin/not-an-id')).status).toBe(404);
  });

  it('allows the documented role and permission methods only', async () => {
    const role = `/api/user/admin/role/${CUSTOMER_ID}`;
    const permission = `/api/user/admin/permission/${CUSTOMER_ID}`;
    const handlers = { GET, POST, PATCH, DELETE };
    const statusOf = async (method: keyof typeof handlers, path: string) =>
      (await call(handlers[method], method, path, method === 'POST' || method === 'PATCH' ? '{}' : undefined))
        .status;

    expect(await statusOf('GET', '/api/user/admin/role/all')).toBe(200);
    expect(await statusOf('POST', '/api/user/admin/role')).toBe(200);
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      expect(await statusOf(method, role)).toBe(200);
    }
    expect(await statusOf('GET', '/api/user/admin/permission')).toBe(200);
    expect(await statusOf('GET', permission)).toBe(200);
    expect(await statusOf('PATCH', permission)).toBe(200);

    expect(await statusOf('GET', '/api/user/admin/role')).toBe(404);
    expect(await statusOf('POST', role)).toBe(404);
    expect(await statusOf('DELETE', '/api/user/admin/role/all')).toBe(404);
    expect(await statusOf('POST', '/api/user/admin/permission')).toBe(404);
    expect(await statusOf('DELETE', permission)).toBe(404);
  });

  it('refuses addresses no screen calls from the browser', async () => {
    for (const [handler, method, path] of [
      [GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}`],
      [GET, 'GET', '/api/user/admin/dashboard'],
      [GET, 'GET', '/api/user/admin/me'],
    ] as const) {
      expect((await call(handler, method, path)).status).toBe(404);
    }
    expect(authenticatedServerFetch).not.toHaveBeenCalled();
  });
});
