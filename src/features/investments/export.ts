import type { Investment } from './types/investment';
import { INVESTMENT_STATUS_LABEL } from './components/InvestmentsView';
import { getInvestmentStatusBucket } from './utils';

const COLUMNS = ['Customer', 'Email', 'Reference', 'Product', 'Amount', 'Rate', 'Maturity', 'Status'];

function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportInvestmentsToCsv(investments: Investment[]) {
  const rows = investments.map((investment) => [
    investment.customerName,
    investment.customerEmail,
    investment.reference,
    investment.product,
    investment.amount,
    investment.rate,
    investment.maturity,
    INVESTMENT_STATUS_LABEL[getInvestmentStatusBucket(investment)],
  ]);

  const lines = [
    csvEscape('SFCL Admin - Investments export'),
    csvEscape(`Generated: ${new Date().toLocaleString('en-GB')}`),
    csvEscape(`Rows: ${investments.length}`),
    '',
    COLUMNS.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `investments-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
