import { OrderResponse, SaleResponse, VendorResponse } from '@/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, render } from '@testing-library/react';
import axios, { AxiosError, AxiosResponse } from 'axios';
import { ReactElement, ReactNode } from 'react';
import { vi } from 'vitest';

configure({ asyncUtilTimeout: 5000 });

export function httpError(status: number, data: unknown = {}) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    undefined,
    undefined,
    undefined,
    { status, data } as AxiosResponse
  );
}

export function mockGet(responses: Record<string, unknown>) {
  return vi.spyOn(axios, 'get').mockImplementation(async (url) => {
    if (!(url in responses)) {
      throw httpError(404);
    }
    const response = responses[url];
    if (response instanceof Error) {
      throw response;
    }
    return { data: response };
  });
}

export function renderWithClient(
  ui: ReactElement,
  client = new QueryClient()
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...render(ui, { wrapper }) };
}

export function createOrder(
  overrides: Partial<OrderResponse> = {}
): OrderResponse {
  return {
    id: 1,
    name: 'Exercise book',
    date: '2026-08-01',
    location: 'FGS',
    locationId: 8,
    pricePerItem: 50,
    quantity: 100,
    soldQuantity: 0,
    currentSalePrice: 70,
    profit: 0,
    profitPerItem: 0,
    debt: 0,
    amountPaid: 0,
    potentialProfit: 0,
    vendors: [],
    created: '2026-08-01T00:00:00.123456+00:00',
    lastModifiedBy: 'admin',
    lastModified: '2026-12-23T20:30:00.123456+00:00',
    ...overrides,
  };
}

export function createSale(
  overrides: Partial<SaleResponse> = {}
): SaleResponse {
  return {
    id: 5,
    order: 'Exercise book',
    vendor: 'Ali',
    date: '2026-08-02',
    quantity: 10,
    pricePerItem: 70,
    debt: 0,
    cost: 500,
    created: '2026-08-02T00:00:00.123456+00:00',
    lastModifiedBy: 'admin',
    lastModified: '2026-12-23T20:30:00.654321+00:00',
    ...overrides,
  };
}

export function createVendor(
  overrides: Partial<VendorResponse> = {}
): VendorResponse {
  return {
    id: 3,
    name: 'Ali',
    location: 'FGS',
    debt: 0,
    deleted: false,
    ...overrides,
  };
}
