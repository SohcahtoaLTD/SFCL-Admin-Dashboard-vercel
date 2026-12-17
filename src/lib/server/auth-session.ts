import 'server-only';

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getPublicApiUrl } from '@/config/env';
import { extractTokenPair } from '@/lib/server/auth-response';
import { backendFetch, type BackendRequestInit } from '@/lib/server/backend-fetch';

// `__Host-` cookies are host-only, Secure and Path=/, so a sibling subdomain
// cannot plant or overwrite them. Browsers require Secure, hence production only.
const COOKIE_PREFIX = process.env.NODE_ENV === 'production' ? '__Host-' : '';
const ACCESS_TOKEN_COOKIE = `${COOKIE_PREFIX}sfcl_admin_access_token`;
const REFRESH_TOKEN_COOKIE = `${COOKIE_PREFIX}sfcl_admin_refresh_token`;
const SESSION_KIND_COOKIE = `${COOKIE_PREFIX}sfcl_admin_session_kind`;

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

/** Names used before the `__Host-` prefix; cleared so old credentials do not linger. */
const LEGACY_COOKIES =
  COOKIE_PREFIX === ''
    ? []
    : ['sfcl_admin_access_token', 'sfcl_admin_refresh_token', 'sfcl_admin_session_kind'];

type CookieStore = Awaited<ReturnType<typeof cookies>>;

/**
 * Browsers ignore a `__Host-` Set-Cookie without `Secure`, and `store.delete()`
 * omits it, so expire cookies with the same attributes they were set with.
 */
function expireCookie(store: CookieStore, name: string): void {
  store.set(name, '', { ...cookieOptions, maxAge: 0 });
}

function clearLegacyCookies(store: CookieStore): void {
  for (const name of LEGACY_COOKIES) {
    if (store.get(name)) store.delete(name);
  }
}

type TokenPair = { accessToken: string; refreshToken: string };
/**
 * A refresh either yields a pair, or fails in one of two materially different
 * ways. Only `invalid` means the credential is dead; `transient` must never
 * destroy a session the user could still have recovered.
 */
type RefreshOutcome =
  | { ok: true; tokens: TokenPair }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'transient' };
type RefreshFailure = Extract<RefreshOutcome, { ok: false }>;
export type SessionKind = 'onboarding' | 'authenticated';

type RotatedSuccessor = {
  tokens: TokenPair;
  expiresAt: number;
};

const refreshPromises = new Map<string, Promise<RefreshOutcome>>();
const rotatedSuccessors = new Map<string, RotatedSuccessor>();

// Grace period during which concurrent requests presenting a recently rotated
// refresh token receive the successor pair instead of failing on token reuse.
// Every presentation of a rotated token inside this window yields live
// credentials, so keep it no longer than an overlapping request burst needs.
const ROTATED_SUCCESSOR_TTL_MS = 5_000;

function refreshSessionKey(refreshToken: string): string {
  // A digest scopes process-local deduplication without retaining or exposing
  // the raw credential. Separate server instances still refresh independently.
  return createHash('sha256').update(refreshToken).digest('base64url');
}

function pruneExpiredRotatedSuccessors(now: number = Date.now()): void {
  for (const [key, entry] of rotatedSuccessors.entries()) {
    if (entry.expiresAt <= now) {
      rotatedSuccessors.delete(key);
    }
  }
}

const globalForSession = globalThis as typeof globalThis & { __sfclDevSessionSecret?: string };

/**
 * Server-only key that signs the session-kind cookie. Production must set
 * `SESSION_COOKIE_SECRET` (checked at startup by `instrumentation.ts`);
 * elsewhere a per-process key, kept on `globalThis` so module reloads share
 * it, keeps local work simple (a restart signs local sessions out).
 */
export function assertSessionSecretConfigured(): void {
  const configured = process.env.SESSION_COOKIE_SECRET;
  if (process.env.NODE_ENV === 'production' && !(configured && configured.length >= 32)) {
    throw new Error('SESSION_COOKIE_SECRET must be set to at least 32 characters.');
  }
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_COOKIE_SECRET;
  if (configured && configured.length >= 32) return configured;
  assertSessionSecretConfigured();
  globalForSession.__sfclDevSessionSecret ??= randomBytes(32).toString('base64url');
  return globalForSession.__sfclDevSessionSecret;
}

/**
 * The session kind decides whether onboarding credentials may reach the full
 * application, so the browser must not be able to edit it. The signature also
 * covers the refresh token, so a value issued to one session (for example a
 * completed account) cannot be copied into another.
 */
export function signSessionKind(kind: SessionKind, refreshToken: string): string {
  const mac = createHmac('sha256', getSessionSecret())
    .update(`${kind}.${refreshSessionKey(refreshToken)}`)
    .digest('base64url');
  return `${kind}.${mac}`;
}

function readSessionKind(store: CookieStore): SessionKind | null {
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value;
  const raw = store.get(SESSION_KIND_COOKIE)?.value;
  if (!refreshToken || !raw) return null;
  const kind = raw.slice(0, raw.indexOf('.'));
  if (kind !== 'onboarding' && kind !== 'authenticated') return null;
  const expected = Buffer.from(signSessionKind(kind, refreshToken));
  const actual = Buffer.from(raw);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? kind : null;
}

export function clearRefreshStateForTest(): void {
  refreshPromises.clear();
  rotatedSuccessors.clear();
}

const backendAuthenticationMessages = new Set([
  'invalid or expired token',
  'unauthorised',
  'unauthorized',
]);

const AUTHENTICATION_ERROR_CODES = new Set([
  'token_expired',
  'expired_token',
  'invalid_token',
  'token_invalid',
  'unauthorized',
  'unauthorised',
]);

const AUTHENTICATION_ERROR_PATTERN =
  /\b(?:jwt\s*expired|unauthori[zs]ed|token\s+not\s+found)\b|(?:\btoken\b.*\b(?:expired|invalid)\b)|(?:\b(?:expired|invalid)\b.*\btoken\b)/i;

export async function persistTokenPair(
  tokens: TokenPair,
  sessionKind?: SessionKind,
): Promise<void> {
  const store = await cookies();
  // A refresh keeps the current kind, re-signed for the rotated refresh token.
  const kind = sessionKind ?? readSessionKind(store);
  store.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, cookieOptions);
  store.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, cookieOptions);
  if (kind)
    store.set(SESSION_KIND_COOKIE, signSessionKind(kind, tokens.refreshToken), cookieOptions);
  else expireCookie(store, SESSION_KIND_COOKIE);
  if (sessionKind) {
    clearLegacyCookies(store);
  }
}

export async function clearServerSession(): Promise<void> {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value;
  expireCookie(store, ACCESS_TOKEN_COOKIE);
  expireCookie(store, REFRESH_TOKEN_COOKIE);
  expireCookie(store, SESSION_KIND_COOKIE);
  clearLegacyCookies(store);
  // The maps are shared by every user on this process; forget only this session.
  if (refreshToken) {
    const sessionKey = refreshSessionKey(refreshToken);
    refreshPromises.delete(sessionKey);
    rotatedSuccessors.delete(sessionKey);
  }
}

async function refreshTokenPair(refreshToken: string): Promise<RefreshOutcome> {
  let response: Response;
  try {
    response = await backendFetch(new URL('/api/user/auth/refresh', getPublicApiUrl()), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    });
  } catch {
    // Network failure or timeout says nothing about the credential.
    return { ok: false, reason: 'transient' };
  }
  // Only 401 is a credential verdict. `.ai/api-integration.md` treats 403 as
  // forbidden unless the backend contract says otherwise, and none does here;
  // a temporary lock or risk block must not destroy a live session. This
  // matches `isAuthenticationFailure`, which likewise ignores 403.
  if (response.status === 401) {
    return { ok: false, reason: 'invalid' };
  }
  if (!response.ok) {
    return { ok: false, reason: 'transient' };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, reason: 'transient' };
  }
  const tokens = extractTokenPair(body);
  // A 200 with an unexpected shape is not proof the credential is dead.
  return tokens ? { ok: true, tokens } : { ok: false, reason: 'transient' };
}

function getSharedRefresh(refreshToken: string): Promise<RefreshOutcome> {
  const sessionKey = refreshSessionKey(refreshToken);

  // If this token was recently rotated by an overlapping request, return the
  // successor pair immediately without sending an already-invalidated token to upstream.
  pruneExpiredRotatedSuccessors();
  const cached = rotatedSuccessors.get(sessionKey);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve({ ok: true, tokens: cached.tokens });
  }

  const existing = refreshPromises.get(sessionKey);
  if (existing) return existing;

  const pending = refreshTokenPair(refreshToken)
    .then((outcome) => {
      if (outcome.ok) {
        rotatedSuccessors.set(sessionKey, {
          tokens: outcome.tokens,
          expiresAt: Date.now() + ROTATED_SUCCESSOR_TTL_MS,
        });
      }
      return outcome;
    })
    .finally(() => {
      refreshPromises.delete(sessionKey);
    });
  refreshPromises.set(sessionKey, pending);
  return pending;
}

/**
 * The backend normally uses 401 for rejected credentials, but has also been
 * observed returning 400 with authentication-specific error messages or codes.
 * Keep ordinary 400 validation errors out of the refresh path.
 */
async function isAuthenticationFailure(response: Response): Promise<boolean> {
  if (response.status === 401) return true;
  if (response.status !== 400) return false;

  try {
    const body = (await response.clone().json()) as {
      error?: { message?: unknown; code?: unknown } | string;
      message?: unknown;
      code?: unknown;
    };
    const errorObj = typeof body.error === 'object' && body.error !== null ? body.error : undefined;
    const rawMessage =
      typeof body.error === 'string' ? body.error : (errorObj?.message ?? body.message);
    const rawCode = errorObj?.code ?? body.code;

    if (
      typeof rawCode === 'string' &&
      AUTHENTICATION_ERROR_CODES.has(rawCode.trim().toLowerCase())
    ) {
      return true;
    }

    if (typeof rawMessage === 'string') {
      const normalized = rawMessage.trim().toLowerCase();
      if (backendAuthenticationMessages.has(normalized)) return true;
      if (AUTHENTICATION_ERROR_PATTERN.test(normalized)) return true;
    }

    return false;
  } catch {
    return false;
  }
}

function logAuthenticatedGet(path: string, response: Response): void {
  if (process.env.NODE_ENV !== 'development') return;

  // Keep diagnostics useful without exposing bearer tokens, cookies, request
  // bodies, or response bodies in the server console.
  console.info('[authenticated GET]', { path, status: response.status });
}

/**
 * Resolves a backend-relative path, refusing anything that would leave the
 * backend origin (`//host`, `/\\host`, absolute URLs). The bearer token must
 * only ever be sent to the configured API.
 */
export function resolveBackendUrl(path: string): URL | null {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  // `new URL` collapses `.`/`..` and their encoded forms (`%2e`), which would
  // let a caller reach a backend path other than the one it was checked as.
  if (/(?:^|\/)(?:\.|%2e){1,2}(?=\/|\?|#|$)/i.test(path)) return null;
  const base = new URL(getPublicApiUrl());
  try {
    const url = new URL(path, base);
    return url.origin === base.origin ? url : null;
  } catch {
    return null;
  }
}

/** Shared server-side bearer transport: refreshes once, rotates both cookies, retries once. */
export async function authenticatedServerFetch(
  path: string,
  init: BackendRequestInit = {},
): Promise<Response> {
  const store = await cookies();
  let accessToken: string | null = store.get(ACCESS_TOKEN_COOKIE)?.value ?? null;

  const cleanPath = path.replace(/^\/?(?:api\/)?authenticated(?:\/|$)/, '/');
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const backendUrl = resolveBackendUrl(normalizedPath);
  if (!backendUrl) {
    return Response.json(
      { success: false, error: { message: 'Not found' }, meta: { statusCode: 404 } },
      { status: 404 },
    );
  }

  const request = async (token: string) => {
    const response = await backendFetch(backendUrl, {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init.headers)),
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    if ((init.method ?? 'GET').toUpperCase() === 'GET')
      logAuthenticatedGet(normalizedPath, response);
    return response;
  };

  const isReadOnlyCookieError = (error: unknown) =>
    error instanceof Error && error.message.includes('Cookies can only be modified');

  // Concurrent requests in the same flight window share the pending refresh promise.
  // Successor pairs are retained for a short grace period in `rotatedSuccessors` so any
  // overlapping request presenting the recently rotated token receives the new pair
  // instead of triggering an invalid token error from the backend.
  const runRefresh = async (): Promise<RefreshOutcome> => {
    const used = (await cookies()).get(REFRESH_TOKEN_COOKIE)?.value;
    if (!used) return { ok: false, reason: 'invalid' };

    const outcome = await getSharedRefresh(used);
    if (outcome.ok) {
      try {
        await persistTokenPair(outcome.tokens);
      } catch (error) {
        if (!isReadOnlyCookieError(error)) throw error;
      }
    }
    return outcome;
  };

  const rejectRefresh = async (outcome: RefreshFailure): Promise<Response> => {
    if (outcome.reason === 'invalid') {
      try {
        await clearServerSession();
      } catch (error) {
        if (!isReadOnlyCookieError(error)) throw error;
      }
      return new Response(null, { status: 401 });
    }
    // Transient: keep every cookie so the caller can retry a session that is
    // still valid. 503 (not 401) keeps this out of the client's logout path.
    // Note this is manual recovery, not automatic: every query sets
    // `retry: false`, so nothing re-sends on its own.
    return transientRefreshResponse();
  };

  if (!accessToken) {
    const outcome = await runRefresh();
    if (!outcome.ok) return await rejectRefresh(outcome);
    accessToken = outcome.tokens.accessToken;
  }

  let response = await request(accessToken);
  if (!(await isAuthenticationFailure(response))) return response;

  const refreshed = await runRefresh();
  if (!refreshed.ok) return await rejectRefresh(refreshed);

  response = await request(refreshed.tokens.accessToken);
  if (await isAuthenticationFailure(response)) {
    // A brand-new pair was rejected too: the session is genuinely over.
    try {
      await clearServerSession();
    } catch (error) {
      if (!isReadOnlyCookieError(error)) throw error;
    }
    return new Response(null, { status: 401 });
  }
  return response;
}

function transientRefreshResponse(): Response {
  return Response.json(
    {
      success: false,
      error: { message: 'Something went wrong. Please try again.' },
      meta: { statusCode: 503 },
    },
    { status: 503 },
  );
}

export async function getServerRefreshToken(): Promise<string | null> {
  return (await cookies()).get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Server-only route guard check. Tokens remain HttpOnly and are never returned
 * to a Client Component.
 */
export async function hasServerSession(): Promise<boolean> {
  return readSessionKind(await cookies()) === 'authenticated';
}

/**
 * The backend's access token carries no user id claim, so the signed-in admin
 * is resolved from `GET /api/user/admin/me`. Use this, never a browser-supplied
 * id, wherever the backend expects the staff member in a request body.
 */
export type ServerUserLookup = { ok: true; id: string } | { ok: false; status: number };

export async function getServerUserId(): Promise<ServerUserLookup> {
  const response = await authenticatedServerFetch('/api/user/admin/me');
  // Keep session failures (401) and transient refresh failures (503) intact so
  // callers report them as such rather than as a bad request.
  if (!response.ok) return { ok: false, status: response.status };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, status: 502 };
  }
  const data = (body as { data?: unknown } | null)?.data;
  const user = (data as { data?: unknown } | undefined)?.data ?? data;
  const record = user as { staffId?: unknown; id?: unknown } | undefined;
  const id =
    typeof record?.staffId === 'string' && record.staffId.trim()
      ? record.staffId
      : typeof record?.id === 'string'
        ? record.id
        : '';
  return id.trim() ? { ok: true, id: id.trim() } : { ok: false, status: 502 };
}

export interface ServerUserProfile {
  staffId: string;
  email: string;
  firstName: string;
  fullName: string;
  role: string;
  userType: string;
  permissions: string[];
}

export function isSuperAdmin(profile: Pick<ServerUserProfile, 'userType'>): boolean {
  return profile.userType.toUpperCase() === 'SUPER_ADMIN';
}

export function canFreezeCustomer(profile: Pick<ServerUserProfile, 'userType'>): boolean {
  const userType = profile.userType.toUpperCase();
  return userType === 'ADMIN' || userType === 'SUPER_ADMIN';
}

export function canChangeCustomerStatus(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('customer:status:change');
}

export function canRequestKycCorrection(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('customer-kyc:correct:request');
}

export function canApproveKycCorrection(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('customer-kyc:correct:approve');
}

export function canReadAuditLogs(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('audit-log:read');
}

export function canRequestAuditHold(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('audit-log:hold:request');
}

export function canApproveAuditHold(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('audit-log:hold:approve');
}

export function canReviewAccountClosure(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('customer-closure:review');
}

export function canApproveAccountClosure(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes('customer-closure:approve');
}

export function canAccessAuditTrail(
  profile: Pick<ServerUserProfile, 'userType' | 'permissions'>,
): boolean {
  return (
    canReadAuditLogs(profile) ||
    canRequestAuditHold(profile) ||
    canApproveAuditHold(profile)
  );
}

function readStringField(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return '';
}

function readCurrentUserRole(record: Record<string, unknown>): string {
  const roleObj = record.role ?? record.roles;
  if (roleObj && typeof roleObj === 'object' && !Array.isArray(roleObj)) {
    const roleName = readStringField(roleObj as Record<string, unknown>, ['name']);
    if (roleName) return roleName;
  }

  const rawRole = readStringField(record, ['role', 'user_type']);
  if (!rawRole) return '';
  if (rawRole.toUpperCase() === 'ADMIN' || rawRole.toUpperCase() === 'SUPER_ADMIN') {
    return rawRole.toUpperCase() === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin';
  }
  if (rawRole.toUpperCase() === 'STAFF') return 'Staff';
  return rawRole;
}

const EMPTY_SERVER_PROFILE: ServerUserProfile = {
  staffId: '',
  email: '',
  firstName: '',
  fullName: '',
  role: '',
  userType: '',
  permissions: [],
};

/**
 * Resolves the signed-in admin's display name, role, user_type, and permissions
 * from `GET /api/user/admin/me`. Returns empty values when unavailable.
 *
 * Cached for one server render only, so a layout and its page share one call.
 * Nothing is kept between requests or between staff members.
 */
export const getCurrentUserProfile = cache(async (): Promise<ServerUserProfile> => {
  try {
    const response = await authenticatedServerFetch('/api/user/admin/me');
    if (!response.ok) return EMPTY_SERVER_PROFILE;

    const body: unknown = await response.json();
    const data = (body as { data?: unknown } | null)?.data;
    const rawUser = (data as { data?: unknown } | undefined)?.data ?? data ?? body;
    if (!rawUser || typeof rawUser !== 'object' || Array.isArray(rawUser)) {
      return EMPTY_SERVER_PROFILE;
    }

    const record = rawUser as Record<string, unknown>;
    const staffId = readStringField(record, ['staffId', 'staff_id', 'id']);
    const email = readStringField(record, ['email', 'staffEmail', 'staff_email']);
    const explicitFirst = readStringField(record, ['staffFirstName', 'first_name', 'firstName']);
    const explicitLast = readStringField(record, ['staffLastName', 'last_name', 'lastName']);
    const explicitFull = readStringField(record, ['fullName', 'full_name', 'name']);

    const fullName = [explicitFirst, explicitLast].filter(Boolean).join(' ') || explicitFull;
    const firstName = explicitFirst || (explicitFull ? (explicitFull.split(/\s+/)[0] ?? '') : '');
    const role = readCurrentUserRole(record);
    const userType = readStringField(record, ['user_type']).toUpperCase();
    const permissions = Array.isArray(record.permissions)
      ? record.permissions.filter((item): item is string => typeof item === 'string')
      : [];

    return { staffId, email, firstName, fullName, role, userType, permissions };
  } catch {
    return EMPTY_SERVER_PROFILE;
  }
});
