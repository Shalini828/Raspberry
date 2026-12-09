import { api } from '@/services/apiClient';

export interface AnalyticsDateFilter {
  start_date?: string;
  end_date?: string;
}

export interface DailySalesDto {
  date: string;
  total_paid_sales: string;
  paid_orders: number;
}

export interface PantrySalesDto {
  pantry_id: number;
  pantry_name: string;
  total_paid_sales: string;
  paid_orders: number;
  average_order_value: string;
}

export interface ProductSalesDto {
  product_id: number;
  product_name: string;
  total_quantity_sold: number;
  gross_item_sales: string;
}

export interface NearExpiryItemDto {
  product_id: number;
  product_name: string;
  pantry_id: number;
  pantry_name: string;
  batch_id: number;
  recorded_batch_quantity: number;
  expiry_date: string;
  days_remaining: number;
}

export interface WasteTransactionDto {
  transaction_id: number;
  product_id: number;
  product_name: string;
  pantry_id: number;
  pantry_name: string;
  quantity: number;
  waste_type: string;
  wastage_date: string | null;
  reason: string | null;
}

export interface ExpiredBatchDto {
  batch_id: number;
  product_id: number;
  product_name: string;
  pantry_id: number;
  pantry_name: string;
  recorded_batch_quantity: number;
  expiry_date: string;
}

export interface WasteReportDto {
  expired_batches: ExpiredBatchDto[];
  expired_batch_total: number;
  wastage_transactions: WasteTransactionDto[];
  wastage_transaction_total: number;
  page: number;
  page_size: number;
}

export interface OfferUsageDto {
  offer_id: number;
  offer_name: string;
  uses: number | null;
  discount_amount: string | null;
}

export interface OfferUsageReportDto {
  items: OfferUsageDto[];
  total: number;
  limitation: string | null;
}

export interface VerificationStatsDto {
  total_registered_students: number;
  email_verified_students: number;
  unverified_students: number;
  pending_supplementary_reviews: number;
  approved_supplementary_documents: number;
  rejected_supplementary_documents: number;
}

export interface InventoryAnalyticsPageDto<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface TopProductsFilter extends AnalyticsDateFilter {
  pantry_id?: number;
  limit?: number;
}

function dateQuery(filters: AnalyticsDateFilter = {}): string {
  const params = new URLSearchParams();
  if (filters.start_date) params.set('start_date', filters.start_date);
  if (filters.end_date) params.set('end_date', filters.end_date);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const analyticsApi = {
  dailySales(filters: AnalyticsDateFilter = {}): Promise<DailySalesDto[]> {
    return api.get<DailySalesDto[]>(`/admin/analytics/sales/daily${dateQuery(filters)}`);
  },

  salesByPantry(filters: AnalyticsDateFilter = {}): Promise<PantrySalesDto[]> {
    return api.get<PantrySalesDto[]>(`/admin/analytics/sales/by-pantry${dateQuery(filters)}`);
  },

  topProducts(filters: TopProductsFilter = {}): Promise<ProductSalesDto[]> {
    const params = new URLSearchParams();
    if (filters.start_date) params.set('start_date', filters.start_date);
    if (filters.end_date) params.set('end_date', filters.end_date);
    if (filters.pantry_id !== undefined) params.set('pantry_id', String(filters.pantry_id));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    const query = params.toString();
    return api.get<ProductSalesDto[]>(`/admin/analytics/products/top${query ? `?${query}` : ''}`);
  },

  nearExpiry(page = 1, pageSize = 50): Promise<InventoryAnalyticsPageDto<NearExpiryItemDto>> {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    return api.get<InventoryAnalyticsPageDto<NearExpiryItemDto>>(
      `/admin/analytics/inventory/near-expiry?${params}`
    );
  },

  waste(page = 1, pageSize = 50): Promise<WasteReportDto> {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    return api.get<WasteReportDto>(`/admin/analytics/inventory/waste?${params}`);
  },

  offerUsage(): Promise<OfferUsageReportDto> {
    return api.get<OfferUsageReportDto>('/admin/analytics/offers/usage');
  },

  verifications(): Promise<VerificationStatsDto> {
    return api.get<VerificationStatsDto>('/admin/analytics/verifications');
  },
};
