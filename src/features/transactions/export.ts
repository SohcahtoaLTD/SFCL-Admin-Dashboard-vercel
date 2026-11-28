import type { Transaction } from './types/transaction';
import { describeFilters, type TransactionFilters } from './types/filters';
import { CHANNEL_LABEL, TYPE_LABEL } from './utils';

const COLUMNS = ['Transaction ID', 'Date/Time', 'Customer name', 'Account number', 'Type', 'Amount', 'Channel', 'Status', 'Risk score'];

function toRow(transaction: Transaction): (string | number)[] {
  return [
    transaction.id,
    new Date(transaction.date).toLocaleString('en-GB'),
    transaction.customerName,
    transaction.accountNumber,
    TYPE_LABEL[transaction.type],
    transaction.amount,
    CHANNEL_LABEL[transaction.channel],
    transaction.status,
    transaction.riskScore,
  ];
}

function headerLines(filters: TransactionFilters, count: number): string[] {
  const filterDescriptions = describeFilters(filters);
  return [
    'SFCL Admin - Transaction export',
    `Generated: ${new Date().toLocaleString('en-GB')}`,
    `Rows: ${count}`,
    `Applied filters: ${filterDescriptions.length ? filterDescriptions.join('; ') : 'None'}`,
  ];
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function csvEscape(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function exportTransactionsToCsv(transactions: Transaction[], filters: TransactionFilters) {
  const lines = [
    ...headerLines(filters, transactions.length).map((line) => csvEscape(line)),
    '',
    COLUMNS.map(csvEscape).join(','),
    ...transactions.map((transaction) => toRow(transaction).map(csvEscape).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `transactions-${Date.now()}.csv`);
}

export async function exportTransactionsToPdf(transactions: Transaction[], filters: TransactionFilters) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'landscape' });
  const lines = headerLines(filters, transactions.length);

  doc.setFontSize(14);
  doc.text(lines[0], 14, 14);
  doc.setFontSize(9);
  lines.slice(1).forEach((line, index) => {
    doc.text(line, 14, 20 + index * 5);
  });

  autoTable(doc, {
    startY: 20 + lines.slice(1).length * 5 + 4,
    head: [COLUMNS],
    body: transactions.map(toRow),
    styles: { fontSize: 7 },
    headStyles: { fillColor: [221, 79, 5] },
  });

  doc.save(`transactions-${Date.now()}.pdf`);
}
