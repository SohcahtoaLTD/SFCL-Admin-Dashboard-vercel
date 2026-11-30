import type { AdminUser } from './types/user';

const COLUMNS = ['Customer', 'Email', 'Phone', 'Tier', 'Wallet balance', 'Status', 'Registered'];

function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportUsersToCsv(users: AdminUser[]) {
  const rows = users.map((user) => [
    user.name,
    user.email,
    user.phone,
    user.tier ?? '—',
    user.walletBalance ?? 0,
    user.status,
    user.joinedDate,
  ]);

  const lines = [
    csvEscape('SFCL Admin - Customer export'),
    csvEscape(`Generated: ${new Date().toLocaleString('en-GB')}`),
    csvEscape(`Rows: ${users.length}`),
    '',
    COLUMNS.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `customers-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
