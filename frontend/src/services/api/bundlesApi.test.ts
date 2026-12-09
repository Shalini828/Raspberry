import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { BundleCreateInput, bundlesApi, ProductBundleDto } from './bundlesApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const bundle: ProductBundleDto = {
  bundle_id: 9,
  name: 'Study Pack',
  description: 'Break-time combo',
  bundle_price: '45.00',
  start_at: null,
  end_at: null,
  is_active: true,
  items: [{
    bundle_item_id: 12,
    product_id: 4,
    product_name: 'Campus Noodles',
    quantity: 2,
  }],
};

describe('bundles API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('loads all admin bundle pages using the backend response shape', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      ...bundle,
      bundle_id: index + 1,
    }));
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ items: firstPage, total: 101, page: 1, page_size: 100 }))
      .mockResolvedValueOnce(jsonResponse({
        items: [{ ...bundle, bundle_id: 101 }],
        total: 101,
        page: 2,
        page_size: 100,
      })));

    expect(await bundlesApi.list()).toHaveLength(101);
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/admin/bundles?page=1&page_size=100'), expect.any(Object));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/admin/bundles?page=2&page_size=100'), expect.any(Object));
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('uses the documented pantry availability, create, update and deactivate routes', async () => {
    const createInput: BundleCreateInput = {
      name: bundle.name,
      description: bundle.description,
      bundle_price: 45,
      start_at: null,
      end_at: null,
      items: [{ product_id: 4, quantity: 2 }],
    };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ items: [] }))
      .mockResolvedValueOnce(jsonResponse(bundle, 201))
      .mockResolvedValueOnce(jsonResponse({ ...bundle, is_active: false }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })));

    await bundlesApi.listForPantry(3);
    await bundlesApi.create(createInput);
    await bundlesApi.update(9, { items: [{ product_id: 4, quantity: 1 }] });
    await bundlesApi.deactivate(9);

    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/pantries/3/bundles'), expect.any(Object));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/admin/bundles'), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(createInput),
    }));
    expect(fetch).toHaveBeenNthCalledWith(3, expect.stringContaining('/admin/bundles/9'), expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ items: [{ product_id: 4, quantity: 1 }] }),
    }));
    expect(fetch).toHaveBeenNthCalledWith(4, expect.stringContaining('/admin/bundles/9'), expect.objectContaining({
      method: 'DELETE',
    }));
  });

  it('surfaces backend errors from bundle requests', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ detail: 'Bundle name is already in use.' }, 409)));
    await expect(bundlesApi.list()).rejects.toThrow('Bundle name is already in use.');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
