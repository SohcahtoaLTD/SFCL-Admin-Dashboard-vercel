import type { LoginFormValues } from '../schema';
import { apiFetch, unauthenticatedApiFetch } from '@/lib/api-client';

export async function login(payload: LoginFormValues): Promise<void> {
  await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: payload.email.trim(), password: payload.password }),
  });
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
