import { PantryInventoryItem } from '@/types';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(isoOrYmd: string): string {
  const date = new Date(isoOrYmd);
  if (Number.isNaN(date.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getDaysUntilExpiry(expiryDate: string, referenceDate = new Date()): number {
  const exp = new Date(expiryDate + 'T23:59:59');
  const diffMs = exp.getTime() - referenceDate.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isProductExpired(expiryDate: string, referenceDate = new Date()): boolean {
  return getDaysUntilExpiry(expiryDate, referenceDate) < 0;
}

export function isNearingExpiry(expiryDate: string, thresholdDays = 14, referenceDate = new Date()): boolean {
  const days = getDaysUntilExpiry(expiryDate, referenceDate);
  return days >= 0 && days <= thresholdDays;
}

export type StockBadgeState = 'in_stock' | 'low_stock' | 'out_of_stock' | 'expired';

export function getInventoryStatus(item: PantryInventoryItem): StockBadgeState {
  if (isProductExpired(item.expiryDate)) return 'expired';
  if (item.availableQty <= 0) return 'out_of_stock';
  if (item.availableQty <= item.reorderThreshold) return 'low_stock';
  return 'in_stock';
}
