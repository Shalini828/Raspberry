import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PRODUCTS } from '@/data/mockData';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { ProductBundleDto } from '@/services/api/bundlesApi';
import { AdminProductsPage } from './AdminProductsPage';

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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AdminProductsPage bundle tab', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'admin',
      products: [{
        ...INITIAL_PRODUCTS[0],
        id: '4',
        name: 'Campus Noodles',
        isActive: true,
      }],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('loads bundle details from the backend and creates a bundle with its component products', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') return jsonResponse(bundle, 201);
      return jsonResponse({ items: [], total: 0, page: 1, page_size: 100 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminProductsPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Bundles' }));
    expect(await screen.findByText('No product bundles yet')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add New Bundle' })[0]);
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Bundle name'), { target: { value: 'Study Pack' } });
    fireEvent.change(within(dialog).getByLabelText('Bundle price'), { target: { value: '45.00' } });
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Product' }), { target: { value: '4' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create bundle' }));

    expect(await screen.findByText('Study Pack created.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) =>
      options?.method === 'POST' &&
      options.body === JSON.stringify({
        name: 'Study Pack',
        description: null,
        bundle_price: 45,
        start_at: null,
        end_at: null,
        items: [{ product_id: 4, quantity: 1 }],
      })
    )).toBe(true);
  });

  it('edits bundle fields through the documented update method and surfaces load errors', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'PATCH') return jsonResponse({ ...bundle, name: 'Updated Study Pack' });
      return jsonResponse({ items: [bundle], total: 1, page: 1, page_size: 100 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminProductsPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Bundles' }));
    expect(await screen.findByText('Study Pack')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Bundle name'), { target: { value: 'Updated Study Pack' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Study Pack updated.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) =>
      options?.method === 'PATCH' &&
      options.body === JSON.stringify({
        name: 'Updated Study Pack',
        description: 'Break-time combo',
        bundle_price: 45,
        start_at: null,
        end_at: null,
        items: [{ product_id: 4, quantity: 2 }],
      })
    )).toBe(true);
  });

  it('shows backend bundle-list errors and offers retry', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'Bundle service unavailable.' }, 503))
      .mockResolvedValueOnce(jsonResponse({ items: [], total: 0, page: 1, page_size: 100 })));
    render(<AdminProductsPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Bundles' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bundle service unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No product bundles yet')).toBeInTheDocument();
  });

  it('keeps the existing mock product-bundle catalogue available without API requests', () => {
    API_CONFIG.mode = 'mock';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    useAppStore.setState({
      products: [{
        ...INITIAL_PRODUCTS[0],
        id: 'mock-bundle',
        name: 'Mock Study Bundle',
        category: 'Student bundles',
        isBundle: true,
        bundleItems: ['Mock Noodles × 2'],
      }],
    });
    render(<AdminProductsPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Bundles' }));

    expect(screen.getByText('Mock Study Bundle')).toBeInTheDocument();
    expect(screen.getByText('Mock Noodles × 2')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hides admin-only product and bundle mutations from pantry managers', async () => {
    useAppStore.setState({ activeRole: 'pantry_manager' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ items: [], total: 0, page: 1, page_size: 100 })
    ));
    render(<AdminProductsPage />);

    expect(screen.queryByRole('button', { name: 'Add Product' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Campus Noodles' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hide Campus Noodles' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Bundles' }));
    await screen.findByText('No product bundles yet');
    expect(screen.queryByRole('button', { name: 'Add New Bundle' })).not.toBeInTheDocument();
  });
});
