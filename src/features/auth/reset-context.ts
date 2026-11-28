const RESET_CONTEXT_KEY = 'sfcl.admin.password-reset';

export interface PasswordResetContext {
  email: string;
  requestToken: string;
  otp?: string;
}

export function savePasswordResetContext(context: PasswordResetContext): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(RESET_CONTEXT_KEY, JSON.stringify(context));
}

export function readPasswordResetContext(): PasswordResetContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(RESET_CONTEXT_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const context = value as Partial<PasswordResetContext>;
    if (typeof context.email !== 'string' || typeof context.requestToken !== 'string') return null;
    return {
      email: context.email,
      requestToken: context.requestToken,
      ...(typeof context.otp === 'string' ? { otp: context.otp } : {}),
    };
  } catch {
    return null;
  }
}

export function clearPasswordResetContext(): void {
  if (typeof window !== 'undefined') window.sessionStorage.removeItem(RESET_CONTEXT_KEY);
}
