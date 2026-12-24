import { SaleFormValues } from '@/types';
import { getFullPayment, isFullyPaid } from '@/utils/sale-payment';
import { UseFormSetValue, UseFormWatch } from 'react-hook-form';

type SaleAmountPaidProps = {
  setValue: UseFormSetValue<SaleFormValues>;
  watch: UseFormWatch<SaleFormValues>;
  isAmountPaidPerItem: boolean;
  isSalePricePerItem: boolean;
};

export default function useSaleAmountPaidInput({
  setValue,
  watch,
  isAmountPaidPerItem,
  isSalePricePerItem,
}: SaleAmountPaidProps) {
  const [quantity, salePrice, amountPaid] = watch([
    'quantity',
    'salePrice',
    'amountPaid',
  ]);
  const isPaid = isFullyPaid({
    quantity,
    salePrice,
    amountPaid,
    isSalePricePerItem,
    isAmountPaidPerItem,
  });
  const fullAmount =
    getFullPayment({
      quantity,
      salePrice,
      isSalePricePerItem,
      isAmountPaidPerItem,
    })?.fieldValue ?? null;

  return {
    buttonText: isPaid ? 'Amount paid' : 'Set as fully paid',
    buttonDisabled: isPaid || fullAmount === null,
    buttonColor: isPaid ? ('success' as const) : ('default' as const),
    fullAmount,
    fullAmountCallback: () => {
      if (fullAmount !== null) {
        setValue('amountPaid', fullAmount.toString(), { shouldValidate: true });
      }
    },
  };
}
