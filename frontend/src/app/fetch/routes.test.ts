// @vitest-environment node
import { httpError } from '@/test/helpers';
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST as login } from './auth/login/route';
import { GET as health } from './health/route';
import * as location from './locations/[id]/route';
import * as locationHistory from './locations/history/[locationId]/route';
import * as orders from './orders/[id]/route';
import * as orderDetail from './orders/detail/[orderId]/route';
import * as vendorReceivables from './receivables/vendors/[vendorId]/route';
import * as sales from './sales/[id]/route';
import * as saleDetail from './sales/detail/[saleId]/route';
import * as user from './users/[id]/route';
import * as vendor from './vendors/[id]/route';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: '"token"' }) }),
}));

type Handler = (
  req: Request,
  context: { params: Promise<any> }
) => Promise<Response | undefined>;

const dynamicRoutes: [string, Record<string, unknown>, string][] = [
  ['location', location, 'id'],
  ['location history', locationHistory, 'locationId'],
  ['orders', orders, 'id'],
  ['order detail', orderDetail, 'orderId'],
  ['vendor receivables', vendorReceivables, 'vendorId'],
  ['sales', sales, 'id'],
  ['sale detail', saleDetail, 'saleId'],
  ['user', user, 'id'],
  ['vendor', vendor, 'id'],
];

const handlers = dynamicRoutes.flatMap(([name, route, param]) =>
  ['GET', 'POST', 'PATCH', 'DELETE']
    .filter((method) => method in route)
    .map((method) => ({
      name,
      method,
      param,
      handler: route[method] as Handler,
    }))
);

describe('proxy routes', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(handlers)(
    '$method $name refuses an ID that is not a number',
    async ({ handler, method, param }) => {
      const requests = (['get', 'post', 'patch', 'delete'] as const).map(
        (verb) => vi.spyOn(axios, verb).mockResolvedValue({ data: {} })
      );
      for (const id of ['../../users/1', '1a', '', '-1']) {
        const response = await handler(
          new Request('http://localhost/fetch', { method }),
          { params: Promise.resolve({ [param]: id }) }
        );
        expect(response?.status).toBe(400);
      }
      requests.forEach((request) => expect(request).not.toHaveBeenCalled());
    }
  );

  it('passes a numeric ID through', async () => {
    const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { id: 7 } });
    const response = await orderDetail.GET(
      new Request('http://localhost/fetch'),
      { params: Promise.resolve({ orderId: '7' }) }
    );
    expect(response.status).toBe(200);
    expect(get.mock.calls[0][0]).toMatch(/\/api\/items\/orders\/detail\/7$/);
  });

  it.each(['203.0.113.7', '203.0.113.7, 10.0.0.1'])(
    'forwards the client address %s on login',
    async (address) => {
      const post = vi.spyOn(axios, 'post').mockResolvedValue({
        data: { expiry: '2099-01-01T00:00:00Z', token: 'abc' },
      });
      await login(
        new Request('http://localhost/fetch/auth/login', {
          method: 'POST',
          headers: { 'x-forwarded-for': address },
          body: JSON.stringify({ username: 'sara', password: 'secret' }),
        })
      );
      expect(post.mock.calls[0][2]?.headers).toEqual({
        'X-Forwarded-For': address,
      });
    }
  );

  it('reports healthy only when the backend answers 200', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const get = vi.spyOn(axios, 'get').mockResolvedValue({ status: 200 });
    expect((await health()).status).toBe(200);
    get.mockResolvedValue({ status: 204 });
    expect((await health()).status).toBe(503);
    get.mockRejectedValue(httpError(500));
    expect((await health()).status).toBe(503);
    get.mockRejectedValue(new Error('refused'));
    expect((await health()).status).toBe(503);
  });
});
