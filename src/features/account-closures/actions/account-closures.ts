import 'server-only';
import { parseCustomerDetailResponse } from '@/features/users/server';
import { authenticatedServerFetch } from '@/lib/server/auth-session';
import { parseAccountClosuresListResponse } from '../mappers';
import type {
  AccountClosureCustomer,
  AccountClosureRecord,
  AccountClosureStatus,
} from '../types/account-closure';

/** Upper bound on customer lookups per page load. */
const MAX_CUSTOMER_LOOKUPS = 25;

export interface OpenAccountClosures {
  records: AccountClosureRecord[];
  /** Customer name and email by `user_id`. The list endpoint returns IDs only. */
  customers: Record<string, AccountClosureCustomer>;
  /** True when the queue could not be loaded, so a zero count isn't trusted. */
  unavailable: boolean;
}

async function getAccountClosures(status: AccountClosureStatus): Promise<AccountClosureRecord[]> {
  const response = await authenticatedServerFetch(
    `/api/user/admin/account-closures?status=${status}`,
  );
  if (!response.ok) {
    throw new Error('Unable to load account deletion requests.');
  }
  return parseAccountClosuresListResponse(await response.json());
}

async function getClosureCustomer(userId: string): Promise<AccountClosureCustomer | null> {
  try {
    const response = await authenticatedServerFetch(
      `/api/user/admin/customers/${encodeURIComponent(userId)}`,
    );
    if (!response.ok) return null;
    const { user } = parseCustomerDetailResponse(await response.json());
    return { name: user.name, email: user.email };
  } catch {
    return null;
  }
}

/**
 * Requests still waiting on an admin: PENDING (to review) and RECOMMENDED
 * (to approve), newest first, with the customer's name and email where they
 * could be looked up. Each status returns up to 100.
 */
export async function getOpenAccountClosures(): Promise<OpenAccountClosures> {
  const results = await Promise.allSettled([
    getAccountClosures('PENDING'),
    getAccountClosures('RECOMMENDED'),
  ]);
  // Keep whichever status loaded; one failing shouldn't hide the other.
  const records = results
    .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unavailable = results.some((result) => result.status === 'rejected');

  const userIds = Array.from(new Set(records.map((record) => record.userId).filter(Boolean))).slice(
    0,
    MAX_CUSTOMER_LOOKUPS,
  );
  const lookups = await Promise.all(
    userIds.map(async (userId) => [userId, await getClosureCustomer(userId)] as const),
  );
  const customers: Record<string, AccountClosureCustomer> = {};
  for (const [userId, customer] of lookups) {
    if (customer) customers[userId] = customer;
  }
  return { records, customers, unavailable };
}
