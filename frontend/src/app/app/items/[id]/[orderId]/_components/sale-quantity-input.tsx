import { SaleFormValues } from '@/types';
import { Input } from '@heroui/react';
import {
  Control,
  Controller,
  FormState,
  UseFormSetValue,
} from 'react-hook-form';

type SaleQuantityProps = {
  control: Control<SaleFormValues, any>;
  formState: FormState<SaleFormValues>;
  setValue: UseFormSetValue<SaleFormValues>;
  /**
   * Units this sale may take: the item's remaining stock, plus the sale's own
   * quantity when editing. Undefined while the item is unknown; the backend
   * still enforces the limit, this only spares the user a failed save.
   */
  availableQuantity?: number;
  /**
   * When editing, the limit exceeds the page's "Stock remaining" by the sale's
   * own quantity, so the copy speaks of this sale rather than of stock.
   */
  isEditing?: boolean;
};

export default function SaleQuantity({
  control,
  formState,
  setValue,
  availableQuantity,
  isEditing = false,
}: SaleQuantityProps) {
  const hasLimit = availableQuantity !== undefined;
  const units = hasLimit ? formatUnits(availableQuantity) : '';
  const limitText = isEditing
    ? `Up to ${units} for this sale`
    : `${units} left in stock`;
  const limitError = isEditing
    ? `This sale can take at most ${units}.`
    : `Only ${units} left in stock.`;
  return (
    <>
      <span className='text-danger-500'>
        {formState.errors.quantity?.message}
      </span>
      <Controller
        name='quantity'
        control={control}
        rules={{
          required: 'Quantity is required',
          validate: (value) => {
            const quantity = Number(value);
            if (!Number.isFinite(quantity) || quantity < 1) {
              return 'Please enter a number of at least 1.';
            }
            if (hasLimit && quantity > availableQuantity) {
              return limitError;
            }
            return true;
          },
        }}
        render={({ field, fieldState }) => (
          <Input
            data-testid='sale-quantity-input'
            type='number'
            variant='flat'
            autoComplete='off'
            label='Quantity'
            labelPlacement='outside'
            placeholder=' '
            validationBehavior='aria'
            isInvalid={Boolean(fieldState.error)}
            description={
              hasLimit && (
                <span className='tabular-nums'>
                  {limitText} ·{' '}
                  <button
                    type='button'
                    data-testid='sale-quantity-sell-all'
                    // Keep focus in Quantity on press. Otherwise the blur
                    // validates the empty field, its error line pushes this
                    // button down before mouseup, and the click never lands.
                    onMouseDown={(event) => event.preventDefault()}
                    className='rounded-sm text-blue-700 underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:text-blue-400'
                    onClick={() =>
                      setValue('quantity', String(availableQuantity), {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  >
                    Sell all
                  </button>
                </span>
              )
            }
            {...field}
          />
        )}
      />
    </>
  );
}

function formatUnits(units: number) {
  return units.toLocaleString('en-PK');
}
