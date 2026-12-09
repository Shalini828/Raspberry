import { api } from '@/services/apiClient';
import { toApiId } from '@/services/api/backend2Api';
import { CartItem } from '@/types';

export interface OfferDto {
  offer_id: number;
  name: string;
  description: string | null;
  code: string | null;
  discount_type: string;
  discount_value: string;
  min_order_amount: string;
  max_discount_amount: string | null;
  product_id: number | null;
  pantry_id: number | null;
  university_id: number | null;
  student_exclusive: boolean;
  start_at: string;
  end_at: string;
  is_active: boolean;
}

export interface OfferValidationDto {
  valid: boolean;
  reason: string | null;
  offer: OfferDto | null;
  subtotal: string;
  discount_amount: string;
  total_after_discount: string;
}

export const offersApi = {
  validatePromo(code: string, pantryId: string, items: CartItem[]): Promise<OfferValidationDto> {
    return api.post<OfferValidationDto>('/offers/validate', {
      code: code.trim().toUpperCase(),
      pantry_id: toApiId(pantryId),
      items: items.map((item) => ({
        product_id: toApiId(item.productId),
        quantity: item.quantity,
      })),
    });
  },
};
