import { NEXT_SALE_DETAIL } from '@/consts/urls';
import { isSaleResponse } from '@/predicates';
import { queryKeys } from '@/consts/queryKeys';
import { SaleFormValues } from '@/types';
import { getSaleAmounts } from '@/utils';
import { getOrderByOrderId } from '@/utils/query-client-reader';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

import useOrders from './useOrders';

type useSaleFormDefaultsProps = {
  locationId: string;
  orderId: string;
  saleId?: string;
};

export type SaleFormDefaults = {
  values: SaleFormValues;
  lastModified?: string;
};

/**
 * Loads the sale form's starting values once per opening; see
 * `useOrderFormDefaults` for why the form waits for plain values.
 */
export default function useSaleFormDefaults({
  locationId,
  orderId,
  saleId,
}: useSaleFormDefaultsProps) {
  const queryClient = useQueryClient();
  useOrders(locationId);

  async function fetchDefaults(): Promise<SaleFormDefaults> {
    if (!saleId) {
      const order = getOrderByOrderId(orderId, locationId, queryClient);
      return {
        values: {
          vendor: '',
          date: '',
          quantity: '',
          salePrice: order ? order.currentSalePrice.toString() : '',
          amountPaid: '',
        },
      };
    }
    const { data } = await axios.get(`${NEXT_SALE_DETAIL}/${saleId}`);
    if (!isSaleResponse(data)) {
      throw new Error('The sale in the server response is not valid');
    }
    return {
      values: {
        vendor: data.vendor,
        date: data.date || '',
        quantity: data.quantity.toString(),
        salePrice: data.pricePerItem.toString(),
        amountPaid: getSaleAmounts(data).amountPaid.toString(),
      },
      lastModified: data.lastModified,
    };
  }

  return useQuery({
    queryKey: queryKeys.saleFormDefaults(orderId, saleId),
    queryFn: fetchDefaults,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}
