import { NEXT_SALES, NEXT_SALE_DETAIL } from '@/consts/urls';
import { queryKeys } from '@/consts/queryKeys';
import { isSaleResponse } from '@/predicates';
import { SalePost } from '@/types';
import { upsertById } from '@/utils';
import { refreshSaleQueries } from '@/utils/sale-queries';
import { isConflictError } from '@/utils/server-errors';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

export default function useCreateSale() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createSale,
    retry: false,
    onSettled: () => {},
    onSuccess: (data, { locationId, orderId }) => {
      if (isSaleResponse(data)) {
        queryClient.setQueryData(
          queryKeys.sales(orderId),
          (current: unknown) =>
            Array.isArray(current) ? upsertById(current, data) : current
        );
      }
      refreshSaleQueries(queryClient, locationId, orderId);
    },
    onError: (error, { locationId, orderId }) => {
      console.error(`error during update/create sale. ${error}`);
      if (isConflictError(error)) {
        refreshSaleQueries(queryClient, locationId, orderId);
      }
    },
  });
  return mutation;
}

async function createSale({
  locationId,
  orderId,
  saleId,
  sale,
  lastModified,
}: {
  locationId: string;
  orderId: string;
  saleId?: string;
  sale: SalePost;
  lastModified?: string;
}) {
  if (saleId) {
    const { data } = await axios.patch(`${NEXT_SALE_DETAIL}/${saleId}`, {
      ...sale,
      lastModified,
    });
    return data;
  }
  const { data } = await axios.post(`${NEXT_SALES}/${orderId}`, {
    ...sale,
  });
  return data;
}
