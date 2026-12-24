import {
  createOrder,
  httpError,
  mockGet,
  renderWithClient,
} from '@/test/helpers';
import { Modal } from '@heroui/react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CreateOrderForm from './create-order-form';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/items/8' }));

const DETAIL = '/fetch/orders/detail/1';
const CONFLICT =
  'Someone else changed this record after you opened it. Close this form and open it again.';

function renderForm(orderId?: string) {
  const onClose = vi.fn();
  return {
    onClose,
    ...renderWithClient(
      <Modal isOpen onClose={onClose}>
        <CreateOrderForm locationId='8' orderId={orderId} onClose={onClose} />
      </Modal>
    ),
  };
}

function type(testId: string, value: string) {
  const input = screen.getByTestId(testId);
  fireEvent.change(input, { target: { value } });
}

describe('item form', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { id: 12 } });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads the item fresh and keeps its decimals when only the name changes', async () => {
    const stored = createOrder({
      pricePerItem: 19.99,
      currentSalePrice: 45.5,
      name: 'Pen',
    });
    mockGet({
      '/fetch/orders/8': [createOrder({ name: 'Stale name' })],
      [DETAIL]: stored,
    });
    const patch = vi.spyOn(axios, 'patch').mockResolvedValue({ data: stored });
    const { onClose } = renderForm('1');

    const name = await screen.findByTestId('items-order-name-input');
    expect((name as HTMLInputElement).value).toBe('Pen');
    type('items-order-name-input', 'Blue pen');
    fireEvent.click(screen.getByTestId('update-button'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(DETAIL, {
      name: 'Blue pen',
      date: '2026-08-01',
      quantity: 100,
      pricePerItem: 19.99,
      currentSalePrice: 45.5,
      lastModified: stored.lastModified,
    });
  });

  it('sends unrounded unit prices when totals are entered', async () => {
    mockGet({ '/fetch/orders/8': [] });
    const { onClose } = renderForm();
    await screen.findByTestId('items-order-name-input');

    type('items-order-name-input', 'Pen');
    type('items-order-quantity-input', '3');
    type('items-order-cost-input', '100.5');
    type('items-order-sale-input', '200');
    screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByTestId('create-button'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(axios.post).toHaveBeenCalledWith(
      '/fetch/orders/8',
      expect.objectContaining({
        pricePerItem: 100.5 / 3,
        currentSalePrice: 200 / 3,
      })
    );
  });

  it('refuses a fractional quantity', async () => {
    mockGet({ '/fetch/orders/8': [] });
    renderForm();
    await screen.findByTestId('items-order-name-input');
    type('items-order-quantity-input', '2.5');
    fireEvent.click(screen.getByTestId('create-button'));
    expect(
      await screen.findByText('Please enter a whole number.')
    ).toBeTruthy();
  });

  it('shows an error with a retry when the item cannot be loaded', async () => {
    const get = mockGet({ '/fetch/orders/8': [], [DETAIL]: httpError(500) });
    renderForm('1');
    expect(await screen.findByText('Could not load this item')).toBeTruthy();
    expect(screen.queryByTestId('items-order-name-input')).toBeNull();

    get.mockResolvedValue({ data: createOrder() });
    fireEvent.click(screen.getByTestId('retry-button'));
    expect(await screen.findByTestId('items-order-name-input')).toBeTruthy();
  });

  it('shows a conflict at form level, refreshes the list and reports without lastModified', async () => {
    const get = mockGet({
      '/fetch/orders/8': [createOrder()],
      [DETAIL]: createOrder(),
    });
    vi.spyOn(axios, 'patch').mockRejectedValue(
      httpError(409, { errors: [CONFLICT] })
    );
    renderForm('1');
    await screen.findByTestId('items-order-name-input');
    const listLoads = () =>
      get.mock.calls.filter(([url]) => url === '/fetch/orders/8').length;
    const loadsBefore = listLoads();
    fireEvent.click(screen.getByTestId('update-button'));

    expect((await screen.findByTestId('form-error')).textContent).toBe(
      CONFLICT
    );
    await waitFor(() => expect(listLoads()).toBe(loadsBefore + 1));

    fireEvent.click(await screen.findByTestId('report-problem-button'));
    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith('/fetch/feedback/reports', {
        friction_event_id: 12,
        submitted_data: {
          name: 'Exercise book',
          date: '2026-08-01',
          quantity: 100,
          pricePerItem: 50,
          currentSalePrice: 70,
        },
      })
    );
  });
});
