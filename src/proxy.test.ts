import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxy } from './proxy';

describe('proxy', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('lets pages through when the Cloudflare Access gate is off', async () => {
    const response = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    expect(response.status).toBe(200);
  });

  it('sends a fresh nonce-based CSP with every page and hands it to Next.js', async () => {
    const first = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    const second = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    const csp = first.headers.get('content-security-policy') ?? '';

    expect(/'nonce-([^']+)'/.exec(csp)?.[1]).toBeTruthy();
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(second.headers.get('content-security-policy')).not.toBe(csp);
    // NextResponse.next({ request }) forwards overridden request headers this way.
    expect(first.headers.get('x-middleware-request-content-security-policy')).toBe(csp);
  });

  it('leaves BFF routes to their own stricter policy', async () => {
    const response = await proxy(new NextRequest('http://localhost:3000/api/health'));
    expect(response.headers.get('content-security-policy')).toBeNull();
  });

  it.each(['/login', '/api/auth/login'])(
    'blocks %s on a Vercel deployment that has no Cloudflare Access settings',
    async (path) => {
      vi.stubEnv('VERCEL', '1');
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(403);
    },
  );

  it.each(['/login', '/dashboard', '/api/auth/login'])(
    'blocks %s when the Cloudflare Access gate is on and no token is sent',
    async (path) => {
      vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', 'https://sohcahtoa-finance.cloudflareaccess.com');
      vi.stubEnv('CF_ACCESS_AUD', 'aud-tag');
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(403);
    },
  );
});
