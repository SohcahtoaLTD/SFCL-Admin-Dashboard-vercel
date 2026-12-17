// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-session-client', () => ({ notifyAuthenticationFailure: vi.fn() }));
vi.mock('@/lib/notify', () => ({ showSuccessToast: vi.fn() }));

import { RolesView } from './RolesView';

const READ = { id: 'p-read', name: 'audit-log:read', description: 'View the audit trail' };
const HOLD = { id: 'p-hold', name: 'audit-log:hold:request', description: null };

interface RoleDto {
  id: string;
  name: string;
  description: string | null;
  permissions: Array<typeof READ | typeof HOLD>;
}

let roles: RoleDto[];
let calls: Array<{ method: string; path: string; body: unknown }>;
/** Return a response to override the default backend for one request. */
let override: (method: string, path: string) => Response | Promise<Response> | undefined;

const wrap = (data: unknown) => Response.json({ success: true, data: { success: true, data } });
const failure = (status: number, message: string) =>
  Response.json({ success: false, error: { message } }, { status });

beforeEach(() => {
  roles = [
    { id: 'r-used', name: 'Audit Investigator', description: 'For audit', permissions: [READ] },
    { id: 'r-free', name: 'Collections', description: 'Collects', permissions: [READ, HOLD] },
  ];
  calls = [];
  override = () => undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const path = url.replace('/api/authenticated/api/user/admin', '');
      calls.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });
      const custom = await override(method, path);
      if (custom) return custom;
      const role = roles.find((item) => path === `/role/${item.id}`);
      if (method === 'DELETE') roles = roles.filter((item) => item !== role);
      if (path === '/role/all') return wrap(roles);
      if (path === '/permission') return wrap([HOLD, READ]);
      if (path === `/permission/${READ.id}`) return wrap(READ);
      if (path === '') {
        return wrap([
          { staffId: 'boss', staffFirstName: 'Tolu', user_type: 'SUPER_ADMIN' },
          { staffId: 'ada', staffFirstName: 'Ada', user_type: 'STAFF', roles: { id: 'r-used' } },
        ]);
      }
      return wrap(role ?? {});
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sent = (method: string) => calls.filter((call) => call.method === method);
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

async function openRole(name: string) {
  render(<RolesView canManageRoles />);
  fireEvent.click(await screen.findByRole('button', { name }));
  await screen.findByRole('dialog', { name });
}

describe('RolesView', () => {
  it('creates a role with the chosen permission IDs and leaves out an empty description', async () => {
    render(<RolesView canManageRoles />);
    await screen.findByRole('button', { name: 'Collections' });
    fireEvent.click(button('Create role'));
    const dialog = await screen.findByRole('dialog', { name: 'Create role' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));
    expect(await within(dialog).findByText('Role name is required')).toBeTruthy();
    expect(within(dialog).getByText('Choose at least one permission')).toBeTruthy();
    expect(sent('POST')).toHaveLength(0);

    fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: ' Legal ' } });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'View the audit trail' }));
    // A permission without a description shows its code.
    fireEvent.click(within(dialog).getByRole('checkbox', { name: HOLD.name }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent('POST')).toEqual([
      { method: 'POST', path: '/role', body: { name: 'Legal', permissions: ['p-read', 'p-hold'] } },
    ]);
    await waitFor(() => expect(calls.filter((c) => c.path === '/role/all')).toHaveLength(2));
  });

  it('shows a taken name on the name field and keeps what was typed', async () => {
    override = (method) =>
      method === 'POST' ? failure(409, 'A role with this name already exists') : undefined;
    render(<RolesView canManageRoles />);
    await screen.findByRole('button', { name: 'Collections' });
    fireEvent.click(button('Create role'));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText<HTMLInputElement>('Role name');
    fireEvent.change(name, { target: { value: 'Collections' } });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'View the audit trail' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));

    await within(dialog).findByText('A role with this name already exists');
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(name.value).toBe('Collections');
    await waitFor(() => expect(document.activeElement).toBe(name));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('edits only what changed', async () => {
    await openRole('Collections');
    await waitFor(() => expect(button('Edit role').disabled).toBe(false));
    fireEvent.click(button('Edit role'));
    const dialog = await screen.findByRole('dialog', { name: 'Edit role' });
    const save = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Save changes' });
    expect(save.disabled).toBe(true);

    fireEvent.click(within(dialog).getByRole('checkbox', { name: HOLD.name }));
    fireEvent.click(save);
    await waitFor(() => expect(sent('PATCH')).toHaveLength(1));
    expect(sent('PATCH')[0]).toMatchObject({
      path: '/role/r-free',
      body: { permissions: ['p-read'] },
    });
  });

  async function openEdit() {
    await openRole('Collections');
    await waitFor(() => expect(button('Edit role').disabled).toBe(false));
    fireEvent.click(button('Edit role'));
    return screen.findByRole('dialog', { name: 'Edit role' });
  }

  it('does not reopen the form on the old permissions while the saved role reloads', async () => {
    const dialog = await openEdit();
    let release: (response: Response) => void = () => {};
    override = (method, path) =>
      method === 'GET' && path === '/role/r-free'
        ? new Promise<Response>((resolve) => {
            release = resolve;
          })
        : undefined;
    fireEvent.click(within(dialog).getByRole('checkbox', { name: HOLD.name }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit role' })).toBeNull());
    expect(button('Edit role').disabled).toBe(true);

    release(wrap({ ...roles[1], permissions: [READ] }));
    await waitFor(() => expect(button('Edit role').disabled).toBe(false));
  });

  it('resends every field after a save whose result is unknown', async () => {
    const dialog = await openEdit();
    override = (method) => (method === 'PATCH' ? failure(502, 'Bad gateway') : undefined);
    const hold = within(dialog).getByRole('checkbox', { name: HOLD.name });
    fireEvent.click(hold);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await within(dialog).findByRole('alert');

    override = () => undefined;
    fireEvent.click(hold);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(sent('PATCH')).toHaveLength(2));
    expect(sent('PATCH')[1].body).toEqual({
      name: 'Collections',
      description: 'Collects',
      permissions: ['p-read', 'p-hold'],
    });
  });

  it('never sends an empty edit when the only added permission no longer exists', async () => {
    const extra = { id: 'p-gone', name: 'role:create', description: 'Create roles' };
    let removed = false;
    override = (method, path) => {
      if (path === '/permission') return wrap(removed ? [HOLD, READ] : [extra, HOLD, READ]);
      if (method !== 'PATCH') return undefined;
      removed = true;
      return failure(404, 'Permission Not Found: p-gone');
    };
    const dialog = await openEdit();
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: 'Create roles' }));
    const save = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Save changes' });
    fireEvent.click(save);
    expect(await within(dialog).findByText(/no longer exist/)).toBeTruthy();
    await waitFor(() => expect(save.disabled).toBe(true));
    expect(sent('PATCH')).toHaveLength(1);
  });

  it('closes the panel when the role was already deleted', async () => {
    await openRole('Collections');
    await waitFor(() => expect(button('Delete role').disabled).toBe(false));
    roles = roles.filter((item) => item.id !== 'r-free');
    override = (method) => (method === 'DELETE' ? failure(404, 'Role Not Found') : undefined);
    fireEvent.click(button('Delete role'));
    const dialog = await screen.findByRole('dialog', { name: 'Delete role?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Collections' })).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('moves focus to search after a delete, even while the old row is still listed', async () => {
    await openRole('Collections');
    await waitFor(() => expect(button('Delete role').disabled).toBe(false));
    fireEvent.click(button('Delete role'));
    const dialog = await screen.findByRole('dialog', { name: 'Delete role?' });
    override = (method, path) =>
      method === 'GET' && path === '/role/all' ? new Promise<Response>(() => {}) : undefined;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(button('Collections')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')));
  });

  it('blocks deleting a role someone holds, and the Super Admin row', async () => {
    await openRole('Audit Investigator');
    await waitFor(() => expect(button('Edit role').disabled).toBe(false));
    expect(button('Delete role').disabled).toBe(true);
    cleanup();

    await openRole('Super Admin');
    expect(button('Edit role').disabled).toBe(true);
    expect(button('Delete role').disabled).toBe(true);
    expect(calls.some((call) => call.path === '/role/super-admin')).toBe(false);
  });

  it('deletes only after confirmation, and shows why the API refused', async () => {
    const reason = 'This role is assigned to 3 admin(s). Move them to another role first.';
    let refuse = true;
    override = (method) => (method === 'DELETE' && refuse ? failure(409, reason) : undefined);
    await openRole('Collections');
    fireEvent.click(button('Delete role'));
    const dialog = await screen.findByRole('dialog', { name: 'Delete role?' });
    expect(sent('DELETE')).toHaveLength(0);
    expect(document.activeElement?.textContent).toBe('Cancel');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }));
    expect(await within(dialog).findByText(reason)).toBeTruthy();

    refuse = false;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Collections' })).toBeNull());
    expect(sent('DELETE').map((call) => call.path)).toEqual(['/role/r-free', '/role/r-free']);
  });

  it('hides every management action from other admins', async () => {
    render(<RolesView canManageRoles={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Collections' }));
    await screen.findByRole('dialog');
    for (const name of ['Create role', 'Edit role', 'Delete role']) {
      expect(screen.queryByRole('button', { name, hidden: true })).toBeNull();
    }
  });

  it('keeps roles usable when permissions and admins fail to load', async () => {
    override = (_method, path) =>
      path === '/permission' || path === '' ? failure(404, 'Not Found') : undefined;
    render(<RolesView canManageRoles />);
    await screen.findByRole('button', { name: 'Collections' });
    // No error text: the cards that could not load show 0.
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Across 0 areas')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Permissions/ }));
    expect(await screen.findByText('Could not load permissions')).toBeTruthy();
  });

  it('returns focus to the button that opened a dialog', async () => {
    await openRole('Collections');
    await waitFor(() => expect(button('Edit role').disabled).toBe(false));
    for (const name of ['Edit role', 'Delete role']) {
      button(name).focus();
      fireEvent.click(button(name));
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(document.activeElement?.textContent).toBe(name));
    }
  });

  it('keeps the typed form, and offers a reload behind it, when the connection drops while saving', async () => {
    render(<RolesView canManageRoles />);
    await screen.findByRole('button', { name: 'Collections' });
    fireEvent.click(button('Create role'));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText<HTMLInputElement>('Role name');
    fireEvent.change(name, { target: { value: 'Legal' } });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'View the audit trail' }));
    override = () => {
      throw new TypeError('Failed to fetch');
    };
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));

    expect(await within(dialog).findByText(/Unable to reach the server/)).toBeTruthy();
    expect(name.value).toBe('Legal');
    expect(await screen.findByText('Could not load roles')).toBeTruthy();
  });

  it("changes a permission's description and nothing else", async () => {
    render(<RolesView canManageRoles />);
    await screen.findByRole('button', { name: 'Collections' });
    fireEvent.click(screen.getByRole('button', { name: /^Permissions/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'View the audit trail' }));
    await waitFor(() => expect(button('Edit description').disabled).toBe(false));
    fireEvent.click(button('Edit description'));
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Search it ' } });
    fireEvent.click(button('Save changes'));
    await waitFor(() => expect(sent('PATCH')).toHaveLength(1));
    expect(sent('PATCH')[0]).toEqual({
      method: 'PATCH',
      path: '/permission/p-read',
      body: { description: 'Search it' },
    });
  });
});
