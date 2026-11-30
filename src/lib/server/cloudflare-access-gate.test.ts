import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAccessCertCacheForTest,
  enforceCloudflareAccess,
  getAccessGateConfig,
} from './cloudflare-access-gate';

const TEAM = 'https://sohcahtoa-finance.cloudflareaccess.com';
const AUD = 'dev-app-aud-tag';
const KID = 'test-key-1';

let signingKey: CryptoKey;
let publicJwk: JsonWebKey & { kid: string };
let otherSigningKey: CryptoKey;

function base64Url(bytes: Uint8Array | string): string {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  let binary = '';
  for (const byte of data) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signToken(
  payload: Record<string, unknown>,
  { key = signingKey, kid = KID, alg = 'RS256' } = {},
): Promise<string> {
  const header = base64Url(JSON.stringify({ alg, kid, typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${body}`),
  );
  return `${header}.${body}.${base64Url(new Uint8Array(signature))}`;
}

function validPayload(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: [AUD],
    iss: TEAM,
    exp: now + 300,
    iat: now,
    email: 'tester@example.com',
    ...overrides,
  };
}

function request(headers: Record<string, string> = {}) {
  return new Request('https://dev.example.com/dashboard', { headers });
}

async function generateKeyPair() {
  return crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
}

beforeAll(async () => {
  const pair = await generateKeyPair();
  signingKey = pair.privateKey;
  publicJwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: KID };
  otherSigningKey = (await generateKeyPair()).privateKey;
});

beforeEach(() => {
  clearAccessCertCacheForTest();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ keys: [publicJwk] })),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('getAccessGateConfig', () => {
  it('is off when nothing is configured outside Vercel', () => {
    vi.stubEnv('VERCEL', '');
    expect(getAccessGateConfig()).toBeNull();
  });

  it('fails closed on a Vercel deployment without the gate, even with no service token', () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('NODE_ENV', 'production');
    expect(getAccessGateConfig()).toBe('invalid');
  });

  it('is on for a Vercel deployment that has the gate configured', () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', TEAM);
    vi.stubEnv('CF_ACCESS_AUD', 'aud-tag');
    expect(getAccessGateConfig()).toEqual({ teamDomain: TEAM, audience: 'aud-tag' });
  });

  it('is off in local development even with the service token', () => {
    vi.stubEnv('CF_ACCESS_CLIENT_ID', 'client-id');
    vi.stubEnv('NODE_ENV', 'development');
    expect(getAccessGateConfig()).toBeNull();
  });

  it('fails closed when a production build holds the service token without the gate', () => {
    vi.stubEnv('CF_ACCESS_CLIENT_ID', 'client-id');
    vi.stubEnv('NODE_ENV', 'production');
    expect(getAccessGateConfig()).toBe('invalid');
  });

  it('fails closed when only one of the two settings is present', () => {
    vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', TEAM);
    expect(getAccessGateConfig()).toBe('invalid');
  });

  it('rejects a team domain that is not a Cloudflare Access https origin', () => {
    vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', 'https://attacker.example.com');
    vi.stubEnv('CF_ACCESS_AUD', AUD);
    expect(getAccessGateConfig()).toBe('invalid');
  });

  it('normalises the team domain to its origin', () => {
    vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', `${TEAM}/`);
    vi.stubEnv('CF_ACCESS_AUD', AUD);
    expect(getAccessGateConfig()).toEqual({ teamDomain: TEAM, audience: AUD });
  });
});

describe('enforceCloudflareAccess', () => {
  beforeEach(() => {
    vi.stubEnv('CF_ACCESS_TEAM_DOMAIN', TEAM);
    vi.stubEnv('CF_ACCESS_AUD', AUD);
  });

  it('allows everything when the gate is off', async () => {
    vi.unstubAllEnvs();
    expect(await enforceCloudflareAccess(request())).toBeNull();
  });

  it('denies a request without a token', async () => {
    const denied = await enforceCloudflareAccess(request());
    expect(denied?.status).toBe(403);
  });

  it('allows a request with a valid Access JWT header', async () => {
    const token = await signToken(validPayload());
    expect(await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }))).toBeNull();
  });

  it('allows a request with a valid CF_Authorization cookie', async () => {
    const token = await signToken(validPayload());
    expect(
      await enforceCloudflareAccess(request({ cookie: `other=1; CF_Authorization=${token}` })),
    ).toBeNull();
  });

  it('denies a token signed by a different key', async () => {
    const token = await signToken(validPayload(), { key: otherSigningKey });
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('denies a token for another Access application', async () => {
    const token = await signToken(validPayload({ aud: ['another-app'] }));
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('denies a token from another issuer', async () => {
    const token = await signToken(validPayload({ iss: 'https://other.cloudflareaccess.com' }));
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('denies an expired token', async () => {
    const token = await signToken(validPayload({ exp: Math.floor(Date.now() / 1000) - 3600 }));
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('denies an unsigned token', async () => {
    const header = base64Url(JSON.stringify({ alg: 'none', kid: KID }));
    const token = `${header}.${base64Url(JSON.stringify(validPayload()))}.`;
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('denies when the signing keys cannot be fetched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('unavailable', { status: 503 })),
    );
    const token = await signToken(validPayload());
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });

  it('caches the signing keys between requests', async () => {
    const token = await signToken(validPayload());
    await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(`${TEAM}/cdn-cgi/access/certs`, { cache: 'no-store' });
  });

  it('denies every request when the gate is half-configured', async () => {
    vi.stubEnv('CF_ACCESS_AUD', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const token = await signToken(validPayload());
    const denied = await enforceCloudflareAccess(request({ 'cf-access-jwt-assertion': token }));
    expect(denied?.status).toBe(403);
  });
});
