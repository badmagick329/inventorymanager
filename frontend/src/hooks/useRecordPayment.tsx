import { queryKeys } from '@/consts/queryKeys';
import { NEXT_SALE_DETAIL } from '@/consts/urls';
import { isConflictError } from '@/utils/server-errors';
import {
  QueryClient,
  QueryKey,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import axios from 'axios';

type Payment = {
  saleId: number;
  amountPaid: number;
  lastModified: string;
};

export default function useRecordPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recordPayment,
    retry: false,
    onSuccess: () => refreshAmountsDue(queryClient),
    onError: (error) => {
      if (isConflictError(error)) {
        refreshAmountsDue(queryClient);
      }
    },
  });
}

async function recordPayment({ saleId, amountPaid, lastModified }: Payment) {
  const { data } = await axios.patch(`${NEXT_SALE_DETAIL}/${saleId}`, {
    amountPaid,
    lastModified,
  });
  return data;
}

function refreshAmountsDue(queryClient: QueryClient) {
  const staleKeys: QueryKey[] = [
    queryKeys.receivablesRoot,
    queryKeys.locations,
    queryKeys.vendorsRoot,
  ];
  for (const queryKey of staleKeys) {
    queryClient.invalidateQueries({ queryKey });
  }
}
