'use client';

import { LoadError, Spinner } from '@/components';
import { APP_ITEMS } from '@/consts/urls';
import { useSignedOutRedirect, useVendors } from '@/hooks';
import { VendorResponse } from '@/types';
import { activeVendors } from '@/utils';
import { Button, Divider, Link } from '@heroui/react';
import { usePathname } from 'next/navigation';

import VendorForm from './_components/vendor-form';

export default function LocationVendors() {
  const locationId = usePathname().split('/')[3];
  const { error, isLoading, data, refetch } = useVendors(locationId);
  const isSignedOut = useSignedOutRedirect(error);

  if (isSignedOut) {
    return null;
  }
  if (error && !data) {
    return <LoadError error={error} onRetry={refetch} />;
  }

  if (isLoading) {
    return <Spinner />;
  }

  if (!data) {
    return null;
  }
  const vendors = activeVendors(data);

  return (
    <div className='flex w-full flex-col items-center gap-4 pt-6'>
      {error && <LoadError error={error} onRetry={refetch} />}
      <span className='text-2xl font-black'>Manage Vendors</span>
      <Button
        as={Link}
        href={`${APP_ITEMS}/${locationId}`}
        variant='bordered'
        radius='sm'
        color='default'
      >
        Back to Items
      </Button>
      {vendors.map((vendor: VendorResponse, idx: number) => (
        <div key={vendor.name} className='flex w-full flex-col items-center'>
          <VendorForm vendor={vendor} locationId={locationId} />
          {idx !== vendors.length - 1 && (
            <Divider className='my-6 w-full px-6 md:w-2/3' />
          )}
        </div>
      ))}
      {vendors.length === 0 && (
        <div className='pt-4 text-2xl font-semibold'>
          No vendors found for this location
        </div>
      )}
    </div>
  );
}
