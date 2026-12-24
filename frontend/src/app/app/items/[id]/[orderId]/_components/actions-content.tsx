import { DeleteModal } from '@/components';
import { DELAY_500, ICON_SM } from '@/consts';
import { useDeleteSale } from '@/hooks';
import { Button, Tooltip, useDisclosure } from "@heroui/react";
import { Trash } from 'lucide-react';

import { EditSaleModal } from '.';

type ActionsContentProps = {
  rowId: number;
  locationId: string;
  orderId: string;
};

export default function ActionsContent({
  rowId,
  locationId,
  orderId,
}: ActionsContentProps) {
  const disclosure = useDisclosure();
  const deleteSale = useDeleteSale();

  return (
    <div className='flex gap-2'>
      <EditSaleModal
        locationId={locationId}
        orderId={orderId}
        saleId={rowId.toString()}
        isDisabled={deleteSale.isPending}
      />
      <Tooltip content='Delete' color='default' delay={DELAY_500}>
        <Button
          data-testid='sales-delete-button'
          size='sm'
          isIconOnly
          variant='ghost'
          color='danger'
          isDisabled={deleteSale.isPending}
          onClick={disclosure.onOpen}
        >
          <Trash size={ICON_SM} />
        </Button>
      </Tooltip>
      <DeleteModal
        params={{ saleId: rowId, locationId, orderId }}
        disclosure={disclosure}
        mutation={deleteSale}
      />
    </div>
  );
}
