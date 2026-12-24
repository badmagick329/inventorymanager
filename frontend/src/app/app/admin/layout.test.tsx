import { GlobalContextProvider } from '@/app/context/global-context-provider';
import { Navbar } from '@/components';
import { NO_TOKEN_MESSAGE } from '@/consts';
import { httpError, mockGet, renderWithClient } from '@/test/helpers';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AdminLayout from './layout';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const ADMIN = '/fetch/admin';
const ME = '/fetch/users/me';

function renderAdmin() {
  return renderWithClient(
    <GlobalContextProvider>
      <Navbar />
      <AdminLayout>
        <p>Admin content</p>
      </AdminLayout>
    </GlobalContextProvider>
  );
}

describe('admin access', () => {
  beforeEach(() => {
    router.push.mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers a retry and keeps the session when the check fails', async () => {
    const get = mockGet({ [ADMIN]: httpError(500), [ME]: httpError(502) });
    renderAdmin();
    expect(
      await screen.findByText('Could not check your admin access')
    ).toBeTruthy();
    expect(screen.getByTestId('navbar-session-retry')).toBeTruthy();
    expect(axios.post).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();

    get.mockResolvedValue({ data: { username: 'sara' } });
    fireEvent.click(screen.getByTestId('retry-button'));
    expect(await screen.findByText('Admin content')).toBeTruthy();
    expect(screen.getByText('Logged in as sara')).toBeTruthy();
  });

  it.each([
    ['the user is not an admin', httpError(403), { username: 'sara' }],
    ['the token expired', httpError(401), httpError(401)],
    [
      'the token is missing',
      httpError(400, { message: NO_TOKEN_MESSAGE }),
      httpError(400, { message: NO_TOKEN_MESSAGE }),
    ],
  ])('signs out when %s', async (_, admin, me) => {
    mockGet({ [ADMIN]: admin, [ME]: me });
    renderAdmin();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/'));
    expect(axios.post).toHaveBeenCalledWith('/fetch/auth/logout');
    expect(screen.queryByText('Admin content')).toBeNull();
  });
});
