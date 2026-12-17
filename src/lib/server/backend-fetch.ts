import 'server-only';
import { getCloudflareAccessHeaders } from '@/lib/server/cloudflare-access';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { CLIENT_IP_HEADER, currentRequestClientIp } from '@/lib/server/request-origin';

/**
 * Every call from this server to the SFCL API goes through `backendFetch`. It
 * signs the request so the API gateway can tell it came from the admin
 * dashboard's server, and passes on the visitor's IP inside the signature.
 *
 * The signing key (`SFCL_API_SIGNING_KEY`; the gateway's CLIENT_SIGNING_KEY_ADMIN)
 * is read here only. It must never get a `NEXT_PUBLIC_` name: Next.js copies
 * those into browser code.
 *
 * Contract (the gateway's `apps/api-gateway/src/security/request-signature.ts`):
 * canonical string = lines joined with "\n":
 *   SFCL-HMAC-SHA256-v1, client, METHOD, path+query, timestamp, nonce, client ip, body hash
 * body hash = hex SHA-256 of the body bytes ("" when none), or UNSIGNED-PAYLOAD
 * for multipart/form-data. Signature header = "v1=" + hex HMAC-SHA256.
 */

export const SIGNATURE_SCHEME = 'SFCL-HMAC-SHA256-v1';
export const UNSIGNED_PAYLOAD = 'UNSIGNED-PAYLOAD';
const SIGNING_CLIENT = 'admin';
const MIN_KEY_LENGTH = 32;

let warnedUnsigned = false;

function signingKey(): string | null {
  const key = process.env.SFCL_API_SIGNING_KEY?.trim();
  if (!key) return null;
  if (key.length < MIN_KEY_LENGTH) {
    throw new Error(`SFCL_API_SIGNING_KEY must be at least ${MIN_KEY_LENGTH} characters`);
  }
  return key;
}

const EMPTY_HASH = createHash('sha256').update('').digest('hex');

/**
 * Body hash, mirroring what the gateway can check: it buffers (and so hashes)
 * only JSON and urlencoded bodies. Multipart is streamed (UNSIGNED-PAYLOAD);
 * any other type is not read by the gateway, so it hashes as an empty body.
 */
function bodyHash(contentType: string | null, body: BodyInit | null | undefined): string {
  const type = (contentType ?? '').toLowerCase();
  if (type.includes('multipart/form-data')) return UNSIGNED_PAYLOAD;
  if (body === undefined || body === null) return EMPTY_HASH;
  if (!type.includes('application/json') && !type.includes('application/x-www-form-urlencoded')) {
    return EMPTY_HASH;
  }
  if (typeof body === 'string') return createHash('sha256').update(body, 'utf8').digest('hex');
  if (body instanceof ArrayBuffer) {
    return createHash('sha256').update(new Uint8Array(body)).digest('hex');
  }
  if (ArrayBuffer.isView(body)) {
    return createHash('sha256')
      .update(new Uint8Array(body.buffer, body.byteOffset, body.byteLength))
      .digest('hex');
  }
  throw new Error('backendFetch: a signed body must be a string or bytes');
}

export interface SignatureParts {
  method: string;
  pathWithQuery: string;
  timestamp: string;
  nonce: string;
  clientIp: string;
  bodyHash: string;
}

export function canonicalString(p: SignatureParts): string {
  return [
    SIGNATURE_SCHEME,
    SIGNING_CLIENT,
    p.method.toUpperCase(),
    p.pathWithQuery,
    p.timestamp,
    p.nonce,
    p.clientIp,
    p.bodyHash,
  ].join('\n');
}

export function signatureFor(key: string, p: SignatureParts): string {
  return 'v1=' + createHmac('sha256', key).update(canonicalString(p)).digest('hex');
}

/** Headers as a plain object, keeping the caller's spelling of each name. */
function toRecord(init: HeadersInit | undefined): Record<string, string> {
  if (!init) return {};
  if (init instanceof Headers) return Object.fromEntries(init.entries());
  if (Array.isArray(init)) return Object.fromEntries(init);
  return { ...init };
}

function findName(headers: Record<string, string>, name: string): string | undefined {
  const lower = name.toLowerCase();
  return Object.keys(headers).find((k) => k.toLowerCase() === lower);
}

function setHeader(headers: Record<string, string>, name: string, value: string): void {
  const existing = findName(headers, name);
  if (existing) delete headers[existing];
  headers[name] = value;
}

function takeHeader(headers: Record<string, string>, name: string): string | undefined {
  const existing = findName(headers, name);
  if (!existing) return undefined;
  const value = headers[existing];
  delete headers[existing];
  return value;
}

const TRANSIENT_SOCKET_ERROR_CODES = new Set([
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'ECONNRESET',
  'EPIPE',
  'ECONNABORTED',
  'ETIMEDOUT',
]);

const MAX_IDEMPOTENT_RETRIES = 2;

function isTransientSocketError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; cause?: unknown };
  if (typeof err.code === 'string' && TRANSIENT_SOCKET_ERROR_CODES.has(err.code)) {
    return true;
  }
  if (err.cause && typeof err.cause === 'object') {
    const cause = err.cause as { code?: unknown };
    if (typeof cause.code === 'string' && TRANSIENT_SOCKET_ERROR_CODES.has(cause.code)) {
      return true;
    }
  }
  return false;
}

export type BackendRequestInit = RequestInit & {
  /** Set to `false` for a `GET` that changes data, so a dropped connection never repeats it. */
  retry?: boolean;
};

/**
 * `fetch` to the SFCL API with the signature, the visitor IP (`X-SFCL-Client-Ip` from
 * the caller, see `clientAddressHeaders`, or else from the current request) and the Cloudflare Access
 * service token (environments whose API is behind Access).
 *
 * Retries idempotent (`GET`/`HEAD`) requests on transient socket errors such as
 * stale keep-alive connections (`UND_ERR_SOCKET` / `ECONNRESET`), re-signing
 * each attempt with a fresh timestamp and nonce.
 */
export async function backendFetch(
  url: URL,
  { retry = true, ...init }: BackendRequestInit = {},
): Promise<Response> {
  const baseHeaders = toRecord(init.headers);
  for (const [name, value] of Object.entries(getCloudflareAccessHeaders())) {
    setHeader(baseHeaders, name, value);
  }
  // A caller that has the incoming Request passes the IP itself; everything else (page
  // renders, token refresh, logout) reads it from the request being handled. Without this
  // every staff member would reach the API as Vercel's address and share one rate limit.
  const clientIp =
    takeHeader(baseHeaders, CLIENT_IP_HEADER)?.trim() || (await currentRequestClientIp()) || '';

  const method = (init.method ?? 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxAttempts = retry && isIdempotent ? 1 + MAX_IDEMPOTENT_RETRIES : 1;

  const key = signingKey();
  if (!key && !warnedUnsigned && process.env.NODE_ENV === 'production') {
    // Without a key the visitor IP cannot be vouched for, so it is not sent.
    warnedUnsigned = true;
    console.warn('[backend] SFCL_API_SIGNING_KEY is not set: API requests are unsigned');
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const headers = { ...baseHeaders };
    if (key) {
      const contentTypeName = findName(headers, 'content-type');
      const parts: SignatureParts = {
        method,
        pathWithQuery: url.pathname + url.search,
        timestamp: String(Math.floor(Date.now() / 1000)),
        nonce: randomBytes(18).toString('base64url'),
        clientIp,
        bodyHash: bodyHash(contentTypeName ? headers[contentTypeName] : null, init.body),
      };
      headers['X-SFCL-Client'] = SIGNING_CLIENT;
      headers['X-SFCL-Timestamp'] = parts.timestamp;
      headers['X-SFCL-Nonce'] = parts.nonce;
      if (clientIp) headers[CLIENT_IP_HEADER] = clientIp;
      headers['X-SFCL-Signature'] = signatureFor(key, parts);
    }

    try {
      return await fetch(url, { ...init, headers });
    } catch (error) {
      lastError = error;
      const canRetry =
        attempt < maxAttempts - 1 && !init.signal?.aborted && isTransientSocketError(error);
      if (!canRetry) throw error;
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }

  throw lastError;
}
