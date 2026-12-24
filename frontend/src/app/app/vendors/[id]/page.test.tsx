import {
  createVendor,
  httpError,
  mockGet,
  renderWithClient,
} from '@/test/helpers';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LocationVendors from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/vendors/8',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('manage vendors page', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('leaves out deleted vendors and shows why a delete was refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGet({
      '/fetch/vendors?location_id=8': [
        createVendor(),
        createVendor({ id: 4, name: 'Gone', deleted: true, debt: 250 }),
      ],
    });
    vi.spyOn(axios, 'delete').mockRejectedValue(
      httpError(400, { errors: ['Ali still owes Rs 300'] })
    );
    renderWithClient(<LocationVendors />);
    fireEvent.click(await screen.findByTestId('vendor-delete-button'));
    expect(screen.getAllByTestId('vendor-form')).toHaveLength(1);
    expect(screen.queryByText('Gone')).toBeNull();

    fireEvent.click(await screen.findByTestId('delete-confirm-button'));
    expect(await screen.findByText('Ali still owes Rs 300')).toBeTruthy();
  });
});
