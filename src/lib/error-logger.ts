/**
 * Developer Error Logger for local debugging and diagnostics.
 *
 * Logs raw error messages, backend paths, HTTP status, and diagnostic metadata
 * while automatically redacting sensitive credentials (passwords, PINs, tokens).
 * Only outputs logs in non-production environments (process.env.NODE_ENV !== 'production')
 * or when explicitly enabled.
 */

export interface ApiErrorLogDetails {
  /** The backend endpoint or target URL */
  endpoint?: string;
  /** HTTP method (GET, POST, PATCH, etc.) */
  method?: string;
  /** HTTP response status */
  status?: number;
  /** Raw error message returned by backend */
  errorMessage?: string;
  /** Backend error code or identifier */
  errorCode?: string;
  /** Validation errors array, if any */
  validationErrors?: unknown[];
  /** Raw response body or error cause */
  cause?: unknown;
  /** Additional diagnostic context */
  context?: Record<string, unknown>;
}

const SENSITIVE_KEY_SUBSTRINGS = ['password', 'pin', 'token', 'secret', 'authorization', 'bvn', 'nin', 'cookie'];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[-_]/g, '');
  return SENSITIVE_KEY_SUBSTRINGS.some((substr) => normalized.includes(substr));
}

/** Recursively redacts sensitive credential fields from objects and arrays before logging. */
export function redactSensitiveData(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(redactSensitiveData);

  const redacted: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (isSensitiveKey(key)) {
      redacted[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      redacted[key] = redactSensitiveData(val);
    } else {
      redacted[key] = val;
    }
  }
  return redacted;
}

/**
 * Logs API failures to the console locally with clear endpoint and error details.
 * Suppressed in production environments to avoid leaking internal system structures.
 */
export function logApiError(details: ApiErrorLogDetails): void {
  if (process.env.NODE_ENV === 'production') return;

  const method = details.method ? `[${details.method.toUpperCase()}] ` : '';
  const endpoint = details.endpoint || 'unknown-endpoint';
  const statusStr = details.status ? ` (Status: ${details.status})` : '';
  const title = `[API ERROR] ${method}${endpoint}${statusStr}`;

  const isBrowser = typeof window !== 'undefined';

  if (isBrowser && typeof console.groupCollapsed === 'function') {
    console.groupCollapsed(`%c${title}`, 'color: #ef4444; font-weight: bold;');
    console.warn('Backend Path:', endpoint);
    if (details.method) console.warn('Method:', details.method.toUpperCase());
    if (details.status) console.warn('Status:', details.status);
    console.warn('Error Message:', details.errorMessage || 'No error message provided');
    if (details.errorCode) console.warn('Error Code:', details.errorCode);
    if (details.validationErrors && details.validationErrors.length > 0) {
      console.warn('Validation Errors:', redactSensitiveData(details.validationErrors));
    }
    if (details.cause !== undefined) {
      console.warn('Cause / Raw Response:', redactSensitiveData(details.cause));
    }
    if (details.context && Object.keys(details.context).length > 0) {
      console.warn('Context:', redactSensitiveData(details.context));
    }
    if (typeof console.groupEnd === 'function') {
      console.groupEnd();
    }
  } else {
    console.warn(title, {
      endpoint,
      method: details.method?.toUpperCase(),
      status: details.status,
      errorMessage: details.errorMessage,
      errorCode: details.errorCode,
      validationErrors: redactSensitiveData(details.validationErrors),
      cause: redactSensitiveData(details.cause),
      context: redactSensitiveData(details.context),
    });
  }
}

/**
 * General-purpose developer error logger for local debugging.
 */
export function logDevError(message: string, context?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'production') return;

  const isBrowser = typeof window !== 'undefined';
  const title = `[DEV ERROR] ${message}`;

  if (isBrowser && typeof console.groupCollapsed === 'function') {
    console.groupCollapsed(`%c${title}`, 'color: #ef4444; font-weight: bold;');
    if (context && Object.keys(context).length > 0) {
      console.warn('Details:', redactSensitiveData(context));
    }
    if (typeof console.groupEnd === 'function') {
      console.groupEnd();
    }
  } else {
    console.warn(title, context ? redactSensitiveData(context) : undefined);
  }
}
