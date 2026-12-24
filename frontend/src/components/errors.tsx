import { ICON_MD } from '@/consts';
import { Button } from '@heroui/react';
import { ServerCrash } from 'lucide-react';

export function ConnectionError({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  message = message ?? 'Could not connect to the server';
  return (
    <div
      role='alert'
      className='flex flex-wrap items-center justify-center gap-2 p-4'
    >
      <div className='flex items-center text-danger-600 dark:text-danger-500'>
        <ServerCrash className='shrink-0' size={ICON_MD} />
        <span className='p-4 text-2xl font-semibold'> {message}</span>
      </div>
      {onRetry && (
        <Button
          data-testid='retry-button'
          variant='bordered'
          color='default'
          radius='sm'
          onPress={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

export function GenericError({
  message,
  children,
}: {
  message?: string;
  children?: React.ReactNode;
}) {
  message = message ?? 'Could not connect to the server';
  return (
    <div className='mt-4 flex flex-col items-center justify-center'>
      {children}
      <span className='p-4 text-2xl font-semibold'> {message}</span>
    </div>
  );
}
