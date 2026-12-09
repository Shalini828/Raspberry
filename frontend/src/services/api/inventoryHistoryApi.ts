import { api } from '@/services/apiClient';

export interface InventoryBatchDto {
  batch_id: number;
  inventory_id: number;
  quantity: number;
  expiry_date: string | null;
  received_at: string | null;
}

export interface StockMovementDto {
  transaction_id: number;
  inventory_id: number;
  user_id: number | null;
  transaction_type: string;
  quantity_change: number;
  reference: string | null;
  notes: string | null;
  created_at: string | null;
}

interface MovementPageDto {
  items: StockMovementDto[];
  total: number;
  page: number;
  page_size: number;
}

export const inventoryHistoryApi = {
  batches(inventoryId: number): Promise<InventoryBatchDto[]> {
    return api.get<InventoryBatchDto[]>(`/admin/inventory/${inventoryId}/batches`);
  },

  async movements(inventoryId: number): Promise<StockMovementDto[]> {
    const movements: StockMovementDto[] = [];
    let page = 1;
    let total = 0;
    do {
      const result = await api.get<MovementPageDto>(
        `/admin/inventory/${inventoryId}/movements?page=${page}&page_size=100`
      );
      movements.push(...result.items);
      total = result.total;
      page += 1;
      if (result.items.length === 0) break;
    } while (movements.length < total);
    return movements;
  },
};
