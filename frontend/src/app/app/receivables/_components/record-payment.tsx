import { CancelButton, FormError } from '@/components';
import { useRecordPayment } from '@/hooks';
import { ReceivableSale } from '@/types';
import { showServerError } from '@/utils/server-errors';
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  useDisclosure,
} from '@heroui/react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

type PaymentFormValues = { amountPaid: string };

const FIELD_BY_ERROR_KEY = {
  amount_paid: 'amountPaid',
  debt: 'amountPaid',
} as const;

export default function RecordPayment({ sale }: { sale: ReceivableSale }) {
  const { isOpen, onOpen, onClose } = useDisclosure();

  return (
    <>
      <Button
        data-testid='record-payment-button'
        aria-label={`Record payment for ${sale.orderName}`}
        size='sm'
        radius='sm'
        variant='flat'
        onPress={onOpen}
      >
        Record payment
      </Button>
      <Modal
        className='mx-4'
        isOpen={isOpen}
        onClose={onClose}
        placement='center'
      >
        <ModalContent>
          <PaymentForm sale={sale} onClose={onClose} />
        </ModalContent>
      </Modal>
    </>
  );
}

function PaymentForm({
  sale,
  onClose,
}: {
  sale: ReceivableSale;
  onClose: () => void;
}) {
  const [openedSale] = useState(sale);
  const recordPayment = useRecordPayment();
  const { control, formState, handleSubmit, setError, setValue } =
    useForm<PaymentFormValues>({
      defaultValues: { amountPaid: openedSale.amountPaid.toString() },
    });

  async function submitForm({ amountPaid }: PaymentFormValues) {
    try {
      await recordPayment.mutateAsync({
        saleId: openedSale.saleId,
        amountPaid: Number(amountPaid),
        lastModified: openedSale.lastModified,
      });
      onClose();
    } catch (error) {
      showServerError(error, setError, FIELD_BY_ERROR_KEY);
    }
  }

  return (
    <form onSubmit={handleSubmit(submitForm)}>
      <ModalHeader className='flex flex-col gap-1'>
        Record payment
        <span className='text-sm font-normal text-muted-foreground'>
          {openedSale.orderName} · sale total{' '}
          <span className='tabular-nums'>{money(openedSale.totalSaleValue)}</span>
        </span>
      </ModalHeader>
      <ModalBody>
        <Controller
          name='amountPaid'
          control={control}
          rules={{
            required: 'Amount paid is required',
            validate: (value) => {
              if (!(Number(value) >= 0)) {
                return 'Please enter a number of at least 0.';
              }
              return (
                Number(value) <= openedSale.totalSaleValue ||
                `This cannot be more than ${money(openedSale.totalSaleValue)}.`
              );
            },
          }}
          render={({ field, fieldState }) => (
            <Input
              data-testid='record-payment-input'
              type='number'
              step='any'
              variant='flat'
              autoComplete='off'
              label='Total amount paid'
              labelPlacement='outside'
              placeholder=' '
              description='Everything paid towards this sale so far.'
              validationBehavior='aria'
              isInvalid={Boolean(fieldState.error)}
              errorMessage={fieldState.error?.message}
              {...field}
            />
          )}
        />
        <Button
          data-testid='record-payment-full-button'
          className='self-start'
          size='sm'
          radius='sm'
          variant='flat'
          onPress={() =>
            setValue('amountPaid', openedSale.totalSaleValue.toString(), {
              shouldValidate: true,
            })
          }
        >
          Set as fully paid
        </Button>
        <FormError message={formState.errors.root?.message} />
      </ModalBody>
      <ModalFooter>
        <CancelButton onCancel={onClose} />
        <Button
          data-testid='record-payment-submit'
          type='submit'
          color='primary'
          radius='sm'
          isLoading={formState.isSubmitting}
        >
          Save
        </Button>
      </ModalFooter>
    </form>
  );
}

function money(value: number) {
  return `Rs ${value.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}
