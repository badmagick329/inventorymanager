import { queryKeys } from '@/consts/queryKeys';
import { QueryClient, QueryKey } from '@tanstack/react-query';

export function refreshSaleQueries(
  queryClient: QueryClient,
  locationId: string,
  orderId: string
) {
  const staleKeys: QueryKey[] = [
    queryKeys.locations,
    queryKeys.orders(locationId),
    queryKeys.sales(orderId),
    queryKeys.vendors(locationId),
    queryKeys.orderVendors(orderId),
  ];
  for (const queryKey of staleKeys) {
    queryClient.invalidateQueries({ queryKey });
  }
}
