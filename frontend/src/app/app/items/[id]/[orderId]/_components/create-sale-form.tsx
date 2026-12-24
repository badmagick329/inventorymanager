import {
  BlockImplicitSubmit,
  CancelButton,
  CreateButton,
  FormError,
  FormLoadError,
  FormLoading,
  ItemFormHeader,
  ReportProblem,
  UpdateButton,
} from '@/components';
import {
  useCreateSale,
  useFailureReporting,
  useLocalStorage,
  useOrderDetail,
  useSaleFormDefaults,
} from '@/hooks';
import { SaleFormDefaults } from '@/hooks/useSaleFormDefaults';
import { isOrderResponse } from '@/predicates';
import { SaleFormValues } from '@/types';
import { getSaleMoney } from '@/utils/sale-payment';
import { showServerError } from '@/utils/server-errors';
import { Checkbox, ModalContent, ModalFooter } from '@heroui/react';
import React, { useState } from 'react';
import { UseFormSetError, useForm } from 'react-hook-form';

import {
  SaleAmountPaid,
  SaleDate,
  SalePrice,
  SaleQuantity,
  SaleVendor,
} from '.';

type CreateSaleMutation = ReturnType<typeof useCreateSale>['mutateAsync'];

const FIELD_BY_ERROR_KEY = {
  vendor: 'vendor',
  date: 'date',
  quantity: 'quantity',
  price_per_item: 'salePrice',
  amount_paid: 'amountPaid',
  debt: 'amountPaid',
} as const;

type CreateSaleFormProps = {
  locationId: string;
  orderId: string;
  onClose: () => void;
  saleId?: string;
};

export default function CreateSaleForm(props: CreateSaleFormProps) {
  const {
    data: defaults,
    isError,
    refetch,
  } = useSaleFormDefaults({
    locationId: props.locationId,
    orderId: props.orderId,
    saleId: props.saleId,
  });

  if (isError) {
    return (
      <FormLoadError
        message='Could not load this sale'
        onRetry={refetch}
        onClose={props.onClose}
      />
    );
  }
  if (!defaults) {
    return <FormLoading onCancel={props.saleId ? props.onClose : undefined} />;
  }
  return <SaleForm {...props} defaults={defaults} />;
}

function SaleForm({
  locationId,
  orderId,
  onClose,
  saleId,
  defaults,
}: CreateSaleFormProps & { defaults: SaleFormDefaults }) {
  const [isSalePricePerItem, setIsSalePricePerItem] = useState(true);
  const [isAmountPaidPerItem, setIsAmountPaidPerItem] = useState(false);
  const [value, updateValue] = useLocalStorage('showHelp', true);

  const {
    handleSubmit,
    formState,
    setError,
    control,
    setValue,
    getValues,
    watch,
  } = useForm<SaleFormValues>({
    defaultValues: defaults.values,
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });
  const createSale = useCreateSale();
  const { data: order } = useOrderDetail(locationId, orderId);
  const availableQuantity = isOrderResponse(order)
    ? order.quantity -
      order.soldQuantity +
      (saleId ? Number(defaults.values.quantity) || 0 : 0)
    : undefined;
  const { failure, recordFailure } = useFailureReporting({
    action: saleId ? 'sale_update' : 'sale_create',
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
            isSalePricePerItem,
            isAmountPaidPerItem,
            locationId,
            orderId,
            createSale.mutateAsync,
            onClose,
            setError,
            recordFailure,
            saleId,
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
                title={saleId ? 'Edit Sale' : 'Add Sale'}
              />
              {failure && (
                <ReportProblem
                  frictionEventId={failure.frictionEventId}
                  submittedData={failure.submittedData}
                />
              )}
              <SaleVendor
                formState={formState}
                control={control}
                showHelpText={value}
                locationId={locationId}
                getValues={getValues}
              />
              <SaleDate
                formState={formState}
                control={control}
                setValue={setValue}
                getValues={getValues}
              />
              <SaleQuantity
                formState={formState}
                control={control}
                setValue={setValue}
                availableQuantity={availableQuantity}
                isEditing={Boolean(saleId)}
              />
              <div className='flex flex-col gap-2'>
                <SalePrice
                  control={control}
                  formState={formState}
                />
                <Checkbox
                  defaultSelected={isSalePricePerItem}
                  checked={isSalePricePerItem}
                  onChange={() => setIsSalePricePerItem(!isSalePricePerItem)}
                >
                  per Item
                </Checkbox>
              </div>
              <div className='flex flex-col gap-2'>
                <SaleAmountPaid
                  formState={formState}
                  control={control}
                  showHelpText={value}
                  setValue={setValue}
                  watch={watch}
                  isAmountPaidPerItem={isAmountPaidPerItem}
                  isSalePricePerItem={isSalePricePerItem}
                />
                <Checkbox
                  defaultSelected={isAmountPaidPerItem}
                  checked={isAmountPaidPerItem}
                  onChange={() => setIsAmountPaidPerItem(!isAmountPaidPerItem)}
                >
                  per Item
                </Checkbox>
              </div>
              <FormError message={formState.errors.root?.message} />
              <ModalFooter>
                <CancelButton onCancel={onClose} />
                {saleId ? (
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
  data: SaleFormValues,
  isSalePricePerItem: boolean,
  isAmountPaidPerItem: boolean,
  locationId: string,
  orderId: string,
  mutateAsync: CreateSaleMutation,
  onClose: () => void,
  setError: UseFormSetError<SaleFormValues>,
  recordFailure: ReturnType<typeof useFailureReporting>['recordFailure'],
  saleId?: string,
  lastModified?: string
) {
  const sale = {
    vendor: data.vendor.trim(),
    date: data.date || null,
    quantity: Number(data.quantity),
    ...getSaleMoney({ ...data, isSalePricePerItem, isAmountPaidPerItem }),
  };
  try {
    await mutateAsync({ locationId, orderId, saleId, sale, lastModified });
    onClose();
  } catch (error) {
    recordFailure(error, sale);
    showServerError(error, setError, FIELD_BY_ERROR_KEY);
  }
}
