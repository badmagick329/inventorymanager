import {
  BlockImplicitSubmit,
  CancelButton,
  CreateButton,
  FormError,
  FormLoadError,
  FormLoading,
  ReportProblem,
  UpdateButton,
} from '@/components';
import ItemFormHeader from '@/components/item-form-header';
import {
  useCreateOrder,
  useFailureReporting,
  useLocalStorage,
  useOrderFormDefaults,
  useOrders,
} from '@/hooks';
import { OrderFormDefaults } from '@/hooks/useOrderFormDefaults';
import { OrderFormValues } from '@/types';
import { showServerError } from '@/utils/server-errors';
import { Checkbox, ModalContent, ModalFooter } from '@heroui/react';
import { useState } from 'react';
import { UseFormSetError, useForm } from 'react-hook-form';

import {
  OrderCostInput,
  OrderDateInput,
  OrderNameInput,
  OrderQuantityInput,
  OrderSalePriceInput,
} from '.';

type CreateOrderMutation = ReturnType<typeof useCreateOrder>['mutateAsync'];

const FIELD_BY_ERROR_KEY = {
  name: 'name',
  date: 'date',
  quantity: 'quantity',
  price_per_item: 'cost',
  current_sale_price: 'salePrice',
} as const;

type CreateOrderFormProps = {
  locationId: string;
  orderId?: string;
  onClose: () => void;
};

export default function CreateOrderForm(props: CreateOrderFormProps) {
  const {
    data: defaults,
    isError,
    refetch,
  } = useOrderFormDefaults({
    locationId: props.locationId,
    orderId: props.orderId,
  });

  if (isError) {
    return (
      <FormLoadError
        message='Could not load this item'
        onRetry={refetch}
        onClose={props.onClose}
      />
    );
  }
  if (!defaults) {
    return <FormLoading onCancel={props.orderId ? props.onClose : undefined} />;
  }
  return <OrderForm {...props} defaults={defaults} />;
}

function OrderForm({
  locationId,
  orderId,
  onClose,
  defaults,
}: CreateOrderFormProps & { defaults: OrderFormDefaults }) {
  const [isCostPerItem, setIsCostPerItem] = useState(true);
  const [isSalePricePerItem, setIsSalePricePerItem] = useState(true);
  const [value, updateValue] = useLocalStorage('showHelp', true);

  const {
    handleSubmit,
    formState,
    control,
    setValue,
    getValues,
    setError,
  } = useForm<OrderFormValues>({
    defaultValues: defaults.values,
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });
  // Same query `useOrderFormDefaults` already started, so the name history
  // reads the cached location orders rather than making another request.
  const { data: orders } = useOrders(locationId);
  const createOrder = useCreateOrder();
  const { failure, recordFailure } = useFailureReporting({
    action: orderId ? 'order_update' : 'order_create',
    locationId,
    orderId,
  });

  return (
    <>
      <form
        className='flex flex-col gap-4 p-4'
        onSubmit={handleSubmit((data, e) => {
          e?.preventDefault();
          return submitForm(
            data,
            isCostPerItem,
            isSalePricePerItem,
            locationId,
            createOrder.mutateAsync,
            onClose,
            setError,
            recordFailure,
            orderId,
            defaults.lastModified
          );
        })}
      >
        <BlockImplicitSubmit />
        <ModalContent>
          {(onClose) => (
            <div className='flex flex-col gap-4 px-4'>
              <ItemFormHeader
                value={value}
                updateValue={() => updateValue(!value)}
                title={orderId ? 'Edit Item' : 'Add Item'}
              />
              {failure && (
                <ReportProblem
                  frictionEventId={failure.frictionEventId}
                  submittedData={failure.submittedData}
                />
              )}
              <OrderNameInput
                control={control}
                formState={formState}
                orders={orders}
                excludedOrderId={orderId}
              />
              <OrderDateInput
                control={control}
                formState={formState}
                setValue={setValue}
                getValues={getValues}
                showHelpText={value}
              />
              <OrderQuantityInput
                control={control}
                formState={formState}
              />
              <div className='flex flex-col gap-2'>
                <OrderCostInput
                  control={control}
                  formState={formState}
                  isPerItem={isCostPerItem}
                />
                <Checkbox
                  defaultSelected={isCostPerItem}
                  checked={isCostPerItem}
                  onChange={() => setIsCostPerItem(!isCostPerItem)}
                >
                  per item
                </Checkbox>
              </div>
              <div className='flex flex-col gap-2'>
                <OrderSalePriceInput
                  control={control}
                  formState={formState}
                  showHelpText={value}
                />
                <Checkbox
                  defaultSelected={isSalePricePerItem}
                  checked={isSalePricePerItem}
                  onChange={() => setIsSalePricePerItem(!isSalePricePerItem)}
                >
                  per item
                </Checkbox>
              </div>
              <FormError message={formState.errors.root?.message} />
              <ModalFooter>
                <CancelButton onCancel={onClose} />
                {orderId ? (
                  <UpdateButton formState={formState} />
                ) : (
                  <CreateButton formState={formState} />
                )}
              </ModalFooter>
            </div>
          )}
        </ModalContent>
      </form>
    </>
  );
}

async function submitForm(
  data: OrderFormValues,
  isCostPerItem: boolean,
  isSalePricePerItem: boolean,
  locationId: string,
  mutateAsync: CreateOrderMutation,
  onClose: () => void,
  setError: UseFormSetError<OrderFormValues>,
  recordFailure: ReturnType<typeof useFailureReporting>['recordFailure'],
  orderId?: string,
  lastModified?: string
) {
  const quantity = Number(data.quantity);
  const cost = Number(data.cost);
  const salePrice = Number(data.salePrice);
  const order = {
    name: data.name,
    date: data.date || null,
    quantity,
    pricePerItem: isCostPerItem ? cost : cost / quantity,
    currentSalePrice: isSalePricePerItem ? salePrice : salePrice / quantity,
  };
  try {
    await mutateAsync({ locationId, orderId, order, lastModified });
    onClose();
  } catch (error) {
    recordFailure(error, order);
    showServerError(error, setError, FIELD_BY_ERROR_KEY);
  }
}
