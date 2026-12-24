'use client';

import {
  useSession,
} from '@/app/context/global-context-provider';
import { ICON_SM } from '@/consts';
import {
  APP_CHANGE_PASSWORD,
  APP_LOCATIONS,
  APP_MANAGE_LOCATIONS,
  APP_MANAGE_USERS,
  APP_POSSIBLE_FRICTION,
} from '@/consts/urls';
import { useLogout } from '@/hooks';
import { ColorType, VariantType } from '@/types';
import {
  Button,
  Card,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Skeleton,
} from '@heroui/react';
import {
  Activity,
  KeyRound,
  LogOut,
  ServerCrash,
  User,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export default function LoggedInDropdown() {
  const logout = useLogout();
  const { status, isAdmin, username, retry } = useSession();
  if (username === '') {
    return null;
  }
  if (status === 'error' && username === null) {
    return <SessionError onRetry={retry} />;
  }
  if (username === null) {
    return (
      <Card className='flex min-h-[38px] min-w-[160px] flex-row items-center justify-around gap-4'>
        <Skeleton className='flex rounded-lg'>
          <div className='h-3 min-w-[100px] rounded-lg bg-default-200'></div>
        </Skeleton>
      </Card>
    );
  }
  const userButtonColor = isAdmin ? 'secondary' : 'default';
  const items = getDropdownItems(isAdmin, logout.mutate);

  return (
    <>
      {status === 'error' && <SessionError onRetry={retry} />}
      <Dropdown isDisabled={logout.isPending}>
        <DropdownTrigger>
          <Button
            aria-label={`Logged in as ${username}`}
            color={userButtonColor}
            className='rounded-md border-accent p-2 font-semibold text-accent-foreground hover:bg-foreground/20'
            radius='sm'
            variant='bordered'
          >
            <User size={ICON_SM} />
            <span className='hidden md:inline' data-testid='navbar-logged-in-as'>
              Logged in as {username}
            </span>
          </Button>
        </DropdownTrigger>
        <DropdownMenu aria-label='User Actions' items={items}>
          {items.map((item) => {
            const { key, ...rest } = item;
            return <DropdownItem key={key} {...rest} />;
          })}
        </DropdownMenu>
      </Dropdown>
    </>
  );
}

function SessionError({ onRetry }: { onRetry: () => void }) {
  return (
    <Button
      data-testid='navbar-session-retry'
      aria-label='Could not load your account. Try again'
      color='danger'
      variant='light'
      radius='sm'
      startContent={<ServerCrash className='shrink-0' size={ICON_SM} />}
      onPress={onRetry}
    >
      <span className='hidden md:inline'>Could not load your account.</span>
      <span>Try again</span>
    </Button>
  );
}

type ItemType = {
  as?: React.ElementType;
  children: React.ReactNode;
  className?: string;
  color?: ColorType;
  href?: string;
  key: string;
  onPress?: () => void;
  startContent?: React.ReactNode;
  variant?: VariantType;
  'data-testid'?: string;
};

function getDropdownItems(isAdmin: boolean | null, logout: () => void) {
  let items: ItemType[] = [
    {
      children: <Link href={APP_LOCATIONS}>Locations</Link>,
      className: 'text-foreground',
      color: 'default' as ColorType,
      key: 'locations',
      startContent: <Warehouse size={ICON_SM} />,
      'data-testid': 'navbar-dropdown-locations',
    },
    {
      children: <Link href={APP_CHANGE_PASSWORD}>Change password</Link>,
      className: 'text-foreground',
      color: 'default' as ColorType,
      key: 'change-password',
      startContent: <KeyRound size={ICON_SM} />,
      'data-testid': 'navbar-dropdown-change-password',
    },
    {
      children: 'Logout',
      color: 'danger' as ColorType,
      key: 'logout',
      onPress: logout,
      startContent: <LogOut size={ICON_SM} />,
      variant: 'solid' as VariantType,
      'data-testid': 'navbar-dropdown-logout',
    },
  ];
  if (isAdmin) {
    items.unshift(
      {
        children: <Link href={APP_MANAGE_LOCATIONS}>Manage Locations</Link>,
        className: 'text-accent',
        key: 'manage-locations',
        startContent: <Warehouse size={ICON_SM} />,
        'data-testid': 'navbar-dropdown-manage-locations',
      },
      {
        children: <Link href={APP_POSSIBLE_FRICTION}>Possible Friction</Link>,
        className: 'text-accent',
        key: 'possible-friction',
        startContent: <Activity size={ICON_SM} />,
        'data-testid': 'navbar-dropdown-possible-friction',
      },
      {
        children: <Link href={APP_MANAGE_USERS}>Manage Users</Link>,
        className: 'text-accent',
        key: 'manage-users',
        startContent: <User size={ICON_SM} />,
        'data-testid': 'navbar-dropdown-manage-users',
      }
    );
  }
  return items;
}
