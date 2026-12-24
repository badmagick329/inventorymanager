export default function FormError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p
      role='alert'
      data-testid='form-error'
      className='px-2 text-sm text-danger-600 dark:text-danger-500'
    >
      {message}
    </p>
  );
}
