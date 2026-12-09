import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminAnalyticsPage } from './AdminAnalyticsPage';

const daily = [{ date: '2026-12-01', total_paid_sales: '150.00', paid_orders: 3 }];
const pantrySales = [{
  pantry_id: 3,
  pantry_name: 'North Campus Pantry',
  total_paid_sales: '150.00',
  paid_orders: 3,
  average_order_value: '50.00',
}];
const topProducts = [{
  product_id: 4,
  product_name: 'Campus Noodles',
  total_quantity_sold: 8,
  gross_item_sales: '240.00',
}];
const nearExpiry = {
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
  page: 1,
  page_size: 50,
};
const wasteReport = {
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
const offerUsage = {
  items: [{ offer_id: 5, offer_name: 'Campus Offer', uses: null, discount_amount: null }],
  total: 1,
  limitation: 'Orders do not record an offer redemption or offer ID; usage counts and discount attribution are unavailable.',
};
const verificationStats = {
  total_registered_students: 12,
  email_verified_students: 8,
  unverified_students: 4,
  pending_supplementary_reviews: 2,
  approved_supplementary_documents: 6,
  rejected_supplementary_documents: 1,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function responseFor(url: string): unknown {
  if (url.includes('/sales/daily')) return daily;
  if (url.includes('/sales/by-pantry')) return pantrySales;
  if (url.includes('/products/top')) return topProducts;
  if (url.includes('/inventory/near-expiry')) return nearExpiry;
  if (url.includes('/inventory/waste')) return wasteReport;
  if (url.includes('/offers/usage')) return offerUsage;
  if (url.includes('/verifications')) return verificationStats;
  throw new Error(`Unexpected analytics request: ${url}`);
}

describe('AdminAnalyticsPage', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    vi.stubGlobal('ResizeObserver', class {
      private callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }

      observe(target: Element) {
        this.callback([{
          target,
          contentRect: { width: 800, height: 288 },
        } as ResizeObserverEntry], this as ResizeObserver);
      }

      unobserve() {}
      disconnect() {}
    });
    useAppStore.setState({
      activeRole: 'admin',
      pantries: [{
        id: '3',
        code: 'NORTH',
        name: 'North Campus Pantry',
        universityId: '1',
        location: 'North campus',
        operatingHours: '08:00–20:00',
        status: 'open',
        attendantName: 'Staff',
        distanceLabel: '',
        qrValue: '',
      }],
      orders: [],
      products: [],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('renders actual backend data for all seven analytics sections', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => Promise.resolve(jsonResponse(responseFor(String(input)))));
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminAnalyticsPage />);

    expect(await screen.findByText('Returned-period total: ₹150')).toBeInTheDocument();
    expect(screen.getAllByText('North Campus Pantry').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Campus Noodles').length).toBeGreaterThan(0);
    const nearExpiryCard = screen.getByText('Near-expiry inventory').closest('.rounded-card');
    expect(nearExpiryCard).not.toBeNull();
    expect(within(nearExpiryCard as HTMLElement).getByText('7')).toBeInTheDocument();
    expect(screen.getByText('Expired batches (1)')).toBeInTheDocument();
    expect(screen.getByText('Recorded waste transactions (1)')).toBeInTheDocument();
    expect(screen.getByText('Campus Offer')).toBeInTheDocument();
    expect(screen.getByText('Orders do not record an offer redemption or offer ID; usage counts and discount attribution are unavailable.')).toBeInTheDocument();
    expect(screen.getByText('Pending supplementary reviews')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(expect.arrayContaining([
      expect.stringContaining('/admin/analytics/sales/daily'),
      expect.stringContaining('/admin/analytics/sales/by-pantry'),
      expect.stringContaining('/admin/analytics/products/top'),
      expect.stringContaining('/admin/analytics/inventory/near-expiry'),
      expect.stringContaining('/admin/analytics/inventory/waste'),
      expect.stringContaining('/admin/analytics/offers/usage'),
      expect.stringContaining('/admin/analytics/verifications'),
    ]));
  });

  it('keeps successful sections visible when one analytics endpoint fails', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/inventory/near-expiry')) {
        return Promise.resolve(jsonResponse({ detail: 'Inventory report is unavailable.' }, 503));
      }
      return Promise.resolve(jsonResponse(responseFor(url)));
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminAnalyticsPage />);

    expect(await screen.findByText('Returned-period total: ₹150')).toBeInTheDocument();
    const nearExpiryCard = screen.getByText('Near-expiry inventory').closest('.rounded-card');
    expect(nearExpiryCard).not.toBeNull();
    expect(within(nearExpiryCard as HTMLElement).getByRole('alert')).toHaveTextContent('Inventory report is unavailable.');
    expect(screen.getByText('Campus Offer')).toBeInTheDocument();
    expect(screen.queryByText('Mock baseline + live order trend')).not.toBeInTheDocument();
  });

  it('shows loading and empty states based on the endpoint responses', async () => {
    let resolveDaily!: (response: Response) => void;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/sales/daily')) return new Promise<Response>((resolve) => { resolveDaily = resolve; });
      if (url.includes('/inventory/near-expiry')) return Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, page_size: 50 }));
      if (url.includes('/inventory/waste')) return Promise.resolve(jsonResponse({
        expired_batches: [], expired_batch_total: 0, wastage_transactions: [], wastage_transaction_total: 0, page: 1, page_size: 50,
      }));
      if (url.includes('/sales/by-pantry') || url.includes('/products/top')) return Promise.resolve(jsonResponse([]));
      if (url.includes('/offers/usage')) return Promise.resolve(jsonResponse({ items: [], total: 0, limitation: 'No redemptions recorded.' }));
      return Promise.resolve(jsonResponse(verificationStats));
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminAnalyticsPage />);

    expect(screen.getAllByText('Loading analytics...').length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getAllByText('No analytics data')).toHaveLength(5));
    await waitFor(() => expect(resolveDaily).toBeTypeOf('function'));
    resolveDaily(jsonResponse([]));
    await waitFor(() => expect(screen.getAllByText('No analytics data')).toHaveLength(6));
  });

  it('applies supported date and top-product pantry filters to the correct endpoints', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => Promise.resolve(jsonResponse(responseFor(String(input)))));
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminAnalyticsPage />);
    expect(await screen.findByText('Returned-period total: ₹150')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-07' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply sales filters' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) =>
      String(url).includes('/sales/daily?start_date=2026-12-01&end_date=2026-12-07')
    )).toBe(true));

    fireEvent.change(screen.getByRole('combobox', { name: 'Top products pantry filter' }), { target: { value: '3' } });
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) =>
      String(url).includes('/products/top?start_date=2026-12-01&end_date=2026-12-07&pantry_id=3&limit=20')
    )).toBe(true));
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/inventory/near-expiry?start_date='))).toBe(false);
  });

  it('preserves the prior mock analytics experience without requesting API data', () => {
    API_CONFIG.mode = 'mock';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminAnalyticsPage />);

    expect(screen.getByText('Mock baseline + live order trend')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monthly (6 Months)' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
