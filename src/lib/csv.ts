const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;

/**
 * Escapes a CSV cell value and neutralizes spreadsheet formula injection (CWE-1236)
 * by prefixing leading `=`, `+`, `-`, `@`, tab, or carriage-return characters in strings.
 */
export function csvEscape(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  const raw = String(value);
  const safe = FORMULA_PREFIX_PATTERN.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
