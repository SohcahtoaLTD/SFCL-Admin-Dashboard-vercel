import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, createNonce, DEFAULT_UPLOAD_ORIGINS } from './csp';

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources]),
  );
}

describe('buildContentSecurityPolicy', () => {
  const nonce = 'AAECAwQFBgcICQoLDA0ODw==';
  const production = directives(buildContentSecurityPolicy({ nonce }));

  it('runs only scripts carrying the request nonce, or loaded by them', () => {
    const scripts = production.get('script-src');
    expect(scripts).toContain(`'nonce-${nonce}'`);
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
  });

  it('allows no inline script at all without a nonce', () => {
    const scripts = directives(buildContentSecurityPolicy()).get('script-src');
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts?.some((source) => source.startsWith("'nonce-"))).toBe(false);
  });

  it('rejects a nonce that could break out of the header', () => {
    expect(() => buildContentSecurityPolicy({ nonce: "abc'; script-src *" })).toThrow(/nonce/);
  });

  it('creates a different 128-bit base64 nonce each time', () => {
    const first = createNonce();
    expect(first).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(first);
  });

  it('allows only same-origin by default and blocks framing, plugins and foreign forms', () => {
    expect(production.get('default-src')).toEqual(["'self'"]);
    expect(production.get('frame-ancestors')).toEqual(["'none'"]);
    expect(production.get('frame-src')).toEqual(["'none'"]);
    expect(production.get('object-src')).toEqual(["'none'"]);
    expect(production.get('base-uri')).toEqual(["'self'"]);
    expect(production.get('form-action')).toEqual(["'self'"]);
    expect(production.has('upgrade-insecure-requests')).toBe(true);
  });

  it("never allows 'unsafe-eval' outside development", () => {
    expect(production.get('script-src')).not.toContain("'unsafe-eval'");
    expect(production.get('connect-src')).not.toContain('ws:');
  });

  it('keeps the API off the list: the browser only talks to this app', () => {
    const connect = production.get('connect-src') ?? [];
    expect(connect[0]).toBe("'self'");
    expect(connect.some((source) => source.includes('sohcahtoafinance.com'))).toBe(false);
  });

  it('allows uploads and previews from the loan document bucket by default', () => {
    expect(production.get('connect-src')).toEqual(expect.arrayContaining(DEFAULT_UPLOAD_ORIGINS));
    expect(production.get('img-src')).toEqual(expect.arrayContaining(DEFAULT_UPLOAD_ORIGINS));
  });

  it('lets the status animations load and compile their WebAssembly renderer only', () => {
    expect(production.get('script-src')).toContain("'wasm-unsafe-eval'");
    expect(production.get('connect-src')).toEqual(
      expect.arrayContaining(['https://cdn.jsdelivr.net', 'https://unpkg.com']),
    );
    expect(production.get('script-src')).not.toContain('https://cdn.jsdelivr.net');
  });

  it('replaces the upload origins when CSP_UPLOAD_ORIGINS is set', () => {
    const policy = directives(
      buildContentSecurityPolicy({
        uploadOrigins: 'https://a.s3.eu-north-1.amazonaws.com, https://b.s3.amazonaws.com/x',
      }),
    );
    expect(policy.get('connect-src')).toEqual(
      expect.arrayContaining([
        'https://a.s3.eu-north-1.amazonaws.com',
        'https://b.s3.amazonaws.com',
      ]),
    );
    expect(policy.get('connect-src')).not.toContain(DEFAULT_UPLOAD_ORIGINS[0]);
  });

  it('accepts plain http only for this machine', () => {
    expect(
      directives(buildContentSecurityPolicy({ uploadOrigins: 'http://localhost:4566' })).get(
        'connect-src',
      ),
    ).toContain('http://localhost:4566');
    expect(() => buildContentSecurityPolicy({ uploadOrigins: 'http://10.0.0.5:4566' })).toThrow(
      /https/,
    );
  });

  it('fails the build on a malformed or insecure origin', () => {
    expect(() => buildContentSecurityPolicy({ uploadOrigins: 'not a url' })).toThrow(
      /CSP_UPLOAD_ORIGINS/,
    );
    expect(() => buildContentSecurityPolicy({ uploadOrigins: 'ftp://bucket' })).toThrow(
      /CSP_UPLOAD_ORIGINS/,
    );
  });

  it('relaxes only what next dev needs in development', () => {
    const dev = directives(buildContentSecurityPolicy({ development: true }));
    expect(dev.get('script-src')).toContain("'unsafe-eval'");
    expect(dev.get('connect-src')).toEqual(expect.arrayContaining(['ws:', 'wss:']));
    expect(dev.has('upgrade-insecure-requests')).toBe(false);
  });

  it('lists each source once', () => {
    const policy = buildContentSecurityPolicy({ uploadOrigins: 'https://unpkg.com' });
    const connect = directives(policy).get('connect-src') ?? [];
    expect(connect.filter((source) => source === 'https://unpkg.com')).toHaveLength(1);
  });
});
