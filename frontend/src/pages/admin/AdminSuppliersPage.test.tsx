import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { INITIAL_PANTRIES } from '@/data/mockData';
import { AdminSuppliersPage } from './AdminSuppliersPage';
import { SupplierDto } from '@/services/api/suppliersApi';
import { ReplenishmentOrderDetailDto } from '@/services/api/replenishmentApi';

const supplier: SupplierDto = {
  supplier_id: 7,
  name: 'Campus Wholesale',
  contact_person: 'Riya Shah',
  email: 'orders@wholesale.example',
  phone: '+911234567890',
  address: 'Campus road',
  is_active: true,
  created_at: '2026-12-09T08:00:00Z',
};

let currentOrder: ReplenishmentOrderDetailDto;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function orderFixture(): ReplenishmentOrderDetailDto {
  return {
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
}

function setupApiFetch() {
  let currentSupplier: SupplierDto | null = null;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = String(input);
    const method = options?.method ?? 'GET';
    if (url.includes('/admin/suppliers') && method === 'GET') {
      return jsonResponse({
        items: currentSupplier ? [currentSupplier] : [],
        total: currentSupplier ? 1 : 0,
        page: 1,
        page_size: 100,
      });
    }
    if (url.endsWith('/admin/suppliers') && method === 'POST') {
      const body = JSON.parse(String(options?.body)) as Omit<SupplierDto, 'supplier_id' | 'is_active' | 'created_at'>;
      currentSupplier = { ...supplier, ...body };
      return jsonResponse(currentSupplier, 201);
    }
    if (url.endsWith('/admin/suppliers/7') && method === 'PATCH') {
      const body = JSON.parse(String(options?.body)) as Partial<SupplierDto>;
      currentSupplier = { ...(currentSupplier ?? supplier), ...body };
      return jsonResponse(currentSupplier);
    }
    if (url.includes('/admin/replenishment-orders?page=')) {
      return jsonResponse({
        items: currentOrder ? [{ ...currentOrder, items: undefined }] : [],
        total: currentOrder ? 1 : 0,
        page: 1,
        page_size: 100,
      });
    }
    if (url.endsWith('/admin/replenishment-orders/21') && method === 'GET') {
      return jsonResponse(currentOrder);
    }
    if (url.endsWith('/admin/replenishment-orders/21/receive') && method === 'POST') {
      currentOrder = {
        ...currentOrder,
        status: 'received',
        received_at: '2026-12-10T08:00:00Z',
        items: currentOrder.items.map((item) => ({
          ...item,
          received_quantity: item.requested_quantity,
        })),
      };
      return jsonResponse(currentOrder);
    }
    return jsonResponse({ detail: `Unexpected request ${method} ${url}` }, 500);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('AdminSuppliersPage', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    currentOrder = orderFixture();
    useAppStore.setState({
      activeRole: 'admin',
      adminAccount: {
        id: 'admin-1',
        name: 'Campus Admin',
        email: 'admin@example.test',
        title: 'Operations',
      },
      pantries: INITIAL_PANTRIES.map((pantry, index) => ({
        ...pantry,
        id: index === 0 ? '3' : pantry.id,
      })),
      inventory: [],
      products: [],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('creates and edits suppliers through the supplier form', async () => {
    const fetchMock = setupApiFetch();
    render(<AdminSuppliersPage />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Add supplier' })[0]);
    const addDialog = screen.getByRole('dialog');
    fireEvent.change(screen.getByLabelText('Supplier name'), { target: { value: 'New Campus Supply' } });
    fireEvent.change(screen.getByLabelText('Email (optional)'), { target: { value: 'supply@example.test' } });
    fireEvent.click(within(addDialog).getByRole('button', { name: 'Add supplier' }));

    expect(await screen.findAllByText('New Campus Supply')).toHaveLength(2);
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Edit supplier' })[0]);
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(screen.getByLabelText('Supplier name'), { target: { value: 'Updated Campus Supply' } });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findAllByText('Updated Campus Supply')).toHaveLength(2);
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'PATCH')).toBe(true);
  });

  it('shows loading and backend error states for supplier loading', async () => {
    let resolveSupplierList!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes('/admin/suppliers')) {
        return new Promise<Response>((resolve) => {
          resolveSupplierList = resolve;
        });
      }
      if (String(input).includes('/admin/replenishment-orders')) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, page_size: 100 }));
      }
      return Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, page_size: 100 }));
    }));
    render(<AdminSuppliersPage />);
    expect(screen.getByText('Loading suppliers…')).toBeInTheDocument();

    await act(async () => {
      resolveSupplierList(jsonResponse({ detail: 'Supplier directory unavailable.' }, 503));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Supplier directory unavailable.');
    expect(within(screen.getByRole('tabpanel', { name: 'Suppliers' }))
      .getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('lists replenishment details and records received quantities', async () => {
    const fetchMock = setupApiFetch();
    render(<AdminSuppliersPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Restock orders' }));
    expect(await screen.findAllByText(/Campus Noodles: 10 requested · 0 received/)).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Receive delivery' })[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save received quantities' }));

    expect(await screen.findByText(/Replenishment order 21 has been received/)).toBeInTheDocument();
    expect(await screen.findAllByText(/Campus Noodles: 10 requested · 10 received/)).toHaveLength(2);
    expect(fetchMock.mock.calls.some(([url, options]) =>
      String(url).endsWith('/admin/replenishment-orders/21/receive') &&
      options?.body === JSON.stringify({ items: [{ item_id: 31, quantity: 10 }] })
    )).toBe(true);
  });
});
