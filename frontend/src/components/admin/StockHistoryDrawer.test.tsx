import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { StockHistoryDrawer } from './StockHistoryDrawer';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const batches = [{
  batch_id: 31,
  inventory_id: 12,
  quantity: 7,
  expiry_date: '2027-01-30T00:00:00Z',
  received_at: '2026-12-01T08:00:00Z',
}];

const movements = {
  items: [{
    transaction_id: 22,
    inventory_id: 12,
    user_id: 2,
    transaction_type: 'stock_in',
    quantity_change: 7,
    reference: 'Invoice 33',
    notes: 'Opening delivery',
    created_at: '2026-12-01T08:00:00Z',
  }],
  total: 1,
  page: 1,
  page_size: 100,
};

describe('StockHistoryDrawer', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('shows loading, batch and stock movement details accessibly', async () => {
    let resolveBatches!: (response: Response) => void;
    let resolveMovements!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      if (String(input).endsWith('/batches')) {
        return new Promise<Response>((resolve) => { resolveBatches = resolve; });
      }
      return new Promise<Response>((resolve) => { resolveMovements = resolve; });
    }));
    render(
      <StockHistoryDrawer
        isOpen
        inventoryId="12"
        productName="Campus Noodles"
        pantryName="North Campus Pantry"
        onClose={() => undefined}
      />
    );

    expect(screen.getByRole('dialog', { name: 'Stock history: Campus Noodles' })).toBeInTheDocument();
    expect(screen.getByText('Loading inventory batches...')).toBeInTheDocument();
    expect(screen.getByText('Loading stock movements...')).toBeInTheDocument();
    await act(async () => {
      resolveBatches(jsonResponse(batches));
      resolveMovements(jsonResponse(movements));
    });

    expect(await screen.findByText('Batch #31')).toBeInTheDocument();
    expect(screen.getByText('7 units')).toBeInTheDocument();
    expect(screen.getByText('stock in')).toBeInTheDocument();
    expect(screen.getByText('+7')).toBeInTheDocument();
    expect(screen.getByText('Reference: Invoice 33')).toBeInTheDocument();
    expect(screen.getByText('Opening delivery')).toBeInTheDocument();
  });

  it('shows empty states and refetches history when reopened', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => (
      String(input).endsWith('/batches')
        ? Promise.resolve(jsonResponse([]))
        : Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, page_size: 100 }))
    ));
    vi.stubGlobal('fetch', fetchMock);
    const props = {
      inventoryId: '12',
      productName: 'Campus Noodles',
      pantryName: 'North Campus Pantry',
      onClose: vi.fn(),
    };
    const { rerender } = render(<StockHistoryDrawer {...props} isOpen />);

    expect(await screen.findByText('No inventory batches')).toBeInTheDocument();
    expect(screen.getByText('No stock movements')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    rerender(<StockHistoryDrawer {...props} isOpen={false} />);
    rerender(<StockHistoryDrawer {...props} isOpen />);

    expect(await screen.findByText('No inventory batches')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('renders independent backend errors for batch and movement history', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(
      jsonResponse({ detail: 'Stock history unavailable.' }, 503)
    )));
    render(
      <StockHistoryDrawer
        isOpen
        inventoryId="12"
        productName="Campus Noodles"
        pantryName="North Campus Pantry"
        onClose={() => undefined}
      />
    );

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    expect(screen.getAllByText('Stock history unavailable.')).toHaveLength(2);
  });
});
