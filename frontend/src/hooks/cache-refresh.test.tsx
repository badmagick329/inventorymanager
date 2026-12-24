import { createSale } from '@/test/helpers';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import axios from 'axios';
import { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCreateSale, useDeleteSale, useLogout } from '.';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

function setup<T>(hook: () => T) {
  const client = new QueryClient();
  client.setQueryData(['locations'], [{ id: 8, name: 'FGS' }]);
  client.setQueryData(['sales', '1'], [createSale({ quantity: 4 })]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, hook: renderHook(hook, { wrapper }).result.current };
}

function locationsAreStale(client: QueryClient) {
  return client.getQueryState(['locations'])?.isInvalidated;
}

const { vendor, date, quantity, pricePerItem } = createSale();
const payload = { vendor, date, quantity, pricePerItem, amountPaid: 700 };

describe('cached data', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('refreshes locations when a sale is created', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: createSale({ id: 9 }) });
    const { client, hook } = setup(useCreateSale);
    await act(() =>
      hook.mutateAsync({ locationId: '8', orderId: '1', sale: payload })
    );
    expect(locationsAreStale(client)).toBe(true);
    expect(client.getQueryData(['sales', '1'])).toHaveLength(2);
  });

  it('refreshes locations and replaces the row when a sale is edited', async () => {
    vi.spyOn(axios, 'patch').mockResolvedValue({ data: createSale() });
    const { client, hook } = setup(useCreateSale);
    await act(() =>
      hook.mutateAsync({
        locationId: '8',
        orderId: '1',
        saleId: '5',
        sale: payload,
      })
    );
    expect(locationsAreStale(client)).toBe(true);
    expect(client.getQueryData(['sales', '1'])).toEqual([createSale()]);
  });

  it('refreshes locations when a sale is deleted', async () => {
    vi.spyOn(axios, 'delete').mockResolvedValue({ status: 204 });
    const { client, hook } = setup(useDeleteSale);
    await act(() =>
      hook.mutateAsync({ saleId: 5, locationId: '8', orderId: '1' })
    );
    expect(locationsAreStale(client)).toBe(true);
    expect(client.getQueryData(['sales', '1'])).toEqual([]);
  });

  it('is cleared on sign-out', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
    const { client, hook } = setup(useLogout);
    await act(() => hook.mutateAsync());
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(router.push).toHaveBeenCalledWith('/');
  });
});
