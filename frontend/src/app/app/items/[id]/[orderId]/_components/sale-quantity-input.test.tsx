import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it } from 'vitest';

import { SaleFormValues } from '@/types';

import SaleQuantity from './sale-quantity-input';

function QuantityField({
  quantity = '',
  availableQuantity,
  isEditing,
}: {
  quantity?: string;
  availableQuantity?: number;
  isEditing?: boolean;
}) {
  const { control, formState, setValue, handleSubmit } =
    useForm<SaleFormValues>({
      defaultValues: {
        vendor: '',
        date: '',
        quantity,
        salePrice: '',
        amountPaid: '',
      },
    });
  return (
    <form onSubmit={handleSubmit(() => {})}>
      <SaleQuantity
        control={control}
        formState={formState}
        setValue={setValue}
        availableQuantity={availableQuantity}
        isEditing={isEditing}
      />
      <button type='submit'>Save</button>
    </form>
  );
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByText('Save'));
  });
}

function quantityInput() {
  return screen.getByTestId('sale-quantity-input') as HTMLInputElement;
}

describe('SaleQuantity', () => {
  afterEach(cleanup);

  it('shows the stock left for the sale', () => {
    render(<QuantityField availableQuantity={1205} />);
    expect(screen.getByText(/1,205 left in stock/)).toBeTruthy();
  });

  it('rejects a quantity above the stock left before saving', async () => {
    render(<QuantityField quantity='950' availableQuantity={901} />);
    await submit();
    expect(screen.getByText('Only 901 left in stock.')).toBeTruthy();
  });

  it('accepts exactly the stock left', async () => {
    render(<QuantityField quantity='901' availableQuantity={901} />);
    await submit();
    expect(screen.queryByText(/Only .* left in stock/)).toBeNull();
  });

  it('fills the stock left when selling all', async () => {
    render(<QuantityField quantity='950' availableQuantity={901} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('sale-quantity-sell-all'));
    });
    expect(quantityInput().value).toBe('901');
    await submit();
    expect(screen.queryByText(/Only .* left in stock/)).toBeNull();
  });

  it('keeps focus in quantity when sell all is pressed', () => {
    render(<QuantityField availableQuantity={549} />);
    quantityInput().focus();
    const pressed = fireEvent.mouseDown(
      screen.getByTestId('sale-quantity-sell-all')
    );
    expect(pressed).toBe(false);
  });

  it('words the limit for the sale being edited', async () => {
    render(
      <QuantityField quantity='1300' availableQuantity={1250} isEditing />
    );
    expect(screen.getByText(/Up to 1,250 for this sale/)).toBeTruthy();
    await submit();
    expect(screen.getByText('This sale can take at most 1,250.')).toBeTruthy();
  });

  it('leaves the limit to the server when the stock is unknown', async () => {
    render(<QuantityField quantity='950' />);
    await submit();
    expect(screen.queryByText(/left in stock/)).toBeNull();
    expect(screen.queryByTestId('sale-quantity-sell-all')).toBeNull();
  });
});
