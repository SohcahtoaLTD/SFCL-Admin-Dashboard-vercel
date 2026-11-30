import type { Loan } from './types/loan';
import { LOAN_STATUS_LABEL } from './components/LoansView';

const COLUMNS = ['Customer', 'Email', 'Reference', 'Product', 'Amount', 'Tenor', 'Status', 'Requested'];

function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportLoansToCsv(loans: Loan[]) {
  const rows = loans.map((loan) => [
    loan.customerName,
    loan.customerEmail,
    loan.reference,
    loan.productName ?? loan.product,
    loan.amount,
    loan.tenor,
    LOAN_STATUS_LABEL[loan.status],
    loan.requested,
  ]);

  const lines = [
    csvEscape('SFCL Admin - Loans export'),
    csvEscape(`Generated: ${new Date().toLocaleString('en-GB')}`),
    csvEscape(`Rows: ${loans.length}`),
    '',
    COLUMNS.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `loans-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
