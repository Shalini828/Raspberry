import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { OrderViewDto, ordersApi, toOrder } from './ordersApi';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const orderView: OrderViewDto = {
  order_id: 57,
  status: 'cancelled',
  pantry_id: 3,
  pantry_name: 'North Campus Pantry',
  pantry_location: 'Block A',
  student_name: 'Maya Rao',
  enrollment_number: 'CU-057',
  receipt_number: 'RCPT-0057',
  subtotal: '100.00',
  discount_amount: '0',
  tax_amount: '5.00',
  total_amount: '105.00',
  item_count: 1,
  payment_status: 'refunded',
  payment_method: 'upi',
  transaction_id: 'SIM-57',
  created_at: '2026-12-09T08:00:00Z',
  reservation_expires_at: null,
  ready_at: null,
  collected_at: null,
  collected_by: null,
  collected_by_name: null,
  items: [{
    product_id: 8,
    product_name: 'Campus Noodles',
    quantity: 1,
    unit_price: '100.00',
    subtotal: '100.00',
  }],
};

describe('order cancellation API and mapping', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('uses the student-owned cancellation endpoint without a request body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(orderView)));

    await ordersApi.cancelStudent('57');

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/orders/57/cancel'),
      expect.objectContaining({ method: 'POST', body: undefined })
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('uses the staff cancellation endpoint without elevating the caller role', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(orderView)));

    await ordersApi.cancelStaff('57');

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/orders/57/cancel'),
      expect.objectContaining({ method: 'POST', body: undefined })
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('maps refunded and unpaid payment states separately and retains raw order status', () => {
    const refunded = toOrder(orderView);
    const unpaid = toOrder({ ...orderView, payment_status: 'unpaid', status: 'pending' });

    expect(refunded.paymentStatus).toBe('refunded');
    expect(refunded.collectionStatus).toBe('cancelled');
    expect(refunded.backendStatus).toBe('cancelled');
    expect(unpaid.paymentStatus).toBe('unpaid');
    expect(unpaid.backendStatus).toBe('pending');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
