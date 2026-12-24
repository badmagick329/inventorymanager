import { queryKeys } from '@/consts/queryKeys';
import { isOrderResponseArray } from '@/predicates';
import { QueryClient } from '@tanstack/react-query';

export function getOrderByOrderId(
  orderId: string,
  locationId: string,
  queryClient: QueryClient
) {
  const orders = queryClient.getQueryData(queryKeys.orders(locationId));
  const orderIdNumber = Number(orderId);
  if (!isOrderResponseArray(orders)) {
    return null;
  }
  for (const order of orders) {
    if (order.id === orderIdNumber) {
      return order;
    }
  }
}
