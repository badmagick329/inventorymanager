import { Chip } from '@heroui/react';

export default function DeletedChip({ label = 'Deleted' }: { label?: string }) {
  return (
    <Chip className='shrink-0' size='sm' variant='flat' color='default'>
      {label}
    </Chip>
  );
}
