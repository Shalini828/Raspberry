import { describe, expect, it } from 'vitest';
import { INITIAL_ORDERS } from '@/data/mockData';
import { useAppStore } from './useAppStore';
import { pantryService } from '@/services/pantryService';
import { Product } from '@/types';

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

  it('clears a cart when switching pantries and preserves pantry-specific stock', () => {
    useAppStore.getState().resetDemoState();
    useAppStore.getState().loginStudent('arjun.sharma@gbu.ac.in', 'password123');
    const store = useAppStore.getState();
    const productId = 'prod-maggi-masala';
    expect(store.addToCart(productId, 'pantry-gbu-viv').ok).toBe(true);
    const firstPantryStock = store.inventory.find((item) => item.pantryId === 'pantry-gbu-viv' && item.productId === productId)!.availableQty;
    const secondPantryStock = store.inventory.find((item) => item.pantryId === 'pantry-gbu-ary' && item.productId === productId)!.availableQty;

    useAppStore.getState().selectPantry('pantry-gbu-ary');
    expect(useAppStore.getState().selectedPantryId).toBe('pantry-gbu-ary');
    expect(useAppStore.getState().cart).toHaveLength(0);
    expect(useAppStore.getState().inventory.find((item) => item.pantryId === 'pantry-gbu-viv' && item.productId === productId)!.availableQty).toBe(firstPantryStock);
    expect(useAppStore.getState().inventory.find((item) => item.pantryId === 'pantry-gbu-ary' && item.productId === productId)!.availableQty).toBe(secondPantryStock);
  });

  it('reflects admin product and inventory changes in the student catalogue', () => {
    useAppStore.getState().resetDemoState();
    const created: Omit<Product, 'id'> = {
      sku: `TEST-${Date.now()}`,
      name: 'Demo Test Product',
      brand: 'Campus Test',
      category: 'Snacks and biscuits',
      description: 'Test product for student catalogue updates.',
      mrp: 30,
      sellingPrice: 25,
      taxRatePercent: 5,
      unit: '1 pack',
      imageUrl: 'data:image/svg+xml,test',
      isActive: true,
    };
    useAppStore.getState().addProduct(created, 7);
    const added = useAppStore.getState().products.find((item) => item.sku === created.sku)!;
    const catalogue = pantryService.buildPantryCatalogue('pantry-gbu-viv', useAppStore.getState().products, useAppStore.getState().inventory);
    expect(catalogue.find((entry) => entry.product.id === added.id)?.inventory.availableQty).toBe(7);

    const inventoryRow = useAppStore.getState().inventory.find((item) => item.pantryId === 'pantry-gbu-viv' && item.productId === added.id)!;
    useAppStore.getState().updateInventoryItem(inventoryRow.id, { availableQty: 3 });
    useAppStore.getState().updateProduct(added.id, { isActive: false });
    const updatedCatalogue = pantryService.buildPantryCatalogue('pantry-gbu-viv', useAppStore.getState().products, useAppStore.getState().inventory);
    expect(updatedCatalogue.some((entry) => entry.product.id === added.id)).toBe(false);
    expect(useAppStore.getState().inventory.find((item) => item.id === inventoryRow.id)?.availableQty).toBe(3);
    useAppStore.getState().resetDemoState();
  });

  it('persists shared mock data but excludes in-memory ID previews and credentials', () => {
    useAppStore.getState().resetDemoState();
    useAppStore.setState({ idCardPreviews: { 'stu-arjun': 'data:image/png;base64,private' } });
    useAppStore.getState().setPromoCode('HOSTEL15');
    const persisted = localStorage.getItem('swiggy-campus-pantry-storage');
    expect(persisted).toBeTruthy();
    expect(persisted).not.toContain('private');
    expect(persisted).not.toContain('password123');
    expect(JSON.parse(persisted!).state.appliedPromoCode).toBe('HOSTEL15');
    useAppStore.getState().resetDemoState();
  });
});
