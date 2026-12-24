import { ConnectionError, GenericError } from '@/components/errors';
import { APP_LOCATIONS } from '@/consts/urls';
import { Button, Link } from '@heroui/react';
import axios from 'axios';

export default function LoadError({
  error,
  onRetry,
  notFoundMessage = 'Location not found. It may have been deleted.',
}: {
  error: unknown;
  onRetry: () => void;
  notFoundMessage?: string;
}) {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return (
      <GenericError message={notFoundMessage}>
        <Button
          as={Link}
          href={APP_LOCATIONS}
          variant='flat'
          radius='sm'
          color='default'
        >
          Back to Locations
        </Button>
      </GenericError>
    );
  }
  return <ConnectionError onRetry={onRetry} />;
}
