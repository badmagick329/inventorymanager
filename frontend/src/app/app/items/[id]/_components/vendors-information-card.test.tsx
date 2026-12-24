import { createVendor, mockGet, renderWithClient } from '@/test/helpers';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import VendorsInformationCard from './vendors-information-card';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/items/8' }));

describe('location vendor panel', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('lists a deleted vendor that owes money, labelled Deleted', async () => {
    mockGet({
      '/fetch/vendors?location_id=8': [
        createVendor(),
        createVendor({ id: 4, name: 'Gone', deleted: true, debt: 250 }),
      ],
    });
    renderWithClient(<VendorsInformationCard locationId={8} />);
    expect(await screen.findByText('Gone')).toBeTruthy();
    expect(screen.getByText('Deleted')).toBeTruthy();
    expect(screen.queryByText('Ali')).toBeNull();
  });
});
