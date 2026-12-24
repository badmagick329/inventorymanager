import { createOrder } from '@/test/helpers';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import OrderHistoryAccordian from './order-history-accordian';
import OrderHistoryCard from './order-history-card';

const historicalOrder = { ...createOrder({ quantity: 10 }), deleted: false };

describe('item history', () => {
  afterEach(cleanup);

  it('shows the sale price per unit beside the sale price', () => {
    render(<OrderHistoryCard order={historicalOrder} />);
    expect(screen.getByText('Sale Price').parentElement?.textContent).toBe(
      'Sale Price70070ea.'
    );
  });

  it('shows created and modified times in Pakistan time', () => {
    render(
      <OrderHistoryAccordian
        orderHistory={{
          first: historicalOrder,
          last: null,
          deltas: [],
          sales: [],
        }}
        searchValue=''
      />
    );
    expect(screen.getByText('1 Aug 2026, 05:00')).toBeTruthy();
    expect(screen.getByText('24 Dec 2026, 01:30')).toBeTruthy();
  });
});
