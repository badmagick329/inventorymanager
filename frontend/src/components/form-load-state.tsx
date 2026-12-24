import { ModalBody, ModalContent, ModalFooter } from '@heroui/react';

import CancelButton from './cancel-button';
import { ConnectionError } from './errors';
import Spinner from './loaders';

export function FormLoading({ onCancel }: { onCancel?: () => void }) {
  return (
    <div className='fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-overlay/50'>
      <div className='flex flex-col items-center rounded-lg bg-background px-10 pb-6'>
        <Spinner />
        <CancelButton onCancel={onCancel} />
      </div>
    </div>
  );
}

export function FormLoadError({
  message,
  onRetry,
  onClose,
}: {
  message: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <ModalContent>
      <ModalBody>
        <ConnectionError message={message} onRetry={onRetry} />
      </ModalBody>
      <ModalFooter className='justify-center'>
        <CancelButton onCancel={onClose} />
      </ModalFooter>
    </ModalContent>
  );
}
