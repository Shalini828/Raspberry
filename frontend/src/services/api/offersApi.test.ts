import { beforeEach, describe, expect, it, vi } from 'vitest';
import { offersApi } from './offersApi';
import { api } from '@/services/apiClient';

describe('offersApi.validatePromo', () => {
  beforeEach(() => {
    vi.spyOn(api, 'post').mockResolvedValue({
      valid: true,
      reason: null,
      offer: null,
      subtotal: '100.00',
      discount_amount: '15.00',
      total_after_discount: '85.00',
    });
  });

  it('posts the backend cart-validation contract using numeric pantry and product IDs', async () => {
    await offersApi.validatePromo(' hostel15 ', '7', [
      { productId: '101', pantryId: '7', quantity: 2 },
    ]);

    expect(api.post).toHaveBeenCalledWith('/offers/validate', {
      code: 'HOSTEL15',
      pantry_id: 7,
      items: [{ product_id: 101, quantity: 2 }],
    });
  });

  it('returns the backend validation result without recalculating the discount', async () => {
    const result = await offersApi.validatePromo('HOSTEL15', '7', [
      { productId: '101', pantryId: '7', quantity: 1 },
    ]);

    expect(result.discount_amount).toBe('15.00');
    expect(result.total_after_discount).toBe('85.00');
  });

  it('propagates network and server errors to the caller', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new Error('Network unavailable'));

    await expect(
      offersApi.validatePromo('HOSTEL15', '7', [
        { productId: '101', pantryId: '7', quantity: 1 },
      ])
    ).rejects.toThrow('Network unavailable');
  });
});
