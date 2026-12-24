import { NEXT_ORDERS, NEXT_ORDER_DETAIL } from '@/consts/urls';
import { queryKeys } from '@/consts/queryKeys';
import { isOrderResponse } from '@/predicates';
import { OrderPost } from '@/types';
import { upsertById } from '@/utils';
import { isConflictError } from '@/utils/server-errors';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

export default function useCreateOrder() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createOrder,
    retry: false,
    onSettled: () => {},
    onSuccess: (data, mutationVars) => {
      const { locationId } = mutationVars;
      queryClient.invalidateQueries({ queryKey: queryKeys.locations });
      if (!isOrderResponse(data)) {
        queryClient.invalidateQueries({ queryKey: queryKeys.ordersRoot });
        return;
      }
      queryClient.setQueryData(queryKeys.orders(locationId), (current: unknown) => {
        if (!Array.isArray(current)) {
          return current;
        }
        return upsertById(current, data);
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.orders(locationId),
        exact: true,
      });
    },
    onError: (error, { locationId }) => {
      console.error(`error during update/create order. ${error}`);
      if (isConflictError(error)) {
        queryClient.invalidateQueries({ queryKey: queryKeys.locations });
        queryClient.invalidateQueries({
          queryKey: queryKeys.orders(locationId),
        });
      }
    },
  });
  return mutation;
}

async function createOrder({
  locationId,
  orderId,
  order,
  lastModified,
}: {
  locationId: string;
  orderId?: string;
  order: OrderPost;
  lastModified?: string;
}) {
  if (orderId) {
    const { data } = await axios.patch(`${NEXT_ORDER_DETAIL}/${orderId}`, {
      ...order,
      lastModified,
    });
    return data;
  }
  const { data } = await axios.post(`${NEXT_ORDERS}/${locationId}`, {
    ...order,
  });
  return data;
}
