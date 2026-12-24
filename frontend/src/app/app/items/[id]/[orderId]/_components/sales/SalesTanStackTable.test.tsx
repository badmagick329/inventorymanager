import { createSale, renderWithClient } from '@/test/helpers';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SalesTanStackTable } from './SalesTanStackTable';

describe('sales table', () => {
  afterEach(cleanup);

  it('shows profit as amount paid minus cost of goods', () => {
    renderWithClient(
      <SalesTanStackTable
        locationId='8'
        orderId='1'
        sales={[createSale({ debt: 400 })]}
      />
    );
    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    const cells = within(screen.getByTestId('sales-table-row')).getAllByRole(
      'cell'
    );
    expect(cells[headers.indexOf('Profit')].textContent).toBe('-200-20ea.');
    expect(cells[headers.indexOf('Last Modified')].textContent).toBe(
      '24 Dec 2026, 01:30'
    );
  });
});
