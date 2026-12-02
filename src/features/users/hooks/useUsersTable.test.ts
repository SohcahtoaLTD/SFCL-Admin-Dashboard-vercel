// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as usersClient from '../actions/users.client';
import type { AdminUser, CustomerOverviewSummary } from '../types/user';
import { useUsersTable } from './useUsersTable';

vi.mock('../actions/users.client', () => ({
  fetchAllCustomersClient: vi.fn(),
  fetchCustomerOverviewClient: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

function makeUser(index: number, status: AdminUser['status']): AdminUser {
  return {
    id: `usr_${index}`,
    name: `Customer ${index}`,
    email: `customer${index}@example.com`,
    phone: `080000000${String(index).padStart(2, '0')}`,
    role: 'customer',
    status,
    tier: 'Tier 1',
    walletBalance: 10_000,
    joinedDate: '2026-11-20T09:00:00Z',
  };
}

const OVERVIEW: CustomerOverviewSummary = {
  activeCustomers: 14,
  incompleteRegistrations: 0,
  inactiveCustomers: 5,
  adminUsers: 1,
  activeAdmins: 1,
};

describe('useUsersTable', () => {
  it('shows all 5 inactive users on a single page when 19 total customers span 2 pages', async () => {
    // 19 users total: 14 active + 5 inactive (2 in first 15, 3 in remaining 4)
    const allUsers: AdminUser[] = [
      ...Array.from({ length: 13 }, (_, i) => makeUser(i + 1, 'active')),
      makeUser(14, 'suspended'),
      makeUser(15, 'suspended'),
      makeUser(16, 'active'),
      makeUser(17, 'suspended'),
      makeUser(18, 'suspended'),
      makeUser(19, 'suspended'),
    ];

    vi.mocked(usersClient.fetchAllCustomersClient).mockResolvedValue({
      items: allUsers,
      truncated: false,
    });
    vi.mocked(usersClient.fetchCustomerOverviewClient).mockResolvedValue(OVERVIEW);

    const { result } = renderHook(() => useUsersTable({ isLiveApi: true }));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Unfiltered: 19 users -> 2 pages (15 + 4)
    expect(result.current.totalCount).toBe(19);
    expect(result.current.pageCount).toBe(2);
    expect(result.current.visibleRows).toHaveLength(15);
    expect(result.current.startItem).toBe(1);
    expect(result.current.endItem).toBe(15);

    // Move to page 2, then filter by Inactive ('suspended')
    act(() => {
      result.current.setPage(2);
    });
    expect(result.current.page).toBe(2);
    expect(result.current.visibleRows).toHaveLength(4);

    act(() => {
      result.current.setStatus('suspended');
    });

    // All 5 inactive users must appear on page 1 of 1
    expect(result.current.page).toBe(1);
    expect(result.current.pageCount).toBe(1);
    expect(result.current.totalCount).toBe(5);
    expect(result.current.visibleRows).toHaveLength(5);
    expect(result.current.startItem).toBe(1);
    expect(result.current.endItem).toBe(5);
    expect(result.current.visibleRows.every((u) => u.status === 'suspended')).toBe(true);
  });

  it('reports a truncated load so the view can say search is partial', async () => {
    vi.mocked(usersClient.fetchAllCustomersClient).mockResolvedValue({
      items: [makeUser(1, 'active')],
      truncated: true,
    });
    vi.mocked(usersClient.fetchCustomerOverviewClient).mockResolvedValue(OVERVIEW);

    const { result } = renderHook(() => useUsersTable({ isLiveApi: true }));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.isTruncated).toBe(true);
  });
});
