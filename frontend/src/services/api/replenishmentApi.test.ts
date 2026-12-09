import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import {
  ReplenishmentOrderDetailDto,
  replenishmentApi,
} from './replenishmentApi';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const order: ReplenishmentOrderDetailDto = {
  replenishment_id: 21,
  pantry_id: 3,
  supplier_id: 7,
  requested_by: 2,
  status: 'approved',
  expected_delivery_at: null,
  received_at: null,
  notes: null,
  created_at: '2026-12-09T08:00:00Z',
  items: [{
    item_id: 31,
    inventory_id: 12,
    product_id: 4,
    product_name: 'Campus Noodles',
    requested_quantity: 10,
    received_quantity: 0,
  }],
};

describe('replenishment API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('lists summaries and fetches exact detail contracts', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        items: [{ ...order, items: undefined }],
        total: 1,
        page: 1,
        page_size: 100,
      }))
      .mockResolvedValueOnce(jsonResponse(order)));

    const summaries = await replenishmentApi.list();
    const detail = await replenishmentApi.detail(summaries[0].replenishment_id);

    expect(summaries[0].status).toBe('approved');
    expect(detail.items[0].requested_quantity).toBe(10);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/admin/replenishment-orders?page=1&page_size=100'),
      expect.any(Object)
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/admin/replenishment-orders/21'),
      expect.any(Object)
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('creates, updates and receives orders with the backend request shapes', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse(order))
      .mockResolvedValueOnce(jsonResponse({ ...order, status: 'ordered' }))
      .mockResolvedValueOnce(jsonResponse({ ...order, status: 'received', received_at: '2026-12-10T08:00:00Z' })));

    await replenishmentApi.create({
      pantry_id: 3,
      supplier_id: 7,
      expected_delivery_at: null,
      notes: null,
      items: [{ inventory_id: 12, requested_quantity: 10 }],
    });
    await replenishmentApi.update(21, { status: 'ordered' });
    await replenishmentApi.receive(21, {
      items: [{ item_id: 31, quantity: 10, expiry_date: '2027-01-30' }],
    });

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/admin/replenishment-orders'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          pantry_id: 3,
          supplier_id: 7,
          expected_delivery_at: null,
          notes: null,
          items: [{ inventory_id: 12, requested_quantity: 10 }],
        }),
      })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/admin/replenishment-orders/21'),
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'ordered' }) })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('/admin/replenishment-orders/21/receive'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          items: [{ item_id: 31, quantity: 10, expiry_date: '2027-01-30' }],
        }),
      })
    );
  });

  it('loads pantry-scoped recommendations using the backend response contract', async () => {
    const recommendation = {
      inventory_id: 12,
      pantry_id: 3,
      pantry_name: 'North Campus Pantry',
      product_id: 4,
      product_name: 'Campus Noodles',
      sellable_quantity: 1,
      reorder_level: 5,
      units_sold: 28,
      avg_daily_sales: 2,
      on_order: 3,
      suggested_quantity: 18,
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse([recommendation])));

    const result = await replenishmentApi.recommendations(3);

    expect(result).toEqual([recommendation]);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/replenishment/recommendations?pantry_id=3'),
      expect.any(Object)
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
