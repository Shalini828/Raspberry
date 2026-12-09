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
    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') return jsonResponse(createdOrder, 201);
      if (String(input).includes('/admin/replenishment/recommendations')) return jsonResponse([]);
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

  it('displays backend recommendations and prefills the suggested order quantity', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') return jsonResponse(createdOrder, 201);
      if (String(input).includes('/admin/replenishment/recommendations')) {
        return jsonResponse([recommendation]);
      }
      return jsonResponse({ items: [supplier], total: 1, page: 1, page_size: 100 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminInventoryPage />);

    expect(await screen.findByText('Suggested quantity: 18')).toBeInTheDocument();
    expect(screen.getByText(/1 in stock.*threshold 5/)).toBeInTheDocument();
    expect(screen.getByText(/28\s+sold in 14 days.*2 average\/day.*3 already on order/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create restock order' }));
    const orderDialog = await screen.findByRole('dialog');
    expect(await within(orderDialog).findByLabelText('Requested quantity')).toHaveValue(18);

    fireEvent.change(within(orderDialog).getByRole('combobox', { name: 'Supplier' }), { target: { value: '7' } });
    fireEvent.click(within(orderDialog).getByRole('button', { name: 'Create order' }));
    await screen.findByText('Restock order 21 created.');

    const createCall = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST');
    expect(JSON.parse(String(createCall?.[1]?.body)).items).toEqual([
      { inventory_id: 12, requested_quantity: 18 },
    ]);
  });

  it('reports recommendation API failures without substituting mock suggestions', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ detail: 'Recommendations unavailable' }, 503)));
    render(<AdminInventoryPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Recommendations unavailable');
    expect(screen.queryByText('Suggested quantity: 18')).not.toBeInTheDocument();
  });

  it('uses the documented minimum target in mock mode without pretending sales data exists', () => {
    API_CONFIG.mode = 'mock';
    useAppStore.setState({
      inventory: [{
        id: '12',
        pantryId: '3',
        productId: '4',
        availableQty: 1,
        reservedQty: 0,
        reorderThreshold: 5,
        expiryDate: '2099-01-30',
      }],
    });
    render(<AdminInventoryPage />);

    expect(screen.getByText('Demo suggestions use twice the reorder threshold as a minimum target; sales history and open orders are unavailable in mock mode.')).toBeInTheDocument();
    expect(screen.getByText('Suggested quantity: 9')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create restock order' })).not.toBeInTheDocument();
  });
});
