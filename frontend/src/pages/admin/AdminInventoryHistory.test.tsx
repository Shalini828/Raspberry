import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PANTRIES, INITIAL_PRODUCTS } from '@/data/mockData';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminInventoryPage } from './AdminInventoryPage';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('inventory history action', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'admin',
      pantries: [{ ...INITIAL_PANTRIES[0], id: '3', name: 'North Campus Pantry' }],
      products: [{ ...INITIAL_PRODUCTS[0], id: '4', name: 'Campus Noodles' }],
      inventory: [{
        id: '12',
        pantryId: '3',
        productId: '4',
        availableQty: 4,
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

  it('opens the accessible history panel from the responsive inventory row action', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/admin/replenishment/recommendations')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith('/batches')) return Promise.resolve(jsonResponse([]));
      return Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, page_size: 100 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminInventoryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Stock history' }));
    const dialog = await screen.findByRole('dialog', { name: 'Stock history: Campus Noodles' });
    expect(within(dialog).getByText('North Campus Pantry')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
