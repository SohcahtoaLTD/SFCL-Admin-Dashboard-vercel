// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-session-client', () => ({ notifyAuthenticationFailure: vi.fn() }));
vi.mock('@/lib/notify', () => ({ showSuccessToast: vi.fn() }));

import { AdminUsersView } from './AdminUsersView';

const record = (staffId: string, staffFirstName: string, user_type: string) => ({
  staffId,
  staffFirstName,
  staffLastName: 'Test',
  staffEmail: `${staffId}@example.test`,
  user_type,
  account_status: 'ACTIVE',
  last_login: '2026-12-10T09:14:22.000Z',
  roles: { id: 'role-a', name: 'Role A' },
});

let people: Array<ReturnType<typeof record>>;
let calls: string[];
/** Return a response to override the default backend for one request. */
let override: (method: string, path: string) => Response | Promise<Response> | undefined;

beforeEach(() => {
  people = [
    record('super', 'Tolu', 'SUPER_ADMIN'),
    record('me', 'Ada', 'ADMIN'),
    record('grace', 'Grace', 'STAFF'),
  ];
  calls = [];
  override = () => undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const path = url.replace('/api/authenticated/api/user', '');
      calls.push(`${method} ${path}`);
      const custom = await override(method, path);
      if (custom) return custom;
      const id = path.split('/').pop();
      const person = people.find((item) => item.staffId === id);
      if (method === 'DELETE') people = people.filter((item) => item !== person);
      if (path.includes('/toggle/') && person) {
        person.account_status = person.account_status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      }
      return Response.json({ data: path === '/admin' ? people : (person ?? []) });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openSheet(name: string) {
  render(<AdminUsersView canManageAdmins currentStaffId="me" />);
  fireEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
}
const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name }).disabled;

describe('AdminUsersView', () => {
  it('hides every management action from admins who cannot manage others', async () => {
    render(<AdminUsersView canManageAdmins={false} currentStaffId="me" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Grace Test' }));
    await screen.findByRole('dialog');
    for (const name of ['Add admin user', 'Edit access', 'Deactivate admin', 'Delete admin']) {
      expect(screen.queryByRole('button', { name, hidden: true })).toBeNull();
    }
  });

  it.each(['Tolu Test', 'Ada Test'])('blocks deactivate and delete for %s', async (name) => {
    await openSheet(name);
    expect(isDisabled('Deactivate admin')).toBe(true);
    expect(isDisabled('Delete admin')).toBe(true);
  });

  it('deactivates only after confirmation and updates the list', async () => {
    await openSheet('Grace Test');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate admin' }));
    const dialog = await screen.findByRole('dialog', { name: 'Deactivate admin?' });
    expect(calls.some((call) => call.includes('/toggle/'))).toBe(false);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate admin' }));
    await screen.findByRole('button', { name: 'Activate admin' });
    expect(calls.filter((call) => call === 'PATCH /admin/toggle/grace')).toHaveLength(1);
  });

  it('keeps the dialog open and reloads the list when the result is in doubt', async () => {
    await openSheet('Grace Test');
    override = (method) => {
      if (method === 'DELETE') throw new TypeError('Failed to fetch');
      return undefined;
    };
    fireEvent.click(screen.getByRole('button', { name: 'Delete admin' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete admin?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete admin' }));

    expect(await within(dialog).findByText(/Unable to reach the server/)).toBeTruthy();
    await waitFor(() => expect(calls.filter((call) => call === 'GET /admin')).toHaveLength(2));
  });

  it('shows no error text when permissions could not be loaded', async () => {
    override = (_method, path) =>
      path === '/admin/a/grace' ? Response.json({}, { status: 500 }) : undefined;
    await openSheet('Grace Test');
    await waitFor(() => expect(calls).toContain('GET /admin/a/grace'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Couldn't load/)).toBeNull();
  });

  it('shows 0 on every card when the list fails to load', async () => {
    override = () => Response.json({}, { status: 500 });
    render(<AdminUsersView canManageAdmins currentStaffId="me" />);
    await screen.findByText('Could not load admin users');
    expect(screen.getAllByText('0')).toHaveLength(4);
  });

  it('waits for the full record before allowing an edit', async () => {
    let release: (response: Response) => void = () => {};
    override = (_method, path) =>
      path === '/admin/a/grace'
        ? new Promise<Response>((resolve) => {
            release = resolve;
          })
        : undefined;
    await openSheet('Grace Test');
    expect(isDisabled('Edit access')).toBe(true);
    release(Response.json({ data: people[2] }));
    await waitFor(() => expect(isDisabled('Edit access')).toBe(false));
  });
});
