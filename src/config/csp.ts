/**
 * The admin dashboard's Content-Security-Policy. `src/proxy.ts` builds it for
 * every request with a fresh nonce; it is the only CSP the admin hostnames
 * should receive (the website's Cloudflare header rule must exclude them).
 *
 * Every origin outside `'self'` is listed with the reason it is needed. Adding
 * a third-party service means adding it here, in review, not in Cloudflare.
 *
 * Scripts run only when they carry the request's nonce (Next.js adds it to its
 * own scripts) or are loaded by such a script (`'strict-dynamic'`). There is no
 * `'unsafe-inline'` for scripts. `'unsafe-eval'` is only allowed for `next dev`.
 *
 * The browser never calls the SFCL API directly: every call goes through this
 * app's server (`/api/...`), so the API origin is deliberately not listed.
 */

/**
 * The transaction status animations (`@lottiefiles/dotlottie-react`) download
 * their WebAssembly renderer from jsDelivr, falling back to unpkg, and need
 * `'wasm-unsafe-eval'` to compile it. That allows WebAssembly only, not `eval`.
 */
const LOTTIE_WASM_CDNS = ['https://cdn.jsdelivr.net', 'https://unpkg.com'];

/** Loan document uploads and previews (presigned S3 URLs issued by the backend). */
export const DEFAULT_UPLOAD_ORIGINS = [
  'https://sfcl-loan-document-bucket.s3.eu-north-1.amazonaws.com',
];

export type CspOptions = {
  /** `CSP_UPLOAD_ORIGINS`: comma-separated https origins; defaults to the loan document bucket. */
  uploadOrigins?: string;
  /** True only for `next dev`. */
  development?: boolean;
  /** Per-request nonce (base64). Without one, no inline script may run. */
  nonce?: string;
};

/** A fresh nonce for one response: 128 random bits, base64. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/** Returns the origin of an https URL, or throws: a malformed value must fail the build. */
function httpsOrigin(value: string, setting: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(`${setting} must be a valid URL (got "${value}").`);
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new Error(`${setting} must use https (got "${value}").`);
  }
  return url.origin;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function buildContentSecurityPolicy({
  uploadOrigins,
  development = false,
  nonce,
}: CspOptions = {}): string {
  if (nonce !== undefined && !/^[A-Za-z0-9+/]{16,}={0,2}$/.test(nonce)) {
    throw new Error('CSP nonce must be base64.');
  }
  const uploads = uploadOrigins?.trim()
    ? uploadOrigins
        .split(',')
        .filter((entry) => entry.trim())
        .map((entry) => httpsOrigin(entry, 'CSP_UPLOAD_ORIGINS'))
    : DEFAULT_UPLOAD_ORIGINS;

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // 'self' only matters to browsers without 'strict-dynamic'.
    'script-src': [
      "'self'",
      ...(nonce ? [`'nonce-${nonce}'`, "'strict-dynamic'"] : []),
      "'wasm-unsafe-eval'",
      ...(development ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...uploads],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      ...uploads,
      ...LOTTIE_WASM_CDNS,
      ...(development ? ['ws:', 'wss:'] : []),
    ],
    'worker-src': ["'self'", 'blob:'],
    'media-src': ["'self'", 'blob:', 'data:'],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  const policy = Object.entries(directives).map(
    ([name, sources]) => `${name} ${unique(sources).join(' ')}`,
  );
  if (!development) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}
