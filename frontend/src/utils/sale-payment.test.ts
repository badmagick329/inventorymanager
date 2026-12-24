import { describe, expect, it } from 'vitest';

import { getFullPayment, getSaleMoney, isFullyPaid } from './sale-payment';

const total = { isSalePricePerItem: false, isAmountPaidPerItem: false };
const perItem = { isSalePricePerItem: true, isAmountPaidPerItem: false };

function payInFull(
  quantity: string,
  salePrice: string,
  isSalePricePerItem: boolean,
  isAmountPaidPerItem: boolean
) {
  const sale = {
    quantity,
    salePrice,
    isSalePricePerItem,
    isAmountPaidPerItem,
  };
  const amountPaid = String(getFullPayment(sale)?.fieldValue);
  return { ...sale, amountPaid };
}

describe('sale payment', () => {
  it('fills the exact total of a decimal price', () => {
    const sale = payInFull('10', '99.5', true, false);
    expect(sale.amountPaid).toBe('995');
    expect(isFullyPaid(sale)).toBe(true);
    expect(isFullyPaid({ ...sale, amountPaid: '990' })).toBe(false);
  });

  it('rounds the total to two decimals', () => {
    expect(payInFull('3', '19.99', true, false).amountPaid).toBe('59.97');
    expect(payInFull('3', '1.005', true, false).amountPaid).toBe('3.02');
  });

  it.each([
    ['100', 100],
    ['200', 200],
    ['100.01', 100.01],
  ])(
    'leaves nothing due when 3 units for %s are paid per item',
    (salePrice, amountPaid) => {
      const sale = payInFull('3', salePrice, false, true);
      expect(isFullyPaid(sale)).toBe(true);
      expect(getSaleMoney(sale).amountPaid).toBe(amountPaid);
    }
  );

  it('sends the unrounded price when a total was entered', () => {
    expect(
      getSaleMoney({ quantity: '3', salePrice: '100', amountPaid: '100', ...total })
    ).toEqual({ pricePerItem: 100 / 3, amountPaid: 100 });
  });

  it('keeps the decimals of a partial payment', () => {
    expect(
      getSaleMoney({
        quantity: '3',
        salePrice: '45.5',
        amountPaid: '20.25',
        ...perItem,
      })
    ).toEqual({ pricePerItem: 45.5, amountPaid: 20.25 });
  });

  it('does not count an empty or zero payment as paid', () => {
    const sale = { quantity: '300', salePrice: '1', ...total };
    expect(isFullyPaid({ ...sale, amountPaid: '' })).toBe(false);
    expect(
      isFullyPaid({ ...sale, amountPaid: '0', isAmountPaidPerItem: true })
    ).toBe(false);
  });
});
