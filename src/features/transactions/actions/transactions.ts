import type {
  PaginatedTransactions,
  Transaction,
  TransactionAuditEvent,
  TransactionChannel,
  TransactionDirection,
  TransactionListParams,
  TransactionStatus,
  TransactionType,
} from '../types/transaction';
import { authenticatedServerFetch } from '@/lib/server/auth-session';
import {
  DEFAULT_TRANSACTIONS_PER_PAGE,
  buildTransactionQueryString,
  parseTransactionsReportResponse,
  parseTransactionsResponse,
} from '../mappers';
import { summarizeTransactions, type TransactionSummary } from '../utils';

/**
 * Reads transactions from the admin endpoint through the server-side
 * authenticated API session.
 */

const DEMO_CUSTOMERS = [
  ['Chinedu Okafor', 'chinedu.okafor@gmail.com'],
  ['Kemi Alabi', 'kemi.alabi@gmail.com'],
  ['Emeka Obi', 'emeka.obi@gmail.com'],
  ['Halima Yusuf', 'halima.yusuf@gmail.com'],
  ['Obinna Nnamdi', 'obinna.nnamdi@gmail.com'],
  ['Fatima Bello', 'fatima.bello@gmail.com'],
  ['Chidi Eze', 'chidi.eze@gmail.com'],
  ['Ngozi Umeh', 'ngozi.umeh@gmail.com'],
  ['Yakubu Garba', 'yakubu.garba@gmail.com'],
  ['Chiamaka Okeke', 'chiamaka.okeke@gmail.com'],
  ['Danjuma Shehu', 'danjuma.shehu@gmail.com'],
  ['Precious Udo', 'precious.udo@gmail.com'],
  ['Ibrahim Musa', 'ibrahim.musa@gmail.com'],
  ['Amaka Nwosu', 'amaka.nwosu@gmail.com'],
  ['Tunde Bakare', 'tunde.bakare@gmail.com'],
  ['Ifeoma Chukwu', 'ifeoma.chukwu@gmail.com'],
  ['Segun Adeyemi', 'segun.adeyemi@gmail.com'],
  ['Grace Eze', 'grace.eze@gmail.com'],
  ['Bola Hassan', 'bola.hassan@gmail.com'],
] as const;

const BENEFICIARY_BANKS = [
  'GTBank',
  'Access Bank',
  'Zenith Bank',
  'UBA',
  'First Bank',
  'Kuda MFB',
  'Moniepoint MFB',
  'Opay',
] as const;

const BENEFICIARY_NAMES = [
  'Adaeze Okonkwo',
  'Michael Eze',
  'Blessing Ude',
  'Samuel Adewale',
  'Rita Nwachukwu',
  'Peter Okoro',
  'Funke Ogundele',
  'John Danladi',
] as const;

const TYPE_NARRATIONS: Record<TransactionType, string[]> = {
  transfer: ['Funds transfer', 'Transfer to family', 'Business payment', 'Rent payment'],
  airtime: ['Airtime top-up', 'Recharge card purchase'],
  data: ['Data bundle purchase', 'Internet subscription'],
  electricity: ['Electricity bill - prepaid', 'Electricity bill - postpaid'],
  cable_tv: ['DSTV subscription', 'GOTV subscription', 'Startimes subscription'],
  investment: ['Investment top-up', 'Investment payout', 'Fixed deposit rollover'],
  loan: ['Loan disbursement', 'Loan repayment'],
};

/** Deterministic pseudo-random generator so the mock dataset is stable across reloads. */
function mulberry32(seed: number) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(42);

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function accountNumberFor(customerIndex: number): string {
  return `22${String(10_000_000 + customerIndex * 137).slice(0, 8)}`;
}

const TYPE_POOL: TransactionType[] = [
  'transfer',
  'transfer',
  'transfer',
  'airtime',
  'airtime',
  'data',
  'data',
  'electricity',
  'cable_tv',
  'investment',
  'investment',
  'loan',
];

const STATUS_POOL: TransactionStatus[] = [
  'successful',
  'successful',
  'successful',
  'successful',
  'successful',
  'successful',
  'successful',
  'pending',
  'pending',
  'failed',
];

const CHANNEL_POOL: TransactionChannel[] = ['mobile', 'mobile', 'mobile', 'web'];

function directionFor(type: TransactionType): TransactionDirection {
  if (type === 'transfer') return pick(['credit', 'debit', 'debit']);
  if (type === 'investment') return pick(['credit', 'debit']);
  if (type === 'loan') return pick(['credit', 'debit']);
  return 'debit';
}

function amountFor(type: TransactionType): number {
  switch (type) {
    case 'transfer':
      return randomInt(5_000, 7_500_000);
    case 'airtime':
      return randomInt(500, 10_000);
    case 'data':
      return randomInt(1_000, 25_000);
    case 'electricity':
      return randomInt(3_000, 60_000);
    case 'cable_tv':
      return randomInt(2_500, 30_000);
    case 'investment':
      return randomInt(50_000, 5_000_000);
    case 'loan':
      return randomInt(100_000, 5_000_000);
    default:
      return randomInt(1_000, 100_000);
  }
}

function feeFor(type: TransactionType, amount: number): number {
  if (type === 'transfer') return amount > 5_000 ? randomInt(10, 55) * 10 : 10;
  if (type === 'loan') return 0;
  if (type === 'investment') return 0;
  return randomInt(0, 50);
}

function riskScoreFor(): number {
  // Weighted toward low risk, with a realistic tail of medium/high scores.
  const roll = random();
  if (roll < 0.82) return randomInt(2, 49);
  if (roll < 0.95) return randomInt(50, 74);
  return randomInt(75, 99);
}

function fraudFlagFor(riskScore: number): Transaction['fraudFlag'] {
  if (riskScore >= 75) {
    return {
      flagged: true,
      reason: pick([
        'Unusual transaction velocity for this account',
        'Amount significantly above customer average',
        'Beneficiary account previously linked to disputes',
        'Device/location mismatch detected',
      ]),
    };
  }
  if (riskScore >= 50 && random() < 0.35) {
    return { flagged: true, reason: 'Flagged for manual review - above threshold' };
  }
  return { flagged: false, reason: null };
}

function beneficiaryFor(type: TransactionType, direction: TransactionDirection): Transaction['beneficiary'] {
  if (type !== 'transfer' || direction !== 'debit') return null;
  const index = randomInt(0, BENEFICIARY_NAMES.length - 1);
  return {
    name: BENEFICIARY_NAMES[index],
    accountNumber: `01${String(30_000_000 + index * 911).slice(0, 8)}`,
    bank: pick(BENEFICIARY_BANKS),
  };
}

function auditTrailFor(status: TransactionStatus, date: Date, fraudFlagged: boolean): TransactionAuditEvent[] {
  const events: TransactionAuditEvent[] = [
    { timestamp: date.toISOString(), actor: 'System', action: 'Transaction initiated' },
  ];
  const riskCheck = new Date(date.getTime() + 2_000);
  events.push({
    timestamp: riskCheck.toISOString(),
    actor: 'Risk Engine',
    action: fraudFlagged ? 'Risk check completed - flagged for review' : 'Risk check completed - passed',
  });
  if (fraudFlagged) {
    const review = new Date(date.getTime() + 60_000);
    events.push({ timestamp: review.toISOString(), actor: 'Fraud Detection', action: 'Escalated to compliance queue' });
  }
  const resolved = new Date(date.getTime() + (fraudFlagged ? 180_000 : 5_000));
  const statusLabel = status === 'successful' ? 'successful' : status === 'pending' ? 'pending confirmation' : 'failed';
  events.push({ timestamp: resolved.toISOString(), actor: 'System', action: `Status updated to ${statusLabel}` });
  return events;
}

const TOTAL_ROWS = 320;
const START_DATE = new Date('2026-10-25T18:00:00+01:00');

function buildTransactions(): Transaction[] {
  const transactions: Transaction[] = [];

  for (let index = 0; index < TOTAL_ROWS; index += 1) {
    const customerIndex = index % DEMO_CUSTOMERS.length;
    const [customerName, customerEmail] = DEMO_CUSTOMERS[customerIndex];
    const type = pick(TYPE_POOL);
    const direction = directionFor(type);
    const status = pick(STATUS_POOL);
    const channel = pick(CHANNEL_POOL);
    const amount = amountFor(type);
    const fee = feeFor(type, amount);
    const riskScore = riskScoreFor();
    const fraudFlag = fraudFlagFor(riskScore);
    const beneficiary = beneficiaryFor(type, direction);

    // Spread rows backwards in time so the default (unsorted) order is already
    // newest-first; `getTransactions`/the table hook also sort explicitly by date.
    const date = new Date(START_DATE);
    date.setMinutes(date.getMinutes() - index * randomInt(20, 90));

    transactions.push({
      id: `txn_${String(index + 1).padStart(4, '0')}`,
      reference: `SHL${String(900_000 - index).padStart(8, '0')}`,
      customerName,
      customerEmail,
      accountNumber: accountNumberFor(customerIndex),
      type,
      narration: pick(TYPE_NARRATIONS[type]),
      amount,
      fee,
      direction,
      channel,
      status,
      date: date.toISOString(),
      riskScore,
      fraudFlag,
      beneficiary,
      auditTrail: auditTrailFor(status, date, fraudFlag.flagged),
    });
  }

  return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

const ALL_DEMO_TRANSACTIONS = buildTransactions();

export function isLiveTransactionsApi(): boolean {
  return true;
}

export function getDemoTransactions(): Transaction[] {
  return ALL_DEMO_TRANSACTIONS;
}

export async function getTransactions(params: TransactionListParams = {}): Promise<PaginatedTransactions> {
  const page = params.page && params.page > 0 ? params.page : 1;
  const perPage = params.per_page && params.per_page > 0 ? params.per_page : DEFAULT_TRANSACTIONS_PER_PAGE;

  if (isLiveTransactionsApi()) {
    const query = buildTransactionQueryString({ ...params, page, per_page: perPage });
    const response = await authenticatedServerFetch(`/api/transactions/transaction?${query}`);
    if (!response.ok) {
      throw new Error('Unable to load transactions. Please try again.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Unable to load transactions. Please try again.');
    }

    return parseTransactionsResponse(payload, page, perPage);
  }

  const total = ALL_DEMO_TRANSACTIONS.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    data: ALL_DEMO_TRANSACTIONS.slice(start, start + perPage),
    meta: {
      total,
      page,
      last_page: lastPage,
      per_page: perPage,
    },
  };
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Fetches overview card totals from `GET /api/user/admin/reports/transactions`.
 * Optionally accepts inclusive Lagos `from` and `to` (`YYYY-MM-DD`) dates.
 */
export async function getTransactionsSummary(params: {
  from?: string;
  to?: string;
} = {}): Promise<TransactionSummary> {
  if (!isLiveTransactionsApi()) {
    return summarizeTransactions(ALL_DEMO_TRANSACTIONS);
  }

  const searchParams = new URLSearchParams();
  if (params.from && ISO_DATE_ONLY.test(params.from)) searchParams.set('from', params.from);
  if (params.to && ISO_DATE_ONLY.test(params.to)) searchParams.set('to', params.to);
  const query = searchParams.toString();
  const path = query
    ? `/api/user/admin/reports/transactions?${query}`
    : '/api/user/admin/reports/transactions';

  const response = await authenticatedServerFetch(path);
  if (!response.ok) {
    throw new Error('Unable to load transactions summary. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Unable to load transactions summary. Please try again.');
  }

  return parseTransactionsReportResponse(payload);
}
