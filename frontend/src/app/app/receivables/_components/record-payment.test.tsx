import { httpError, mockGet, renderWithClient } from '@/test/helpers';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ReceivablesPage from '../page';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));

const LAST_MODIFIED = '2026-12-01T10:00:00.123456+00:00';
const sale = {
  saleId: 5,
  orderId: 1,
  orderName: 'Pen',
  locationId: 8,
  locationName: 'FGS',
  saleDate: '2026-12-01',
  ageDays: 23,
  ageBucket: '0_30',
  quantity: 3,
  totalSaleValue: 100.5,
  amountPaid: 40.25,
  outstandingAmount: 60.25,
  isOrderArchived: true,
  lastModified: LAST_MODIFIED,
};
const activeSale = {
  ...sale,
  saleId: 6,
  orderName: 'Ink',
  isOrderArchived: false,
};
const overview = {
  asOfDate: '2026-12-24',
  summary: {
    totalOutstanding: 60.25,
    openSaleCount: 1,
    vendorCount: 1,
    oldestAgeDays: 23,
    unknownDateCount: 0,
  },
  buckets: [],
  vendors: [
    {
      vendorId: 3,
      name: 'Ali',
      locationId: 8,
      locationName: 'FGS',
      isArchived: false,
      totalOutstanding: 60.25,
      openSaleCount: 1,
      oldestAgeDays: 23,
      unknownDateCount: 0,
      buckets: [],
    },
  ],
};
const OVERVIEW = '/fetch/receivables?ordering=outstanding_desc';
const VENDOR = '/fetch/receivables/vendors/3?';

function amountInput() {
  return screen.getByTestId('record-payment-input') as HTMLInputElement;
}

async function openPayment() {
  const get = mockGet({
    '/fetch/locations': [{ id: 8, name: 'FGS' }],
    [OVERVIEW]: overview,
    [VENDOR]: { results: [sale, activeSale] },
  });
  renderWithClient(<ReceivablesPage />);
  fireEvent.click(await screen.findByText('View sales'));
  const buttons = await screen.findAllByTestId('record-payment-button');
  expect(buttons).toHaveLength(1);
  fireEvent.click(buttons[0]);
  await screen.findByTestId('record-payment-input');
  return (url: string) => get.mock.calls.filter(([u]) => u === url).length;
}

describe('recording a payment on a deleted item', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('prefills the amount paid, fills the full amount and refreshes', async () => {
    const patch = vi.spyOn(axios, 'patch').mockResolvedValue({ data: {} });
    const loads = await openPayment();
    expect(amountInput().value).toBe('40.25');
    const before = [OVERVIEW, VENDOR, '/fetch/locations'].map(loads);

    fireEvent.click(screen.getByTestId('record-payment-full-button'));
    expect(amountInput().value).toBe('100.5');
    fireEvent.click(screen.getByTestId('record-payment-submit'));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/fetch/sales/detail/5', {
        amountPaid: 100.5,
        lastModified: LAST_MODIFIED,
      })
    );
    await waitFor(() =>
      expect([OVERVIEW, VENDOR, '/fetch/locations'].map(loads)).toEqual(
        before.map((count) => count + 1)
      )
    );
  });

  it('refuses more than the sale total before saving', async () => {
    const patch = vi.spyOn(axios, 'patch');
    await openPayment();
    fireEvent.change(amountInput(), { target: { value: '100.51' } });
    fireEvent.click(screen.getByTestId('record-payment-submit'));
    expect(
      await screen.findByText('This cannot be more than Rs 100.5.')
    ).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });

  it('keeps the form open with the reason when the save is refused', async () => {
    vi.spyOn(axios, 'patch').mockRejectedValue(
      httpError(409, { errors: ['Someone else changed this record'] })
    );
    await openPayment();
    fireEvent.click(screen.getByTestId('record-payment-submit'));
    expect((await screen.findByTestId('form-error')).textContent).toBe(
      'Someone else changed this record'
    );
  });
});
