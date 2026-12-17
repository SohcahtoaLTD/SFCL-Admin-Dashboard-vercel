import type { LoginFormValues } from '../schema';
import { apiFetch, unauthenticatedApiFetch } from '@/lib/api-client';

export interface LoginResult {
  mustSetPassword: boolean;
  message?: string;
}

export async function login(payload: LoginFormValues): Promise<LoginResult> {
  const response = await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: payload.email.trim(), password: payload.password }),
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const data = body?.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : null;
  if (data?.must_set_password === true) {
    return {
      mustSetPassword: true,
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  }
  return { mustSetPassword: false };
}

export class FirstPasswordApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'FirstPasswordApiError';
    this.status = status;
  }
}

export async function setFirstPassword(input: {
  email: string;
  old_password: string;
  new_password: string;
}): Promise<string> {
  const response = await fetch('/api/auth/public/password/first-set', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim(),
      old_password: input.old_password,
      new_password: input.new_password,
    }),
  });

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;

  if (!response.ok) {
    const metaErrors =
      body?.meta && typeof body.meta === 'object'
        ? (body.meta as Record<string, unknown>).errors
        : null;
    if (Array.isArray(metaErrors)) {
      const joined = metaErrors
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .join(' ');
      if (joined) throw new FirstPasswordApiError(joined, response.status);
    }
    const errMsg =
      body?.error && typeof body.error === 'object'
        ? (body.error as Record<string, unknown>).message
        : null;
    const message =
      typeof errMsg === 'string' && errMsg.trim()
        ? errMsg.trim()
        : 'Unable to set password. Please try again.';
    throw new FirstPasswordApiError(message, response.status);
  }

  // data.message is 1 level deep per New admin first password API spec
  const data = body?.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : null;
  return typeof data?.message === 'string' && data.message.trim()
    ? data.message.trim()
    : 'Your password is set. Sign in with your new password.';
}

function readRequestToken(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const root = body as Record<string, unknown>;
  const data = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null;
  const nested = data?.data;
  const nestedRecord = nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : null;
  const token =
    (typeof nested === 'string' ? nested : null) ??
    (typeof nestedRecord?.request_token === 'string' ? nestedRecord.request_token : null) ??
    (typeof data?.request_token === 'string' ? data.request_token : null) ??
    (typeof root.request_token === 'string' ? root.request_token : null);
  return token?.trim() || null;
}

/** Starts (or re-sends) the backend's password-reset email and returns its request token. */
export async function requestPasswordReset(email: string): Promise<string> {
  const response = await unauthenticatedApiFetch('/api/user/admin/auth/forgot/password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
  const body: unknown = await response.json();
  const requestToken = readRequestToken(body);
  if (!requestToken) throw new Error('Unable to start password reset. Please try again.');
  return requestToken;
}

export async function verifyPasswordResetCode(input: {
  email: string;
  requestToken: string;
  otp: string;
}): Promise<void> {
  await unauthenticatedApiFetch('/api/user/admin/auth/token/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      request_token: input.requestToken,
      request_otp: input.otp,
    }),
  });
}

export async function updatePassword(input: {
  email: string;
  requestToken: string;
  otp: string;
  password: string;
}): Promise<void> {
  await unauthenticatedApiFetch('/api/user/admin/auth/password/new/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      new_password: input.password,
      request_token: input.requestToken,
      request_otp: input.otp,
    }),
  });
}
