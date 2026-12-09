import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { analyticsApi } from './analyticsApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('analytics API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('analytics-session');
  });

  it('loads daily sales and pantry sales with ISO date filters', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse([{ date: '2026-12-01', total_paid_sales: '150.00', paid_orders: 3 }]))
      .mockResolvedValueOnce(jsonResponse([{
        pantry_id: 3,
        pantry_name: 'North Campus Pantry',
        total_paid_sales: '150.00',
        paid_orders: 3,
        average_order_value: '50.00',
      }])));

    const filter = { start_date: '2026-12-01', end_date: '2026-12-07' };
    expect(await analyticsApi.dailySales(filter)).toMatchObject([{ paid_orders: 3 }]);
    expect(await analyticsApi.salesByPantry(filter)).toMatchObject([{ pantry_id: 3, average_order_value: '50.00' }]);
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/admin/analytics/sales/daily?start_date=2026-12-01&end_date=2026-12-07'), expect.any(Object));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/admin/analytics/sales/by-pantry?start_date=2026-12-01&end_date=2026-12-07'), expect.any(Object));
  });

  it('passes only documented top product filters and preserves returned sales values', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([{
      product_id: 4,
      product_name: 'Campus Noodles',
      total_quantity_sold: 8,
      gross_item_sales: '240.00',
    }])));

    const result = await analyticsApi.topProducts({
      start_date: '2026-12-01',
      end_date: '2026-12-07',
      pantry_id: 3,
      limit: 10,
    });

    expect(result[0]).toMatchObject({ total_quantity_sold: 8, gross_item_sales: '240.00' });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/analytics/products/top?start_date=2026-12-01&end_date=2026-12-07&pantry_id=3&limit=10'),
      expect.any(Object)
    );
  });

  it('loads paginated near-expiry items with batch and expiry fields', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      items: [{
        product_id: 4,
        product_name: 'Campus Noodles',
        pantry_id: 3,
        pantry_name: 'North Campus Pantry',
        batch_id: 31,
        recorded_batch_quantity: 7,
        expiry_date: '2026-12-15T00:00:00+05:30',
        days_remaining: 6,
      }],
      total: 1,
      page: 2,
      page_size: 25,
    })));

    const result = await analyticsApi.nearExpiry(2, 25);
    expect(result.items[0]).toMatchObject({ batch_id: 31, recorded_batch_quantity: 7 });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/admin/analytics/inventory/near-expiry?page=2&page_size=25'), expect.any(Object));
  });

  it('loads the separate expired batch and recorded waste sections', async () => {
    const report = {
      expired_batches: [{
        batch_id: 30,
        product_id: 4,
        product_name: 'Campus Noodles',
        pantry_id: 3,
        pantry_name: 'North Campus Pantry',
        recorded_batch_quantity: 2,
        expiry_date: '2026-12-01T00:00:00+05:30',
      }],
      expired_batch_total: 1,
      wastage_transactions: [{
        transaction_id: 20,
        product_id: 4,
        product_name: 'Campus Noodles',
        pantry_id: 3,
        pantry_name: 'North Campus Pantry',
        quantity: 1,
        waste_type: 'damage',
        wastage_date: null,
        reason: 'Damaged packaging',
      }],
      wastage_transaction_total: 1,
      page: 1,
      page_size: 50,
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(report)));

    expect(await analyticsApi.waste()).toEqual(report);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/admin/analytics/inventory/waste?page=1&page_size=50'), expect.any(Object));
  });

  it('loads offer attribution limitations and supplementary verification counts', async () => {
    const usage = {
      items: [{ offer_id: 5, offer_name: 'Campus Offer', uses: null, discount_amount: null }],
      total: 1,
      limitation: 'Orders do not record offer usage.',
    };
    const stats = {
      total_registered_students: 12,
      email_verified_students: 8,
      unverified_students: 4,
      pending_supplementary_reviews: 2,
      approved_supplementary_documents: 6,
      rejected_supplementary_documents: 1,
    };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse(usage))
      .mockResolvedValueOnce(jsonResponse(stats)));

    expect(await analyticsApi.offerUsage()).toEqual(usage);
    expect(await analyticsApi.verifications()).toEqual(stats);
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/admin/analytics/offers/usage'), expect.any(Object));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/admin/analytics/verifications'), expect.any(Object));
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer analytics-session');
  });

  it('surfaces backend errors without mock-shaped fallback data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ detail: 'No university analytics access is assigned to this admin' }, 403)));
    await expect(analyticsApi.dailySales()).rejects.toThrow('No university analytics access is assigned to this admin');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
