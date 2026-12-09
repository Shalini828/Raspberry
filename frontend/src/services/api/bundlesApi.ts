import { api } from '@/services/apiClient';

export interface BundleItemDto {
  bundle_item_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
}

export interface ProductBundleDto {
  bundle_id: number;
  name: string;
  description: string | null;
  bundle_price: string;
  start_at: string | null;
  end_at: string | null;
  is_active: boolean;
  items: BundleItemDto[];
}

export interface BundleAvailabilityDto {
  bundle_id: number;
  name: string;
  description: string | null;
  bundle_price: string;
  regular_price: string | null;
  savings: string | null;
  items: {
    product_id: number;
    product_name: string;
    quantity: number;
    sellable_quantity: number;
    in_stock: boolean;
  }[];
  available_quantity: number;
  purchasable: boolean;
}

interface BundlePageDto {
  items: ProductBundleDto[];
  total: number;
  page: number;
  page_size: number;
}

interface BundleAvailabilityListDto {
  items: BundleAvailabilityDto[];
}

export interface BundleItemInput {
  product_id: number;
  quantity: number;
}

export interface BundleCreateInput {
  name: string;
  description: string | null;
  bundle_price: number;
  start_at: string | null;
  end_at: string | null;
  items: BundleItemInput[];
}

export interface BundleUpdateInput {
  name?: string;
  description?: string | null;
  bundle_price?: number;
  start_at?: string | null;
  end_at?: string | null;
  is_active?: boolean;
  items?: BundleItemInput[];
}

export const bundlesApi = {
  async list(): Promise<ProductBundleDto[]> {
    const bundles: ProductBundleDto[] = [];
    let page = 1;
    let total = 0;
    do {
      const result = await api.get<BundlePageDto>(`/admin/bundles?page=${page}&page_size=100`);
      bundles.push(...result.items);
      total = result.total;
      page += 1;
      if (result.items.length === 0) break;
    } while (bundles.length < total);
    return bundles;
  },

  listForPantry(pantryId: number): Promise<BundleAvailabilityListDto> {
    return api.get<BundleAvailabilityListDto>(`/pantries/${pantryId}/bundles`);
  },

  create(input: BundleCreateInput): Promise<ProductBundleDto> {
    return api.post<ProductBundleDto>('/admin/bundles', input);
  },

  update(bundleId: number, input: BundleUpdateInput): Promise<ProductBundleDto> {
    return api.patch<ProductBundleDto>(`/admin/bundles/${bundleId}`, input);
  },

  deactivate(bundleId: number): Promise<void> {
    return api.delete<void>(`/admin/bundles/${bundleId}`);
  },
};
