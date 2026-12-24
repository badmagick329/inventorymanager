import { SaleFormValues } from '@/types';

import { roundMoney } from '.';

type SalePaymentInput = Pick<
  SaleFormValues,
  'quantity' | 'salePrice' | 'amountPaid'
> & {
  isSalePricePerItem: boolean;
  isAmountPaidPerItem: boolean;
};

export function getFullPayment({
  quantity,
  salePrice,
  isSalePricePerItem,
  isAmountPaidPerItem,
}: Omit<SalePaymentInput, 'amountPaid'>) {
  const units = parseField(quantity);
  const price = parseField(salePrice);
  if (!(units > 0) || !Number.isFinite(price)) {
    return null;
  }
  const total = roundMoney(isSalePricePerItem ? price * units : price);
  return {
    total,
    fieldValue: isAmountPaidPerItem ? roundMoney(total / units) : total,
  };
}

export function isFullyPaid(input: SalePaymentInput) {
  const fullPayment = getFullPayment(input);
  return (
    fullPayment !== null &&
    fullPayment.fieldValue > 0 &&
    roundMoney(parseField(input.amountPaid)) === fullPayment.fieldValue
  );
}

export function getSaleMoney(input: SalePaymentInput) {
  const quantity = Number(input.quantity);
  const salePrice = Number(input.salePrice);
  const amountPaid = Number(input.amountPaid);
  const fullPayment = getFullPayment(input);
  return {
    pricePerItem: input.isSalePricePerItem ? salePrice : salePrice / quantity,
    amountPaid:
      fullPayment && isFullyPaid(input)
        ? fullPayment.total
        : roundMoney(
            input.isAmountPaidPerItem ? amountPaid * quantity : amountPaid
          ),
  };
}

function parseField(value: string) {
  return value.trim() === '' ? NaN : Number(value);
}
