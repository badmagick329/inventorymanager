import { createOrder, httpError, renderWithClient } from '@/test/helpers';
import { OrderResponse } from '@/types';
import {
  cleanup,
  fireEvent,
  screen,
  within,
} from '@testing-library/react';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OrdersTanStackTable } from './OrdersTanStackTable';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/items/8' }));

function cell(name: string, column: string) {
  const headers = screen
    .getAllByRole('columnheader')
    .map((header) => header.textContent);
  const row = screen.getByText(name).closest('tr') as HTMLElement;
  return within(row).getAllByRole('cell')[headers.indexOf(column)];
}

function renderTable(orders: OrderResponse[]) {
  return renderWithClient(
    <OrdersTanStackTable locationId='8' orders={orders} />
  );
}

const unsold = createOrder({ id: 1, name: 'Unsold' });
const partPaid = createOrder({
  id: 2,
  name: 'Part paid',
  soldQuantity: 4,
  amountPaid: 300,
  debt: 1500,
  profit: 100,
  currentSalePrice: 999,
});
const paid = createOrder({
  id: 3,
  name: 'Paid',
  soldQuantity: 10,
  amountPaid: 700,
  profit: 200,
});
const unpaid = createOrder({
  id: 4,
  name: 'Unpaid',
  soldQuantity: 10,
  debt: 700,
  profit: -500,
});

describe('items table', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows what vendors owe as the amount due', () => {
    renderTable([unsold, partPaid]);
    expect(cell('Unsold', 'Amount Due').textContent).toBe('0');
    expect(cell('Unsold', 'Amount Due').innerHTML).toContain(
      'text-muted-foreground'
    );
    expect(cell('Part paid', 'Amount Due').textContent).toBe('1,500');
    expect(cell('Part paid', 'Amount Due').innerHTML).toContain('text-warning');
  });

  it('sorts the amount due by what vendors owe', () => {
    localStorage.setItem(
      'items/8/tableState',
      JSON.stringify({
        sorting: [{ id: 'amount due', desc: true }],
        columnVisibility: {},
        pageSize: 10,
        pageIndex: 0,
        hideFullyPaid: false,
      })
    );
    renderTable([unsold, unpaid, partPaid]);
    expect(
      screen.getAllByTestId('items-order-link').map((link) => link.textContent)
    ).toEqual(['Part paid', 'Unpaid', 'Unsold']);
  });

  it.each([
    ['Unsold', 'text-muted-foreground'],
    ['Unpaid', 'text-destructive'],
    ['Part paid', 'text-warning'],
    ['Paid', 'text-success'],
  ])('colours the amount paid of %s with %s', (name, color) => {
    renderTable([unsold, unpaid, partPaid, paid]);
    expect(cell(name, 'Amount Paid').innerHTML).toContain(color);
  });

  it('shows actual sales value and profit per unit sold', () => {
    renderTable([unsold, partPaid]);
    expect(cell('Part paid', 'Sales Value').textContent).toBe('1,800450ea.');
    expect(cell('Part paid', 'Profit').textContent).toBe('10025ea.');
    expect(cell('Unsold', 'Sales Value').textContent).toBe('0');
    expect(cell('Unsold', 'Profit').textContent).toBe('0');
  });

  it('shows the last modification in Pakistan time', () => {
    renderTable([unsold]);
    expect(cell('Unsold', 'Last Modified').textContent).toBe(
      '24 Dec 2026, 01:30'
    );
  });

  it('shows why a delete was refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(axios, 'delete').mockRejectedValue(
      httpError(400, { errors: ['Vendors still owe Rs 1,500'] })
    );
    const view = renderTable([partPaid]);
    fireEvent.keyDown(screen.getByTestId('items-actions-button'), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByTestId('items-delete-button'));
    fireEvent.click(await screen.findByTestId('delete-confirm-button'));
    expect(await screen.findByText('Vendors still owe Rs 1,500')).toBeTruthy();

    view.rerender(
      <OrdersTanStackTable locationId='8' orders={[{ ...partPaid }]} />
    );
    expect(screen.getByText('Vendors still owe Rs 1,500')).toBeTruthy();
  });
});
