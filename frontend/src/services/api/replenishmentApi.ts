import { api } from '@/services/apiClient';

export type ReplenishmentStatus =
  | 'requested'
  | 'approved'
  | 'ordered'
  | 'partially_received'
  | 'received'
  | 'cancelled';

export interface ReplenishmentItemDto {
  item_id: number;
  inventory_id: number;
  product_id: number;
  product_name: string;
  requested_quantity: number;
  received_quantity: number;
}

export interface ReplenishmentOrderDto {
  replenishment_id: number;
  pantry_id: number;
  supplier_id: number;
  requested_by: number;
  status: ReplenishmentStatus;
  expected_delivery_at: string | null;
  received_at: string | null;
  notes: string | null;
  created_at: string | null;
}

export interface ReplenishmentOrderDetailDto extends ReplenishmentOrderDto {
  items: ReplenishmentItemDto[];
}

interface ReplenishmentPageDto {
  items: ReplenishmentOrderDto[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReplenishmentOrderCreateInput {
  pantry_id: number;
  supplier_id: number;
  expected_delivery_at?: string | null;
  notes?: string | null;
  items: { inventory_id: number; requested_quantity: number }[];
}

export interface ReplenishmentOrderUpdateInput {
  status?: 'approved' | 'ordered' | 'cancelled';
  expected_delivery_at?: string | null;
  notes?: string | null;
}

export interface ReceiveReplenishmentInput {
  items: { item_id: number; quantity: number; expiry_date?: string | null }[];
}

export interface ReplenishmentRecommendationDto {
  inventory_id: number;
  pantry_id: number;
  pantry_name: string;
  product_id: number;
  product_name: string;
  sellable_quantity: number;
  reorder_level: number;
  units_sold: number;
  avg_daily_sales: number;
  on_order: number;
  suggested_quantity: number;
}

export const replenishmentApi = {
  recommendations(pantryId?: number): Promise<ReplenishmentRecommendationDto[]> {
    const query = pantryId === undefined ? '' : `?pantry_id=${pantryId}`;
    return api.get<ReplenishmentRecommendationDto[]>(
      `/admin/replenishment/recommendations${query}`
    );
  },

  async list(): Promise<ReplenishmentOrderDto[]> {
    const orders: ReplenishmentOrderDto[] = [];
    let page = 1;
    let total = 0;
    do {
      const result = await api.get<ReplenishmentPageDto>(
        `/admin/replenishment-orders?page=${page}&page_size=100`
      );
      orders.push(...result.items);
      total = result.total;
      page += 1;
      if (result.items.length === 0) break;
    } while (orders.length < total);
    return orders;
  },

  detail(replenishmentId: number): Promise<ReplenishmentOrderDetailDto> {
    return api.get<ReplenishmentOrderDetailDto>(`/admin/replenishment-orders/${replenishmentId}`);
  },

  create(input: ReplenishmentOrderCreateInput): Promise<ReplenishmentOrderDetailDto> {
    return api.post<ReplenishmentOrderDetailDto>('/admin/replenishment-orders', input);
  },

  update(
    replenishmentId: number,
    input: ReplenishmentOrderUpdateInput
  ): Promise<ReplenishmentOrderDetailDto> {
    return api.patch<ReplenishmentOrderDetailDto>(
      `/admin/replenishment-orders/${replenishmentId}`,
      input
    );
  },

  receive(
    replenishmentId: number,
    input: ReceiveReplenishmentInput
  ): Promise<ReplenishmentOrderDetailDto> {
    return api.post<ReplenishmentOrderDetailDto>(
      `/admin/replenishment-orders/${replenishmentId}/receive`,
      input
    );
  },
};
