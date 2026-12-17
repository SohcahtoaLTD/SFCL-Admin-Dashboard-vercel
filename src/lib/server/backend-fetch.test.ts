import { createHash, createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendFetch, canonicalString } from './backend-fetch';

const requestHeaders = vi.hoisted(() => ({ current: null as Headers | null }));
vi.mock('next/headers', () => ({
  headers: async () => {
    if (!requestHeaders.current) throw new Error('`headers` was called outside a request scope');
    return requestHeaders.current;
  },
}));

const KEY = 'k'.repeat(40);
const NOW_MS = 1_800_000_000_000;

/** Independent re-implementation of the gateway's check, from its documented contract. */
function expectedSignature(parts: string[]): string {
  return 'v1=' + createHmac('sha256', KEY).update(parts.join('\n')).digest('hex');
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function sentHeaders(): Record<string, string> {
  return vi.mocked(fetch).mock.calls[0]?.[1]?.headers as Record<string, string>;
}

describe('backendFetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    vi.useFakeTimers({ now: NOW_MS, toFake: ['Date'] });
    vi.stubEnv('SFCL_API_SIGNING_KEY', KEY);
  });
  afterEach(() => {
    requestHeaders.current = null;
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('signs method, path+query, time, nonce, visitor IP and the JSON body', async () => {
    const body = JSON.stringify({ email: 'a@b.c' });
    await backendFetch(new URL('https://api.example.test/api/user/auth/login?src=web'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-SFCL-Client-Ip': '102.89.1.2' },
      body,
    });

    const h = sentHeaders();
    expect(h['Content-Type']).toBe('application/json');
    expect(h['X-SFCL-Client']).toBe('admin');
    expect(h['X-SFCL-Timestamp']).toBe('1800000000');
    expect(h['X-SFCL-Nonce']).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(h['X-SFCL-Client-Ip']).toBe('102.89.1.2');
    expect(h['X-SFCL-Signature']).toBe(
      expectedSignature([
        'SFCL-HMAC-SHA256-v1',
        'admin',
        'POST',
        '/api/user/auth/login?src=web',
        '1800000000',
        h['X-SFCL-Nonce'],
        '102.89.1.2',
        sha(body),
      ]),
    );
  });

  it('uses a new nonce for every request', async () => {
    const url = new URL('https://api.example.test/api/user/me');
    await backendFetch(url);
    await backendFetch(url);
    const calls = vi.mocked(fetch).mock.calls;
    const nonce = (i: number) => (calls[i]?.[1]?.headers as Record<string, string>)['X-SFCL-Nonce'];
    expect(nonce(0)).not.toBe(nonce(1));
  });

  it('hashes a missing body as empty and leaves out an absent visitor IP', async () => {
    await backendFetch(new URL('https://api.example.test/api/user/me'));
    const h = sentHeaders();
    expect(h).not.toHaveProperty('X-SFCL-Client-Ip');
    expect(h['X-SFCL-Signature']).toBe(
      expectedSignature([
        'SFCL-HMAC-SHA256-v1',
        'admin',
        'GET',
        '/api/user/me',
        '1800000000',
        h['X-SFCL-Nonce'],
        '',
        sha(''),
      ]),
    );
  });

  it('signs byte bodies and marks multipart uploads UNSIGNED-PAYLOAD', async () => {
    await backendFetch(new URL('https://api.example.test/api/x'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: new TextEncoder().encode('{"a":1}'),
    });
    await backendFetch(new URL('https://api.example.test/api/user/owner/docs/upload'), {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
      body: new Uint8Array([1, 2, 3]),
    });
    const [first, second] = vi
      .mocked(fetch)
      .mock.calls.map((c) => c[1]?.headers as Record<string, string>);
    expect(first['X-SFCL-Signature']).toBe(
      expectedSignature([
        'SFCL-HMAC-SHA256-v1',
        'admin',
        'POST',
        '/api/x',
        '1800000000',
        first['X-SFCL-Nonce'],
        '',
        sha('{"a":1}'),
      ]),
    );
    expect(second['X-SFCL-Signature']).toBe(
      expectedSignature([
        'SFCL-HMAC-SHA256-v1',
        'admin',
        'POST',
        '/api/user/owner/docs/upload',
        '1800000000',
        second['X-SFCL-Nonce'],
        '',
        'UNSIGNED-PAYLOAD',
      ]),
    );
  });

  it('adds the Cloudflare Access service token when configured', async () => {
    vi.stubEnv('CF_ACCESS_CLIENT_ID', 'id');
    vi.stubEnv('CF_ACCESS_CLIENT_SECRET', 'secret');
    await backendFetch(new URL('https://api.example.test/api/user/me'));
    expect(sentHeaders()).toMatchObject({
      'CF-Access-Client-Id': 'id',
      'CF-Access-Client-Secret': 'secret',
    });
  });

  it('without a key sends no signature and no unverifiable visitor IP', async () => {
    vi.stubEnv('SFCL_API_SIGNING_KEY', '');
    await backendFetch(new URL('https://api.example.test/api/user/me'), {
      headers: { 'X-SFCL-Client-Ip': '102.89.1.2' },
    });
    const h = sentHeaders();
    expect(Object.keys(h).filter((k) => k.toLowerCase().startsWith('x-sfcl-'))).toEqual([]);
  });

  it('refuses a short key', async () => {
    vi.stubEnv('SFCL_API_SIGNING_KEY', 'short');
    await expect(backendFetch(new URL('https://api.example.test/api/user/me'))).rejects.toThrow(
      /at least 32/,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('builds the documented canonical string', () => {
    expect(
      canonicalString({
        method: 'get',
        pathWithQuery: '/api/x?y=1',
        timestamp: '1',
        nonce: 'n',
        clientIp: '',
        bodyHash: 'h',
      }),
    ).toBe('SFCL-HMAC-SHA256-v1\nadmin\nGET\n/api/x?y=1\n1\nn\n\nh');
  });

  it("signs the current request's visitor IP when the caller passes none (page renders, refresh)", async () => {
    // 172.64.x is a Cloudflare edge, so CF-Connecting-IP names the visitor.
    requestHeaders.current = new Headers({
      'x-real-ip': '172.64.10.20',
      'cf-connecting-ip': '102.89.7.8',
    });
    await backendFetch(new URL('https://api.example.test/api/loans?page=1'));

    const h = sentHeaders();
    expect(h['X-SFCL-Client-Ip']).toBe('102.89.7.8');
    expect(h['X-SFCL-Signature']).toBe(
      expectedSignature([
        'SFCL-HMAC-SHA256-v1',
        'admin',
        'GET',
        '/api/loans?page=1',
        h['X-SFCL-Timestamp']!,
        h['X-SFCL-Nonce']!,
        '102.89.7.8',
        sha(''),
      ]),
    );
  });

  it('ignores CF-Connecting-IP when the request did not come through Cloudflare', async () => {
    requestHeaders.current = new Headers({
      'x-real-ip': '102.89.1.2',
      'cf-connecting-ip': '1.2.3.4',
    });
    await backendFetch(new URL('https://api.example.test/api/loans'));

    expect(sentHeaders()['X-SFCL-Client-Ip']).toBe('102.89.1.2');
  });

  it('prefers the IP the caller passed over the current request', async () => {
    requestHeaders.current = new Headers({ 'x-real-ip': '102.89.1.2' });
    await backendFetch(new URL('https://api.example.test/api/loans'), {
      headers: { 'X-SFCL-Client-Ip': '102.89.9.9' },
    });

    expect(sentHeaders()['X-SFCL-Client-Ip']).toBe('102.89.9.9');
  });

  it('sends no visitor IP outside a request', async () => {
    await backendFetch(new URL('https://api.example.test/api/health'));

    expect(sentHeaders()['X-SFCL-Client-Ip']).toBeUndefined();
  });

  it('retries GET requests on transient socket errors with a fresh nonce', async () => {
    const socketError = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }),
    });
    vi.mocked(fetch)
      .mockRejectedValueOnce(socketError)
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const response = await backendFetch(new URL('https://api.example.test/api/user/me'));
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);

    const calls = vi.mocked(fetch).mock.calls;
    const nonce0 = (calls[0]?.[1]?.headers as Record<string, string>)['X-SFCL-Nonce'];
    const nonce1 = (calls[1]?.[1]?.headers as Record<string, string>)['X-SFCL-Nonce'];
    expect(nonce0).not.toBe(nonce1);
  });

  it('does not retry POST requests on transient socket errors', async () => {
    const socketError = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }),
    });
    vi.mocked(fetch).mockRejectedValueOnce(socketError);

    await expect(
      backendFetch(new URL('https://api.example.test/api/user/me'), { method: 'POST' }),
    ).rejects.toThrow('fetch failed');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends a GET only once when retries are turned off', async () => {
    const socketError = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }),
    });
    vi.mocked(fetch).mockRejectedValue(socketError);

    await expect(
      backendFetch(new URL('https://api.example.test/api/user/admin/toggle/1'), { retry: false }),
    ).rejects.toThrow('fetch failed');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetch).mock.calls[0]?.[1]).not.toHaveProperty('retry');
  });

  it('rethrows after exhausting retries on persistent socket errors', async () => {
    const socketError = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }),
    });
    vi.mocked(fetch).mockRejectedValue(socketError);

    await expect(
      backendFetch(new URL('https://api.example.test/api/user/me')),
    ).rejects.toThrow('fetch failed');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('does not retry when the request signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const socketError = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }),
    });
    vi.mocked(fetch).mockRejectedValueOnce(socketError);

    await expect(
      backendFetch(new URL('https://api.example.test/api/user/me'), { signal: controller.signal }),
    ).rejects.toThrow('fetch failed');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
