import { describe, expect, it } from 'vitest';
import { Order } from '@/types';
import {
  canStaffCancelOrder,
  canStudentCancelOrder,
  orderStatusBadge,
  paymentStatusBadge,
} from './orderStatus';

function createOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: '57',
    receiptCode: 'RCPT-0057',
    qrPayload: 'receipt-token',
    studentId: 'student-1',
    studentName: 'Maya Rao',
    studentEmail: 'maya@campus.example',
    universityId: 'university-1',
    pantryId: 'pantry-1',
    pantryName: 'North Campus Pantry',
    pantryLocation: 'Block A',
    items: [],
    subtotalMrp: 100,
    itemDiscount: 0,
    promoDiscount: 0,
    taxAmount: 5,
    deliveryFee: 0,
    totalAmount: 105,
    paymentMethod: 'upi',
    paymentStatus: 'paid',
    transactionId: 'SIM-57',
    collectionStatus: 'preparing',
    backendStatus: 'confirmed',
    createdAt: '2026-12-09T08:00:00Z',
    ...overrides,
  };
}

describe('order cancellation eligibility and payment states', () => {
  it('allows students to cancel eligible server states unless payment is still pending', () => {
    expect(canStudentCancelOrder(createOrder({ backendStatus: 'pending', paymentStatus: 'unpaid' }))).toBe(true);
    expect(canStudentCancelOrder(createOrder({ backendStatus: 'ready', collectionStatus: 'ready_for_collection' }))).toBe(true);
    expect(canStudentCancelOrder(createOrder({ backendStatus: 'pending', paymentStatus: 'pending' }))).toBe(false);
    expect(canStudentCancelOrder(createOrder({ backendStatus: 'collected', collectionStatus: 'collected' }))).toBe(false);
    expect(canStudentCancelOrder(createOrder({ backendStatus: 'cancelled', collectionStatus: 'cancelled' }))).toBe(false);
  });

  it('limits staff cancellation eligibility to paid, confirmed or ready orders', () => {
    expect(canStaffCancelOrder(createOrder({ backendStatus: 'confirmed' }))).toBe(true);
    expect(canStaffCancelOrder(createOrder({ backendStatus: 'ready', collectionStatus: 'ready_for_collection' }))).toBe(true);
    expect(canStaffCancelOrder(createOrder({ backendStatus: 'pending' }))).toBe(false);
    expect(canStaffCancelOrder(createOrder({ backendStatus: 'ready', paymentStatus: 'pending' }))).toBe(false);
    expect(canStaffCancelOrder(createOrder({ backendStatus: 'collected', collectionStatus: 'collected' }))).toBe(false);
  });

  it('displays refunded as refunded rather than pending', () => {
    expect(paymentStatusBadge('refunded')).toEqual({ label: 'Refunded', variant: 'info' });
    expect(orderStatusBadge(createOrder({
      backendStatus: 'cancelled',
      collectionStatus: 'cancelled',
      paymentStatus: 'refunded',
    })).label).toBe('Cancelled');
  });
});
