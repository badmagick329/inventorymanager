'use client';

import { useSession } from '@/app/context/global-context-provider';
import { ConnectionError } from '@/components';
import { useLogout } from '@/hooks';
import { useEffect } from 'react';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { mutate: logout } = useLogout();
  const { status, isAdmin, retry } = useSession();
  const isDenied = isAdmin === false;

  useEffect(() => {
    if (isDenied) {
      logout();
    }
  }, [isDenied, logout]);

  if (isAdmin) {
    return <>{children}</>;
  }
  if (status === 'error' && !isDenied) {
    return (
      <ConnectionError
        message='Could not check your admin access'
        onRetry={retry}
      />
    );
  }
  return null;
}
