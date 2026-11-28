/**
 * Pure, deterministic helpers for the admin auth flow — no React, no I/O.
 */

export interface PasswordRequirement {
  label: string;
  met: boolean;
}

/** The 4 live password rules shown under the password field. */
export function getPasswordRequirements(password: string): PasswordRequirement[] {
  return [
    { label: 'Contains a letter', met: /[A-Za-z]/.test(password) },
    { label: 'Contains a number', met: /\d/.test(password) },
    { label: 'Has 8+ or more characters', met: password.length >= 8 },
    {
      label: 'Has 1 or more special characters',
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

/** "yourname@email.com" -> "y**@email.com" */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, 1);
  return `${visible}**@${domain}`;
}

/** 98 -> "1:38" */
export function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(totalSeconds, 0);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
