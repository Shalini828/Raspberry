import { api } from '@/services/apiClient';

export interface SupplierDto {
  supplier_id: number;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string | null;
}

interface SupplierPageDto {
  items: SupplierDto[];
  total: number;
  page: number;
  page_size: number;
}

export interface SupplierCreateInput {
  name: string;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

export interface SupplierUpdateInput {
  name?: string;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active?: boolean;
}

export const suppliersApi = {
  async list(): Promise<SupplierDto[]> {
    const suppliers: SupplierDto[] = [];
    let page = 1;
    let total = 0;
    do {
      const result = await api.get<SupplierPageDto>(`/admin/suppliers?page=${page}&page_size=100`);
      suppliers.push(...result.items);
      total = result.total;
      page += 1;
      if (result.items.length === 0) break;
    } while (suppliers.length < total);
    return suppliers;
  },

  create(input: SupplierCreateInput): Promise<SupplierDto> {
    return api.post<SupplierDto>('/admin/suppliers', input);
  },

  update(supplierId: number, input: SupplierUpdateInput): Promise<SupplierDto> {
    return api.patch<SupplierDto>(`/admin/suppliers/${supplierId}`, input);
  },
};
