import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { SupplierDto, suppliersApi } from './suppliersApi';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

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

describe('suppliers API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('loads all supplier pages using the backend pagination contract', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      ...supplier,
      supplier_id: supplier.supplier_id + index,
    }));
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ items: firstPage, total: 101, page: 1, page_size: 100 }))
      .mockResolvedValueOnce(jsonResponse({
        items: [{ ...supplier, supplier_id: 107 }],
        total: 101,
        page: 2,
        page_size: 100,
      })));

    expect(await suppliersApi.list()).toHaveLength(101);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/admin/suppliers?page=1&page_size=100'),
      expect.any(Object)
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/admin/suppliers?page=2&page_size=100'),
      expect.any(Object)
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('posts the documented supplier fields and patches supplier updates', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse(supplier))
      .mockResolvedValueOnce(jsonResponse({ ...supplier, name: 'Updated supplier', is_active: false })));

    await suppliersApi.create({
      name: supplier.name,
      contact_person: supplier.contact_person,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address,
    });
    await suppliersApi.update(7, { name: 'Updated supplier', is_active: false });

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/admin/suppliers'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: supplier.name,
          contact_person: supplier.contact_person,
          email: supplier.email,
          phone: supplier.phone,
          address: supplier.address,
        }),
      })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/admin/suppliers/7'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ name: 'Updated supplier', is_active: false }),
      })
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
