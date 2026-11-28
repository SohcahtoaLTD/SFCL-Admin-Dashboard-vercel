import { reportNetworkFailure, reportNetworkSuccess } from './network-status';
import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import { logApiError } from '@/lib/error-logger';

export { logApiError, logDevError } from '@/lib/error-logger';
export type { ApiErrorLogDetails } from '@/lib/error-logger';

export interface ApiClientOptions extends RequestInit {
  authToken?: string;
  /** HTTP status codes that represent an expected state (e.g. 404 for optional resources) and should not be logged as API errors. */
  suppressErrorStatuses?: readonly number[];
}

export interface BackendApiErrorResponse {
  success: false;
  error?: {
    message?: string;
    code?: string;
  };
  meta?: {
    timestamp?: string;
    statusCode?: number;
    errors?: Array<{ property?: unknown; message?: unknown }>;
  };
}

export type ApiValidationError = { property?: string; message: string };

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly validationErrors: ApiValidationError[];
  /** Seconds to wait before retrying, when the server supplied `Retry-After`. */
  readonly retryAfter?: number;
  readonly cause?: unknown;

  constructor({
    message,
    status,
    code,
    validationErrors = [],
    retryAfter,
    cause,
  }: {
    message: string;
    status?: number;
    code?: string;
    validationErrors?: ApiValidationError[];
    retryAfter?: number;
    cause?: unknown;
  }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.validationErrors = validationErrors;
    this.retryAfter = retryAfter;
    this.cause = cause;
  }
}

/** Parses `Retry-After` as delta-seconds or an HTTP date. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? seconds : undefined;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  const seconds = Math.ceil((date - Date.now()) / 1000);
  return seconds > 0 ? seconds : undefined;
}

const RATE_LIMITED_MESSAGE = 'Too many attempts. Please wait a moment and try again.';

const TECHNICAL_ERROR_PATTERNS = [
  /internal server error/i,
  /\bserver error\b/i,
  /\bbad gateway\b/i,
  /\bgateway timeout\b/i,
  /\bservice unavailable\b/i,
  /\bstatus code (?:500|502|503|504)\b/i,
  /\b(?:500|502|504)\s+error\b/i,
  /\bunhandled (?:exception|error|rejection)\b/i,
  // Framework exception class names, e.g. NestJS's `ThrottlerException: Too Many Requests`.
  /\b[A-Z][A-Za-z]*Exception\b/,
  /\btoo many requests\b/i,
  /\b(?:database|postgres|mysql|sqlite|mongo|redis|prisma|typeorm|sequelize)\b/i,
  /\b(?:syntaxerror|typeerror|referenceerror|nullpointer|runtimeerror)\b/i,
  /\b(?:econnrefused|enotfound|etimedout|econnreset|socket hang up)\b/i,
  /bank\s*one/i,
  /\b(?:bankoneservice|bankone|echannel|postcall|nibssservice)\b/i,
  /\bstack trace\b/i,
  /\bat (?:[\w$.]+)\s*\(/i,
  /\b(?:node_modules|\.tsx?:\d+|\.jsx?:\d+)/i,
  /\b(?:cors|cross-origin)\b/i,
  /\bfailed to fetch\b/i,
  /\bnetwork request failed\b/i,
  /\bcannot\s+(?:get|post|put|patch|delete|head|options)\b/i,
  /\b(?:get|post|put|patch|delete)\s+\/[a-z0-9_/-]+/i,
  /\/api(?:\/[a-z0-9_.-]+)+/i,
  /\b(?:route|endpoint|path)\s+(?:not found|invalid|unrecognized)\b/i,
  /\b(?:404\s+not\s+found|resource\s+not\s+found)\b/i,
  /^(?:404\s+)?not\s+found$/i,
  /^(?:bad\s+request|unauthorized|forbidden|conflict|method\s+not\s+allowed)$/i,
  /\b(?:status\s*code|status\s*:\s*|http\s+error\s+)(?:400|401|403|404|405|422|500|502|503|504)\b/i,
  /\bunexpected token\b/i,
  /\bjson at position\b/i,
];

/**
 * Returns true if a message contains internal system terminology, technical jargon,
 * or raw error phrases that should not be exposed to end users.
 */
export function isInternalOrTechnicalError(message: unknown): boolean {
  if (typeof message !== 'string') return true;
  const trimmed = message.trim();
  if (!trimmed || trimmed === '[object Object]') return true;

  // Detect raw JSON payloads (single or multi-line)
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    return true;
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') return true;
  } catch {
    // Continue checking regex patterns
  }

  return TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Converts any raw error message to a clean, user-facing error string.
 * Replaces internal system errors with safe, helpful fallbacks.
 */
export function toUserFriendlyErrorMessage(
  message: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (typeof message !== 'string') return fallback;
  const trimmed = message.trim();
  if (isInternalOrTechnicalError(trimmed)) return fallback;
  return trimmed;
}

function extractEndpoint(input?: RequestInfo | URL): string | undefined {
  if (!input) return undefined;
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.pathname + input.search;
  if (typeof input === 'object' && 'url' in input) return input.url;
  return undefined;
}

async function normalizeApiError(
  response: Response,
  input?: RequestInfo | URL,
  method = 'GET',
  suppressErrorStatuses?: readonly number[],
): Promise<ApiError> {
  let body: (BackendApiErrorResponse & { message?: string }) | undefined;

  try {
    body = (await response.json()) as BackendApiErrorResponse & { message?: string };
  } catch {
    // Some transport failures do not have a JSON response body.
  }

  const rawErrorMessage =
    (typeof body?.error === 'string' ? body.error : body?.error?.message) ||
    (typeof body?.message === 'string' ? body.message : undefined) ||
    (typeof body === 'string' ? body : undefined);

  const status = body?.meta?.statusCode ?? response.status;
  const defaultFallback =
    status === 429 ? RATE_LIMITED_MESSAGE : 'Something went wrong. Please try again.';

  // Rate-limit bodies are framework text (`ThrottlerException: …`), never copy for users.
  // All 500-level errors and technical/internal errors tell the user: "Something went wrong. Please try again."
  const safeMessage =
    status >= 500 || status === 429
      ? defaultFallback
      : toUserFriendlyErrorMessage(rawErrorMessage, defaultFallback);

  const rawCode = body?.error?.code;
  const derivedCode =
    rawCode ||
    (typeof rawErrorMessage === 'string' &&
    rawErrorMessage.trim().toLowerCase() === 'user not found'
      ? 'USER_NOT_FOUND'
      : undefined);

  // Log full diagnostic error details locally for development unless the status is an expected state
  if (!suppressErrorStatuses?.includes(status)) {
    logApiError({
      endpoint: extractEndpoint(input),
      method,
      status,
      errorMessage: rawErrorMessage || `HTTP error ${status}`,
      errorCode: derivedCode,
      validationErrors: body?.meta?.errors,
      cause: body,
    });
  }

  return new ApiError({
    message: safeMessage,
    status,
    code: derivedCode,
    validationErrors: (body?.meta?.errors ?? []).flatMap((entry) => {
      if (typeof entry?.message !== 'string' || !entry.message.trim()) return [];
      const msg = entry.message.trim();
      if (isInternalOrTechnicalError(msg)) return [];
      return [
        {
          ...(typeof entry.property === 'string' && entry.property.trim()
            ? { property: entry.property.trim() }
            : {}),
          message: msg,
        },
      ];
    }),
    retryAfter: parseRetryAfter(response.headers?.get('Retry-After') ?? null),
    cause: body,
  });
}

export async function apiFetch(
  input: RequestInfo | URL,
  options: ApiClientOptions = {},
): Promise<Response> {
  const { authToken, headers, suppressErrorStatuses, ...init } = options;
  const requestHeaders = new Headers(headers);

  if (authToken) requestHeaders.set('Authorization', `Bearer ${authToken}`);

  try {
    const response = await fetch(input, { ...init, headers: requestHeaders });
    // Any response, even an error status, proves the server is reachable.
    reportNetworkSuccess();

    if (!response.ok) {
      throw await normalizeApiError(response, input, init.method || 'GET', suppressErrorStatuses);
    }

    return response;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // A cancelled request is not a connectivity problem.
    if (!(error instanceof DOMException && error.name === 'AbortError')) reportNetworkFailure();

    logApiError({
      endpoint: extractEndpoint(input),
      method: init.method || 'GET',
      errorMessage: error instanceof Error ? error.message : String(error),
      cause: error,
    });

    throw new ApiError({
      message: 'Unable to reach the service. Please try again.',
      cause: error,
    });
  }
}

const PUBLIC_AUTH_PREFIX = '/api/user/admin/auth/';

/**
 * Pre-login admin auth calls, e.g. `/api/user/admin/auth/forgot/password`. They
 * go through this app's server (`/api/auth/public/...`), which signs them: the
 * API only accepts requests from SFCL's own servers and apps, never straight
 * from a browser.
 */
export function unauthenticatedApiFetch(
  path: string,
  options: Omit<ApiClientOptions, 'authToken'> = {},
): Promise<Response> {
  if (!path.startsWith(PUBLIC_AUTH_PREFIX)) {
    throw new Error(`unauthenticatedApiFetch: ${path} is not a public admin auth endpoint`);
  }
  return apiFetch(`/api/auth/public/${path.slice(PUBLIC_AUTH_PREFIX.length)}`, options);
}

/**
 * Browser transport for authenticated feature actions. The same-origin BFF
 * reads HttpOnly session cookies and owns bearer attachment, refresh rotation,
 * and a single retry, so browser code never reads token values.
 */
export async function authenticatedApiFetch(
  path: string,
  options: Omit<ApiClientOptions, 'authToken'> = {},
): Promise<Response> {
  const cleanPath = path.replace(/^\/?(?:api\/)?authenticated(?:\/|$)/, '/');
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const targetUrl = `/api/authenticated${normalizedPath}`;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await apiFetch(targetUrl, options);
    } catch (error) {
      if (error instanceof ApiError && error.status === 503 && attempt === 1) {
        // The BFF returns 503 on a transient token refresh hiccup.
        // Wait briefly and retry once automatically.
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      if (
        error instanceof ApiError &&
        (error.status === 401 ||
          error.code === 'USER_NOT_FOUND' ||
          error.message.trim().toLowerCase() === 'user not found')
      ) {
        notifyAuthenticationFailure();
      }
      throw error;
    }
  }

  throw new ApiError({ message: 'Something went wrong. Please try again.', status: 503 });
}

/** Alias for compatibility with callers expecting authenticatedFetch. */
export const authenticatedFetch = authenticatedApiFetch;
