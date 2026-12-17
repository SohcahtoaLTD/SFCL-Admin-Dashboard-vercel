import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-session-client', () => ({ notifyAuthenticationFailure: vi.fn() }));

import { notifyAuthenticationFailure } from '@/lib/auth-session-client';
import {
  createAdminUserClient,
  fetchAdminUsersClient,
  deleteAdminUserClient,
  setAdminActiveClient,
} from './admin-users.client';

const ID = 'a41f9c20-6b3d-4e7f-8a1b-5c2d3e4f5a6b';
const fetchMock = vi.fn();

const detail = (account_status?: string) =>
  Response.json({ data: { data: { staffId: ID, staffFirstName: 'Grace', account_status } } });
const toggles = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/toggle/'));

describe('admin account actions', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock));
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('flips the status once and returns the confirmed record', async () => {
    fetchMock
      .mockResolvedValueOnce(detail('ACTIVE'))
      .mockResolvedValueOnce(Response.json({ success: true }))
      .mockResolvedValueOnce(detail('INACTIVE'));

    await expect(setAdminActiveClient(ID, false)).resolves.toMatchObject({
      displayStatus: 'inactive',
    });
    expect(toggles()).toHaveLength(1);
    expect(toggles()[0][1]).toMatchObject({ method: 'PATCH' });
  });

  it('does not flip an admin who already has the requested status', async () => {
    fetchMock.mockResolvedValueOnce(detail('INACTIVE'));
    await setAdminActiveClient(ID, false);
    expect(toggles()).toHaveLength(0);
  });

  it('reports a change the API did not apply', async () => {
    fetchMock
      .mockResolvedValueOnce(detail('ACTIVE'))
      .mockResolvedValueOnce(Response.json({ success: true }))
      .mockResolvedValueOnce(detail('ACTIVE'));
    await expect(setAdminActiveClient(ID, false)).rejects.toThrow(/couldn't confirm/i);
  });

  it('changes nothing when the current status is missing', async () => {
    fetchMock.mockResolvedValueOnce(detail());
    await expect(setAdminActiveClient(ID, false)).rejects.toThrow('nothing was changed');
    expect(toggles()).toHaveLength(0);
  });

  it('does not claim success when the new status cannot be read', async () => {
    for (const readBack of [detail(), Response.json({}, { status: 500 })]) {
      fetchMock
        .mockResolvedValueOnce(detail('ACTIVE'))
        .mockResolvedValueOnce(Response.json({ success: true }))
        .mockResolvedValueOnce(readBack);
      await expect(setAdminActiveClient(ID, false)).rejects.toThrow(/couldn't confirm/i);
    }
  });

  it('replaces raw network errors and keeps the reasons the API gives', async () => {
    const input = {
      staffFirstName: 'Grace',
      staffLastName: 'Ilori',
      staffEmail: 'grace@example.test',
      user_type: 'STAFF' as const,
      role: 'r',
      business_unit: 'u',
      office_branch: 'b',
    };
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(createAdminUserClient(input)).rejects.toThrow('Unable to reach the server');

    fetchMock.mockResolvedValueOnce(
      Response.json({ error: { message: 'Admin Already Exist' } }, { status: 409 }),
    );
    await expect(createAdminUserClient(input)).rejects.toThrow('Admin Already Exist');

    fetchMock.mockResolvedValueOnce(
      Response.json(
        { meta: { errors: [{ property: 'role', message: 'Role is not valid' }] } },
        { status: 400 },
      ),
    );
    await expect(createAdminUserClient(input)).rejects.toThrow('Role is not valid');
  });

  it('explains a refused delete', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 403 }));
    await expect(deleteAdminUserClient(ID)).rejects.toThrow('Only a Super Admin can delete');
  });

  it('signs out on a 401 without putting session text on the page', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(fetchAdminUsersClient()).rejects.toThrow(
      'Unable to load admin users. Please try again.',
    );
    await expect(deleteAdminUserClient(ID)).rejects.toThrow(/^Unable to delete this admin/);
    expect(notifyAuthenticationFailure).toHaveBeenCalled();
  });
});
