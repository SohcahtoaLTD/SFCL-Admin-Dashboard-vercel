import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authenticatedServerFetch = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/auth-session', () => ({ authenticatedServerFetch }));

const { GET, PATCH, POST } = await import('./route');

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
    expect(authenticatedServerFetch).toHaveBeenCalledTimes(9);

    expect((await call(POST, 'POST', '/api/user/admin/reports/customers', '{}')).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/status`)).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/freeze`)).status).toBe(404);
    expect((await call(GET, 'GET', `/api/user/admin/customers/${CUSTOMER_ID}/unfreeze`)).status).toBe(404);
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
