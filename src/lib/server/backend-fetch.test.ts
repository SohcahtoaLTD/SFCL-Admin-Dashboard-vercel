import { createHash, createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendFetch, canonicalString } from './backend-fetch';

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
});
