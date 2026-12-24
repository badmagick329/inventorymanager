import { APP_LOGIN } from '@/consts/urls';
import { isSignedOutError } from '@/utils/server-errors';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function useSignedOutRedirect(...errors: unknown[]) {
  const router = useRouter();
  const isSignedOut = errors.some(isSignedOutError);

  useEffect(() => {
    if (isSignedOut) {
      router.push(APP_LOGIN);
    }
  }, [isSignedOut, router]);

  return isSignedOut;
}
