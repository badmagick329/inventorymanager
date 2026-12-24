import { NEXT_ORDER_DETAIL } from '@/consts/urls';
import { isOrderResponse } from '@/predicates';
import { queryKeys } from '@/consts/queryKeys';
import { OrderFormValues } from '@/types';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

import useOrders from './useOrders';

type useOrderFormDefaultsProps = {
  locationId: string;
  orderId?: string;
};

export type OrderFormDefaults = {
  values: OrderFormValues;
  lastModified?: string;
};

/**
 * Loads the item form's starting values once per opening. The form mounts
 * only after this resolves and receives plain `defaultValues`: handing
 * react-hook-form an async loader lets Strict Mode's second mount reset the
 * fields after the user has started typing. `gcTime: 0` drops the entry when
 * the form closes, so the next opening reads the current item.
 */
export default function useOrderFormDefaults({
  locationId,
  orderId,
}: useOrderFormDefaultsProps) {
  useOrders(locationId);

  async function fetchDefaults(): Promise<OrderFormDefaults> {
    if (!orderId) {
      return {
        values: { name: '', date: '', quantity: '', cost: '', salePrice: '' },
      };
    }
    const { data } = await axios.get(`${NEXT_ORDER_DETAIL}/${orderId}`);
    if (!isOrderResponse(data)) {
      throw new Error('The item in the server response is not valid');
    }
    return {
      values: {
        name: data.name,
        date: data.date || '',
        quantity: data.quantity.toString(),
        cost: data.pricePerItem.toString(),
        salePrice: data.currentSalePrice.toString(),
      },
      lastModified: data.lastModified,
    };
  }

  return useQuery({
    queryKey: queryKeys.orderFormDefaults(locationId, orderId),
    queryFn: fetchDefaults,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}
