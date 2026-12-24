'use client';

import { NEXT_ADMIN, NEXT_USERS_ME } from '@/consts/urls';
import { isForbiddenError, isSignedOutError } from '@/utils/server-errors';
import axios from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

type Session = {
  status: 'loading' | 'ready' | 'signed-out' | 'error';
  isAdmin: boolean | null;
  username: string | null;
};

const LOADING_SESSION: Session = {
  status: 'loading',
  isAdmin: null,
  username: null,
};

const GlobalContext = createContext<Session & { retry: () => void }>({
  ...LOADING_SESSION,
  retry: () => {},
});

async function fetchSession(): Promise<Session> {
  const [adminResult, userResult] = await Promise.allSettled([
    axios.get(NEXT_ADMIN),
    axios.get(NEXT_USERS_ME),
  ]);
  const adminError =
    adminResult.status === 'rejected' ? adminResult.reason : null;
  const userError = userResult.status === 'rejected' ? userResult.reason : null;
  const isNotAdmin = isForbiddenError(adminError);

  if (
    isSignedOutError(userError) ||
    (isSignedOutError(adminError) && !isNotAdmin)
  ) {
    return { status: 'signed-out', isAdmin: false, username: '' };
  }

  const isAdmin = isNotAdmin ? false : adminError ? null : true;
  const username =
    userResult.status === 'fulfilled' ? userResult.value.data.username : null;
  const isKnown = isAdmin !== null && username !== null;
  return { status: isKnown ? 'ready' : 'error', isAdmin, username };
}

export const GlobalContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [session, setSession] = useState<Session>(LOADING_SESSION);

  const load = useCallback(async () => setSession(await fetchSession()), []);

  const retry = useCallback(() => {
    setSession((current) => ({ ...current, status: 'loading' }));
    load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <GlobalContext.Provider value={{ ...session, retry }}>
      {children}
    </GlobalContext.Provider>
  );
};

export const useSession = () => useContext(GlobalContext);

export const useAdminStatus = (): boolean | null => useSession().isAdmin;

export const useUsername = (): string | null => useSession().username;
