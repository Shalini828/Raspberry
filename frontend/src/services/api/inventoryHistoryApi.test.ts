import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { inventoryHistoryApi } from './inventoryHistoryApi';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('inventory history API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('loads batches and every movement page with the documented fields', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse([{
        batch_id: 31,
        inventory_id: 12,
        quantity: 7,
        expiry_date: '2027-01-30T00:00:00Z',
        received_at: '2026-12-01T08:00:00Z',
      }]))
      .mockResolvedValueOnce(jsonResponse({
        items: [{
          transaction_id: 22,
          inventory_id: 12,
          user_id: 2,
          transaction_type: 'stock_in',
          quantity_change: 7,
          reference: 'Invoice 33',
          notes: null,
          created_at: '2026-12-01T08:00:00Z',
        }],
        total: 1,
        page: 1,
        page_size: 100,
      })));

    const batches = await inventoryHistoryApi.batches(12);
    const movements = await inventoryHistoryApi.movements(12);

    expect(batches[0]).toMatchObject({ batch_id: 31, quantity: 7 });
    expect(movements[0]).toMatchObject({ transaction_id: 22, transaction_type: 'stock_in', quantity_change: 7 });
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/admin/inventory/12/batches'), expect.any(Object));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/admin/inventory/12/movements?page=1&page_size=100'), expect.any(Object));
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
