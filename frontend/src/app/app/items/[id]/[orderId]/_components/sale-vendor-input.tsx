import { HelpTooltip } from '@/components';
import { useVendors } from '@/hooks';
import { SaleFormValues, VendorResponse } from '@/types';
import { activeVendors } from '@/utils';
import { Autocomplete, AutocompleteItem } from "@heroui/react";
import {
  Control,
  Controller,
  FormState,
  UseFormGetValues,
} from 'react-hook-form';

import { VendorInputBadge } from '.';

type SaleVendorProps = {
  control: Control<SaleFormValues, any>;
  formState: FormState<SaleFormValues>;
  showHelpText: boolean;
  locationId: string;
  getValues: UseFormGetValues<SaleFormValues>;
};

export default function SaleVendor({
  control,
  formState,
  showHelpText,
  locationId,
  getValues,
}: SaleVendorProps) {
  const { data, isLoading, isError } = useVendors(locationId);

  if (isError || !data || isLoading) {
    return null;
  }
  const vendors: VendorResponse[] = activeVendors(data);
  const existingNames = vendors.map((vendor) => vendor.name);

  return (
    <div className='flex flex-col items-end gap-2'>
      <div className='flex w-full justify-between'>
        <span className='self-start px-2 text-danger-500'>
          {formState.errors.vendor?.message}
        </span>
        {showHelpText && (
          <HelpTooltip
            content={'Name of the vendor this sale is being made to'}
          />
        )}{' '}
      </div>
      <div className='flex w-full justify-between gap-4 self-start'>
        <Controller
          name='vendor'
          control={control}
          rules={{ required: 'Vendor name is required' }}
          render={({ field: { onChange, value }, fieldState }) => (
            <Autocomplete
              data-testid='sale-vendor-input'
              label='Enter vendor name or select from existing vendors'
              labelPlacement='outside'
              placeholder=' '
              isLoading={isLoading}
              defaultItems={vendors}
              onInputChange={onChange}
              inputValue={value}
              allowsCustomValue
              validationBehavior='aria'
              isInvalid={Boolean(fieldState.error)}
              endContent={
                <VendorInputBadge
                  getValue={() => getValues('vendor')}
                  existingNames={existingNames}
                />
              }
              // Fix for Autocomplete throwing the following error:
              // "stopPropagation is now the default behavior for events in
              // React Spectrum. You can use continuePropagation() to revert
              // this behavior."
              // https://github.com/nextui-org/nextui/issues/2074
              onKeyDown={(e: any) => e.continuePropagation()}
            >
              {existingNames.map((name: string) => (
                <AutocompleteItem key={name}>{name}</AutocompleteItem>
              ))}
            </Autocomplete>
          )}
        />
      </div>
    </div>
  );
}
