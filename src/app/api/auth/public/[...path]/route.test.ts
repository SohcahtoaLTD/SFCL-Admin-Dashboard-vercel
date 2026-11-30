import { beforeEach, describe, expect, it, vi } from 'vitest';

const { backendFetch } = vi.hoisted(() => ({ backendFetch: vi.fn() }));

vi.mock('@/config/env', () => ({ getPublicApiUrl: () => 'https://api.example.test' }));
vi.mock('@/lib/server/backend-fetch', () => ({ backendFetch }));

const { POST } = await import('./route');

function call(path: string[], init: RequestInit & { headers?: Record<string, string> } = {}) {
  const request = new Request(`https://web.example.test/api/auth/public/${path.join('/')}`, {
    method: 'POST',
    body: '{"email":"a@b.c"}',
    ...init,
    headers: { 'content-type': 'application/json', ...init.headers },
  });
  return POST(request as never, { params: Promise.resolve({ path }) } as never);
}

describe('POST /api/auth/public/[...path]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['forgot', 'password'],
    ['token', 'verify'],
    ['password', 'new', 'create'],
  ])('relays /api/user/admin/auth/%s with the visitor IP and body', async (...path) => {
    backendFetch.mockResolvedValue(Response.json({ success: true }, { status: 200 }));

    const response = await call(path, { headers: { 'x-real-ip': '102.89.1.2' } });

    expect(response.status).toBe(200);
    expect(backendFetch).toHaveBeenCalledWith(
      new URL(`/api/user/admin/auth/${path.join('/')}`, 'https://api.example.test'),
      expect.objectContaining({
        method: 'POST',
        body: '{"email":"a@b.c"}',
        headers: {
          'Content-Type': 'application/json',
          'X-SFCL-Client-Ip': '102.89.1.2',
        },
      }),
    );
  });

  it.each([
    [['login']],
    [['logout']],
    [['refresh']],
    [['validate', 'user']],
    [['resend-otp']],
    [['forgot']],
    [['forgot', 'password', 'extra']],
    [['..', 'admin', 'auth', 'login']],
  ])('refuses endpoints that are not relayed: %j', async (path) => {
    const response = await call(path);
    expect(response.status).toBe(404);
    expect(backendFetch).not.toHaveBeenCalled();
  });

  it('refuses cross-site requests', async () => {
    const response = await call(['forgot', 'password'], {
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    expect(response.status).toBe(403);
    expect(backendFetch).not.toHaveBeenCalled();
  });

  it('refuses oversized bodies', async () => {
    const response = await call(['forgot', 'password'], { body: 'x'.repeat(64 * 1024 + 1) });
    expect(response.status).toBe(413);
    expect(backendFetch).not.toHaveBeenCalled();
  });

  it('passes the API status, body and Retry-After back unchanged', async () => {
    backendFetch.mockResolvedValue(
      new Response('{"message":"slow down"}', {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '30', 'set-cookie': 'x=1' },
      }),
    );
    const response = await call(['token', 'verify']);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await response.json()).toEqual({ message: 'slow down' });
  });

  it('answers 502 when the API cannot be reached', async () => {
    backendFetch.mockRejectedValue(new TypeError('fetch failed'));
    const response = await call(['forgot', 'password']);
    expect(response.status).toBe(502);
  });
});
