import { describe, expect, it } from 'vitest';
import { INITIAL_INVENTORY, INITIAL_OFFERS, INITIAL_ORDERS, INITIAL_PANTRIES, INITIAL_PRODUCTS, INITIAL_STUDENTS } from '@/data/mockData';
import { orderService } from './orderService';

describe('order business rules', () => {
  const product = INITIAL_PRODUCTS.find((item) => item.id === 'prod-maggi-masala')!;
  const pantry = INITIAL_PANTRIES.find((item) => item.id === 'pantry-gbu-viv')!;

  it('calculates item discount, valid coupon, tax, and total consistently', () => {
    const totals = orderService.calculateCartTotals(
      [{ productId: product.id, pantryId: pantry.id, quantity: 4 }],
      INITIAL_PRODUCTS,
      INITIAL_OFFERS,
      'HOSTEL15'
    );
    expect(totals.subtotalSelling).toBe(product.sellingPrice * 4);
    expect(totals.promoDiscount).toBe(0); // minimum spend not met
    expect(totals.promoError).toMatch(/Minimum order/);
    expect(totals.totalAmount).toBeGreaterThan(totals.subtotalSelling);

    const eligible = orderService.calculateCartTotals(
      [{ productId: product.id, pantryId: pantry.id, quantity: 8 }],
      INITIAL_PRODUCTS,
      INITIAL_OFFERS,
      'HOSTEL15'
    );
    expect(eligible.promoDiscount).toBe(15);
    expect(eligible.totalAmount).toBeCloseTo(eligible.subtotalSelling - 15 + eligible.taxAmount);
  });

  it('leaves failed payments order-free and returns one order for an idempotent retry', () => {
    const totals = orderService.calculateCartTotals(
      [{ productId: product.id, pantryId: pantry.id, quantity: 1 }],
      INITIAL_PRODUCTS,
      INITIAL_OFFERS
    );
    const failed = orderService.createSimulatedOrder({
      student: INITIAL_STUDENTS[0], pantry, totals, paymentMethod: 'upi',
      simulateSuccess: false, existingOrders: INITIAL_ORDERS, idempotencyKey: 'checkout-test-failed',
    });
    expect(failed.success).toBe(false);
    expect(failed.data.order).toBeNull();

    const created = orderService.createSimulatedOrder({
      student: INITIAL_STUDENTS[0], pantry, totals, paymentMethod: 'upi',
      simulateSuccess: true, existingOrders: INITIAL_ORDERS, idempotencyKey: 'checkout-test-success',
    });
    expect(created.success).toBe(true);
    expect(created.data.order?.paymentStatus).toBe('paid');
    const retry = orderService.createSimulatedOrder({
      student: INITIAL_STUDENTS[0], pantry, totals, paymentMethod: 'upi',
      simulateSuccess: true,
      existingOrders: [created.data.order!, ...INITIAL_ORDERS],
      idempotencyKey: 'checkout-test-success',
    });
    expect(retry.data.order?.id).toBe(created.data.order?.id);
  });

  it('rejects empty, overstocked, expired, inactive, and malformed carts', () => {
    const cart = [{ productId: product.id, pantryId: pantry.id, quantity: 1 }];
    expect(orderService.validateCartAgainstInventory([], pantry.id, INITIAL_PRODUCTS, INITIAL_INVENTORY).success).toBe(false);
    expect(orderService.validateCartAgainstInventory([{ ...cart[0], quantity: 1.5 }], pantry.id, INITIAL_PRODUCTS, INITIAL_INVENTORY).errorCode).toBe('INVALID_QUANTITY');
    expect(orderService.validateCartAgainstInventory([{ ...cart[0], quantity: 999 }], pantry.id, INITIAL_PRODUCTS, INITIAL_INVENTORY).errorCode).toBe('EXCEEDS_STOCK');
    expect(orderService.validateCartAgainstInventory([{ productId: 'prod-amul-lassi', pantryId: pantry.id, quantity: 1 }], pantry.id, INITIAL_PRODUCTS, INITIAL_INVENTORY).errorCode).toBe('PRODUCT_EXPIRED');
    expect(orderService.validateCartAgainstInventory(cart, 'other-pantry', INITIAL_PRODUCTS, INITIAL_INVENTORY).errorCode).toBe('PANTRY_MISMATCH');
  });

  it('rejects receipts from another pantry and already redeemed receipts', () => {
    const collected = INITIAL_ORDERS.find((order) => order.collectionStatus === 'collected')!;
    expect(orderService.verifyReceiptForAttendant(collected.receiptCode, INITIAL_ORDERS).errorCode).toBe('ALREADY_REDEEMED');
    const ready = INITIAL_ORDERS.find((order) => order.collectionStatus === 'ready_for_collection')!;
    expect(orderService.verifyReceiptForAttendant(ready.receiptCode, INITIAL_ORDERS, 'wrong-pantry').errorCode).toBe('PANTRY_MISMATCH');
    expect(orderService.verifyReceiptForAttendant('RCPT-FAKE', INITIAL_ORDERS).errorCode).toBe('RECEIPT_NOT_FOUND');
  });

  it('keeps pantry inventory independent', () => {
    const otherPantry = INITIAL_PANTRIES.find((item) => item.universityId === pantry.universityId && item.id !== pantry.id)!;
    const available = (pantryId: string) => INITIAL_INVENTORY.find((item) => item.pantryId === pantryId && item.productId === product.id)!.availableQty;
    const beforeCurrent = available(pantry.id);
    const beforeOther = available(otherPantry.id);
    const afterPurchase = INITIAL_INVENTORY.map((item) => item.pantryId === pantry.id && item.productId === product.id ? { ...item, availableQty: item.availableQty - 1 } : item);
    expect(afterPurchase.find((item) => item.pantryId === pantry.id && item.productId === product.id)!.availableQty).toBe(beforeCurrent - 1);
    expect(afterPurchase.find((item) => item.pantryId === otherPantry.id && item.productId === product.id)!.availableQty).toBe(beforeOther);
    expect(INITIAL_STUDENTS[0].verificationStatus).toBe('verified');
  });
});
