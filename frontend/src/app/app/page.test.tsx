import { NO_TOKEN_MESSAGE } from '@/consts';
import {
  createOrder,
  createVendor,
  httpError,
  mockGet,
  renderWithClient,
} from '@/test/helpers';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Sales from './items/[id]/[orderId]/page';
import Orders from './items/[id]/page';
import Locations from './page';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/items/8/1',
  useRouter: () => router,
}));

const healthy = {
  '/fetch/locations': [{ id: 8, name: 'FGS' }],
  '/fetch/orders/8': [createOrder()],
  '/fetch/orders/detail/1': createOrder(),
  '/fetch/vendors?location_id=8': [createVendor()],
  '/fetch/vendors?order_id=1': [],
  '/fetch/sales/1': [],
};

const pages: [string, ComponentType, string, string][] = [
  ['locations', Locations, '/fetch/locations', 'home-locations-title'],
  ['items', Orders, '/fetch/orders/8', 'items-table'],
  ['sales', Sales, '/fetch/sales/1', 'sales-order-summary'],
];

describe.each(pages)('%s page', (_, Page, url, contentTestId) => {
  beforeEach(() => {
    router.push.mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers a retry when the backend fails', async () => {
    mockGet({ ...healthy, [url]: httpError(502) });
    renderWithClient(<Page />);
    const retry = await screen.findByTestId('retry-button');
    expect(router.push).not.toHaveBeenCalled();

    mockGet(healthy);
    fireEvent.click(retry);
    expect(await screen.findByTestId(contentTestId)).toBeTruthy();
  });

  it.each([
    httpError(401),
    httpError(403),
    httpError(400, { message: NO_TOKEN_MESSAGE }),
  ])('returns to login when signed out: $response.status', async (error) => {
    mockGet({ ...healthy, [url]: error });
    renderWithClient(<Page />);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/'));
  });
});
