import { describe, expect, it } from 'vitest';
import { INITIAL_ORDERS } from '@/data/mockData';
import { useAppStore } from './useAppStore';

describe('shared attendant order state', () => {
  it('enforces assigned pantry and makes collection single-use', () => {
    const order = INITIAL_ORDERS.find((item) => item.collectionStatus === 'ready_for_collection')!;
    useAppStore.setState({
      orders: [order],
      attendantAccount: {
        id: 'att-test', name: 'Test Attendant', email: 'attendant@test',
        assignedPantryId: 'different-pantry', shift: 'Test',
      },
    });
    expect(useAppStore.getState().confirmOrderCollection(order.id).success).toBe(false);

    useAppStore.getState().setAttendantPantry(order.pantryId);
    expect(useAppStore.getState().confirmOrderCollection(order.id).success).toBe(true);
    expect(useAppStore.getState().confirmOrderCollection(order.id).success).toBe(false);
    expect(useAppStore.getState().orders[0].collectionStatus).toBe('collected');
  });

  it('does not deduct stock on failure and deducts once on successful idempotent checkout', () => {
    const store = useAppStore.getState();
    store.resetDemoState();
    expect(useAppStore.getState().loginStudent('arjun.sharma@gbu.ac.in', 'password123').success).toBe(true);
    const state = useAppStore.getState();
    const pantryId = 'pantry-gbu-viv';
    const productId = 'prod-maggi-masala';
    const stockBefore = state.inventory.find((item) => item.pantryId === pantryId && item.productId === productId)!.availableQty;
    expect(state.addToCart(productId, pantryId).ok).toBe(true);

    const failed = useAppStore.getState().placeSimulatedOrder({ paymentMethod: 'upi', simulateSuccess: false, idempotencyKey: 'store-failure' });
    expect(failed.success).toBe(false);
    expect(useAppStore.getState().inventory.find((item) => item.pantryId === pantryId && item.productId === productId)!.availableQty).toBe(stockBefore);
    expect(useAppStore.getState().cart).toHaveLength(1);

    const placed = useAppStore.getState().placeSimulatedOrder({ paymentMethod: 'upi', simulateSuccess: true, idempotencyKey: 'store-success' });
    expect(placed.success).toBe(true);
    expect(useAppStore.getState().inventory.find((item) => item.pantryId === pantryId && item.productId === productId)!.availableQty).toBe(stockBefore - 1);
    const duplicate = useAppStore.getState().placeSimulatedOrder({ paymentMethod: 'upi', simulateSuccess: true, idempotencyKey: 'store-success' });
    expect(duplicate.order?.id).toBe(placed.order?.id);
    expect(useAppStore.getState().inventory.find((item) => item.pantryId === pantryId && item.productId === productId)!.availableQty).toBe(stockBefore - 1);
  });
});
