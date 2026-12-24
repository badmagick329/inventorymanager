import { NEXT_SALE_DETAIL } from '@/consts/urls';
import { queryKeys } from '@/consts/queryKeys';
import { isSaleResponseArray } from '@/predicates';
import { refreshSaleQueries } from '@/utils/sale-queries';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

export default function useDeleteSale() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: deleteSale,
    retry: false,
    onSettled: () => {},
    onSuccess: (_, { saleId, locationId, orderId }) => {
      const sales = queryClient.getQueryData(queryKeys.sales(orderId));
      if (isSaleResponseArray(sales)) {
        queryClient.setQueryData(
          queryKeys.sales(orderId),
          sales.filter((sale) => sale.id !== saleId)
        );
      }
      refreshSaleQueries(queryClient, locationId, orderId);
    },
    onError: (error, { locationId, orderId }) => {
      console.error(`error during delete sale. ${error}`);
      refreshSaleQueries(queryClient, locationId, orderId);
    },
  });
  return mutation;
}

async function deleteSale({
  saleId,
  locationId,
  orderId,
}: {
  saleId: number;
  locationId: string;
  orderId: string;
}) {
  return await axios.delete(`${NEXT_SALE_DETAIL}/${saleId}`);
}
