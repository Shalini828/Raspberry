import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PANTRIES, INITIAL_PRODUCTS } from '@/data/mockData';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminInventoryPage } from './AdminInventoryPage';
import { SupplierDto } from '@/services/api/suppliersApi';
import { ReplenishmentOrderDetailDto } from '@/services/api/replenishmentApi';

const supplier: SupplierDto = {
  supplier_id: 7,
  name: 'Campus Wholesale',
  contact_person: null,
  email: 'orders@wholesale.example',
  phone: null,
  address: null,
  is_active: true,
  created_at: null,
};

const createdOrder: ReplenishmentOrderDetailDto = {
  replenishment_id: 21,
  pantry_id: 3,
  supplier_id: 7,
  requested_by: 2,
  status: 'requested',
  expected_delivery_at: null,
  received_at: null,
  notes: null,
  created_at: '2026-12-09T08:00:00Z',
  items: [{
    item_id: 31,
    inventory_id: 12,
    product_id: 4,
    product_name: 'Campus Noodles',
    requested_quantity: 18,
    received_quantity: 0,
  }],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('low-stock restock action', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'admin',
      pantries: [{
        ...INITIAL_PANTRIES[0],
        id: '3',
        name: 'North Campus Pantry',
      }],
      products: [{
        ...INITIAL_PRODUCTS[0],
        id: '4',
        name: 'Campus Noodles',
      }],
      inventory: [{
        id: '12',
        pantryId: '3',
        productId: '4',
        availableQty: 1,
        reservedQty: 0,
        reorderThreshold: 5,
        expiryDate: '2027-01-30',
      }],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('prefills the alert product and creates only after supplier and quantity confirmation', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') return jsonResponse(createdOrder, 201);
      return jsonResponse({ items: [supplier], total: 1, page: 1, page_size: 100 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminInventoryPage />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Order Restock' })[0]);
    const orderDialog = await screen.findByRole('dialog');
    expect(within(orderDialog).getByText('North Campus Pantry')).toBeInTheDocument();
    expect(within(orderDialog).getByText('1 available · reorder threshold 5')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);

    fireEvent.change(within(orderDialog).getByRole('combobox', { name: 'Supplier' }), { target: { value: '7' } });
    fireEvent.change(within(orderDialog).getByLabelText('Requested quantity'), { target: { value: '18' } });
    fireEvent.click(within(orderDialog).getByRole('button', { name: 'Create order' }));

    expect(await screen.findByText('Restock order 21 created.')).toHaveAttribute('role', 'status');
    const createCall = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST');
    expect(createCall).toBeDefined();
    expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({
      pantry_id: 3,
      supplier_id: 7,
      expected_delivery_at: null,
      notes: null,
      items: [{ inventory_id: 12, requested_quantity: 18 }],
    });
  });
});
