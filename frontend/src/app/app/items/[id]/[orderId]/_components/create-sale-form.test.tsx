import {
  createOrder,
  createSale,
  createVendor,
  httpError,
  mockGet,
  renderWithClient,
} from '@/test/helpers';
import { Modal } from '@heroui/react';
import { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CreateSaleForm from './create-sale-form';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/items/8/1' }));

const DETAIL = '/fetch/sales/detail/5';

function responses(extra: Record<string, unknown> = {}) {
  return {
    '/fetch/orders/8': [createOrder()],
    '/fetch/orders/detail/1': createOrder(),
    '/fetch/vendors?location_id=8': [
      createVendor(),
      createVendor({ id: 4, name: 'Gone', deleted: true, debt: 20 }),
    ],
    [DETAIL]: createSale({ debt: 200 }),
    ...extra,
  };
}

function renderForm(saleId?: string, client?: QueryClient) {
  const onClose = vi.fn();
  return {
    onClose,
    ...renderWithClient(
      <Modal isOpen onClose={onClose}>
        <CreateSaleForm
          locationId='8'
          orderId='1'
          saleId={saleId}
          onClose={onClose}
        />
      </Modal>,
      client
    ),
  };
}

function input(testId: string) {
  return screen.getByTestId(testId) as HTMLInputElement;
}

function type(testId: string, value: string) {
  fireEvent.change(input(testId), { target: { value } });
}

describe('sale form', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { id: 12 } });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens on the stored payment instead of the cached one', async () => {
    mockGet(responses());
    const client = new QueryClient();
    client.setQueryData(['sales', '1'], [createSale({ debt: 500 })]);
    const { onClose } = renderForm('5', client);
    await screen.findByTestId('sale-vendor-input');
    expect(input('sale-amount-paid-input').value).toBe('500');

    const patch = vi
      .spyOn(axios, 'patch')
      .mockResolvedValue({ data: createSale() });
    fireEvent.click(screen.getByTestId('update-button'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(DETAIL, {
      vendor: 'Ali',
      date: '2026-08-02',
      quantity: 10,
      pricePerItem: 70,
      amountPaid: 500,
      lastModified: createSale().lastModified,
    });
  });

  it('records a decimal total in full after "Set as fully paid"', async () => {
    mockGet(responses());
    const { onClose } = renderForm();
    await screen.findByTestId('sale-vendor-input');
    type('sale-vendor-input', 'Ali');
    type('sale-quantity-input', '3');
    type('sale-price-input', '33.35');
    fireEvent.click(screen.getByText('Set as fully paid'));
    expect(input('sale-amount-paid-input').value).toBe('100.05');
    expect(await screen.findByText('Amount paid')).toBeTruthy();

    fireEvent.click(screen.getByTestId('create-button'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(axios.post).toHaveBeenCalledWith(
      '/fetch/sales/1',
      expect.objectContaining({ pricePerItem: 33.35, amountPaid: 100.05 })
    );
  });

  it('refuses a fractional quantity', async () => {
    mockGet(responses());
    renderForm();
    await screen.findByTestId('sale-quantity-input');
    type('sale-quantity-input', '2.5');
    fireEvent.click(screen.getByTestId('create-button'));
    expect(
      await screen.findByText('Please enter a whole number.')
    ).toBeTruthy();
  });

  it('shows an overpayment on the Amount Paid field', async () => {
    mockGet(responses());
    vi.spyOn(axios, 'patch').mockRejectedValue(
      httpError(400, { amount_paid: ['Amount paid cannot be greater'] })
    );
    renderForm('5');
    await screen.findByTestId('sale-vendor-input');
    fireEvent.click(screen.getByTestId('update-button'));
    await screen.findByText('Amount paid cannot be greater');
    expect(input('sale-amount-paid-input').getAttribute('aria-invalid')).toBe(
      'true'
    );
    expect(input('sale-vendor-input').getAttribute('aria-invalid')).not.toBe(
      'true'
    );
    expect(screen.queryByTestId('form-error')).toBeNull();
  });

  it.each([
    [{ errors: ['This was refused'] }, 409],
    [{ order_id: ['This was refused'] }, 400],
    [{ errors: 'This was refused' }, 403],
  ])('shows %j at form level', async (body, status) => {
    const get = mockGet(responses());
    vi.spyOn(axios, 'patch').mockRejectedValue(
      httpError(status, body)
    );
    renderForm('5');
    await screen.findByTestId('sale-vendor-input');
    const orderLoads = () =>
      get.mock.calls.filter(([url]) => url === '/fetch/orders/8').length;
    const loadsBefore = orderLoads();
    fireEvent.click(screen.getByTestId('update-button'));
    expect((await screen.findByTestId('form-error')).textContent).toBe(
      'This was refused'
    );
    expect(orderLoads()).toBe(loadsBefore + (status === 409 ? 1 : 0));
  });

  it('shows an error instead of an empty form when the sale cannot be loaded', async () => {
    mockGet(responses({ [DETAIL]: httpError(500) }));
    renderForm('5');
    expect(await screen.findByText('Could not load this sale')).toBeTruthy();
    expect(screen.queryByTestId('sale-quantity-input')).toBeNull();
  });

  it('offers only vendors that are not deleted', async () => {
    vi.stubGlobal('CSS', { escape: (value: string) => value });
    mockGet(responses());
    renderForm();
    const vendor = await screen.findByTestId('sale-vendor-input');
    fireEvent.focus(vendor);
    fireEvent.keyDown(vendor, { key: 'ArrowDown' });
    expect(await screen.findByRole('option', { name: 'Ali' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Gone' })).toBeNull();
  });
});
