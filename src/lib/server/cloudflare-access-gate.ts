import 'server-only';

/**
 * The admin dashboard should only be reachable through Cloudflare Access. On
 * dev and staging this server also carries a Cloudflare Access service token
 * (`CF_ACCESS_CLIENT_ID`/`SECRET`) to reach the protected API, and anyone who
 * could load the deployment directly (for example on its `*.vercel.app`
 * address) would borrow that token. So wherever the gate is configured, every
 * request must prove it came through Cloudflare Access.
 *
 * Cloudflare Access adds a signed JWT (`Cf-Access-Jwt-Assertion`) to each
 * request it lets through. It is verified here against the team's public keys,
 * the application's audience tag, the issuer and the expiry.
 *
 * - `CF_ACCESS_TEAM_DOMAIN`, e.g. `https://<team>.cloudflareaccess.com`
 * - `CF_ACCESS_AUD`, the Access application's Application Audience (AUD) tag
 *
 * Both are required on every deployed admin environment, production included:
 * a Vercel deployment (`VERCEL=1`) without them denies every request rather
 * than serving the dashboard openly. Leaving both unset turns the gate off only
 * outside Vercel (local development and CI).
 */

const JWT_HEADER = 'cf-access-jwt-assertion';
const JWT_COOKIE = 'CF_Authorization';
const CERTS_TTL_MS = 10 * 60_000;
const CERTS_MIN_REFRESH_MS = 30_000;
const CLOCK_LEEWAY_SECONDS = 60;

export type AccessGateConfig = { teamDomain: string; audience: string };

type CertCache = { teamDomain: string; keys: Map<string, CryptoKey>; fetchedAt: number };
let certCache: CertCache | null = null;

export function clearAccessCertCacheForTest(): void {
  certCache = null;
}

/**
 * Returns the gate configuration, `null` when the gate is off, or `'invalid'`
 * when it is half-configured, missing on a Vercel deployment, or a production
 * build holds the service token without it. Every invalid case fails closed.
 */
export function getAccessGateConfig(): AccessGateConfig | null | 'invalid' {
  const team = process.env.CF_ACCESS_TEAM_DOMAIN?.trim();
  const audience = process.env.CF_ACCESS_AUD?.trim();

  if (!team && !audience) {
    // A deployed admin dashboard is never served without Access in front.
    if (process.env.VERCEL?.trim() === '1') return 'invalid';
    const holdsServiceToken = Boolean(process.env.CF_ACCESS_CLIENT_ID?.trim());
    // Local development may use the service token without Access in front.
    return holdsServiceToken && process.env.NODE_ENV === 'production' ? 'invalid' : null;
  }
  if (!team || !audience) return 'invalid';

  try {
    const url = new URL(team);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.cloudflareaccess.com')) {
      return 'invalid';
    }
    return { teamDomain: url.origin, audience };
  } catch {
    return 'invalid';
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeJsonSegment(segment: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(base64UrlToBytes(segment)));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function fetchSigningKeys(teamDomain: string): Promise<Map<string, CryptoKey>> {
  const response = await fetch(`${teamDomain}/cdn-cgi/access/certs`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Access certs request failed: ${response.status}`);
  const body = (await response.json()) as { keys?: unknown };
  const keys = new Map<string, CryptoKey>();
  for (const jwk of Array.isArray(body.keys) ? body.keys : []) {
    if (!jwk || typeof jwk !== 'object') continue;
    const { kid, kty } = jwk as { kid?: unknown; kty?: unknown };
    if (typeof kid !== 'string' || kty !== 'RSA') continue;
    try {
      keys.set(
        kid,
        await crypto.subtle.importKey(
          'jwk',
          jwk as JsonWebKey,
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
          false,
          ['verify'],
        ),
      );
    } catch {
      // Skip keys this runtime cannot import; others may still verify.
    }
  }
  return keys;
}

async function getSigningKey(teamDomain: string, kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  const cached = certCache?.teamDomain === teamDomain ? certCache : null;
  if (cached && now - cached.fetchedAt < CERTS_TTL_MS && cached.keys.has(kid)) {
    return cached.keys.get(kid) ?? null;
  }
  // An unknown kid may mean Cloudflare rotated keys; refetch, but not in a tight loop.
  if (cached && now - cached.fetchedAt < CERTS_MIN_REFRESH_MS) return cached.keys.get(kid) ?? null;

  certCache = { teamDomain, keys: await fetchSigningKeys(teamDomain), fetchedAt: now };
  return certCache.keys.get(kid) ?? null;
}

/** Verifies a Cloudflare Access JWT for this application. Never throws. */
export async function verifyAccessJwt(token: string, config: AccessGateConfig): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [encodedHeader, encodedPayload, encodedSignature] = parts;

  const header = decodeJsonSegment(encodedHeader);
  const payload = decodeJsonSegment(encodedPayload);
  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string') {
    return false;
  }

  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(config.audience)) return false;
  if (payload.iss !== config.teamDomain) return false;

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp + CLOCK_LEEWAY_SECONDS < now) return false;
  if (typeof payload.nbf === 'number' && payload.nbf - CLOCK_LEEWAY_SECONDS > now) return false;

  try {
    const key = await getSigningKey(config.teamDomain, header.kid);
    if (!key) return false;
    return await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      base64UrlToBytes(encodedSignature),
      new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`),
    );
  } catch {
    return false;
  }
}

function deniedResponse(): Response {
  return new Response('Access denied', {
    status: 403,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function readAccessToken(request: Request): string | undefined {
  const header = request.headers.get(JWT_HEADER)?.trim();
  if (header) return header;
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${JWT_COOKIE}=`))
    ?.slice(JWT_COOKIE.length + 1);
}

/**
 * Returns a response that blocks the request, or `null` to let it continue.
 * A request is allowed only when the gate is off or it carries a valid
 * Access JWT for this application.
 */
export async function enforceCloudflareAccess(request: Request): Promise<Response | null> {
  const config = getAccessGateConfig();
  if (config === null) return null;
  if (config === 'invalid') {
    console.error('[access-gate] Cloudflare Access is not configured correctly; denying requests.');
    return deniedResponse();
  }

  const token = readAccessToken(request);
  if (token && (await verifyAccessJwt(token, config))) return null;
  return deniedResponse();
}
