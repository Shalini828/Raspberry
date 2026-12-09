import type { BadgeVariant } from '@/components/common/Badge';
import { Order, PaymentStatus } from '@/types';

export function paymentStatusBadge(status: PaymentStatus): { label: string; variant: BadgeVariant } {
  if (status === 'paid') return { label: 'Paid', variant: 'success' };
  if (status === 'refunded') return { label: 'Refunded', variant: 'info' };
  if (status === 'failed') return { label: 'Failed', variant: 'danger' };
  if (status === 'unpaid') return { label: 'Not paid', variant: 'warning' };
  return { label: 'Pending', variant: 'warning' };
}

/** One label for an order's state, so every screen describes it the same way. */
export function orderStatusBadge(order: Order): { label: string; variant: BadgeVariant } {
  if (order.collectionStatus === 'cancelled') return { label: 'Cancelled', variant: 'danger' };
  if (order.collectionStatus === 'collected') return { label: 'Collected', variant: 'success' };
  if (order.paymentStatus === 'refunded') return { label: 'Refunded', variant: 'info' };
  if (order.paymentStatus === 'failed') return { label: 'Payment failed', variant: 'danger' };
  if (order.paymentStatus !== 'paid') return { label: 'Awaiting payment', variant: 'warning' };
  if (order.collectionStatus === 'preparing') return { label: 'Being packed', variant: 'info' };
  return { label: 'Ready for collection', variant: 'orange' };
}

/** Uses the raw server state so UI eligibility matches the cancellation endpoint policy. */
export function canStudentCancelOrder(order: Order): boolean {
  return (
    ['pending', 'confirmed', 'ready'].includes(order.backendStatus ?? '') &&
    order.paymentStatus !== 'pending' &&
    order.paymentStatus !== 'refunded'
  );
}

/** Pantry staff can cancel paid queue orders before collection. */
export function canStaffCancelOrder(order: Order): boolean {
  return (
    ['confirmed', 'ready'].includes(order.backendStatus ?? '') &&
    order.paymentStatus === 'paid'
  );
}

/** Paid and not yet handed over: still in the pantry's queue. */
export function isAwaitingPickup(order: Order): boolean {
  return (
    order.paymentStatus === 'paid' &&
    (order.collectionStatus === 'ready_for_collection' || order.collectionStatus === 'preparing')
  );
}
