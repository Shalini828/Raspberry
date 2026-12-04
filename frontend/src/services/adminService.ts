import { DAILY_SALES_SERIES, MONTHLY_SALES_SERIES } from '@/data/mockData';
import {
  DailySalesPoint,
  MonthlySalesPoint,
  Order,
  Pantry,
  PantryInventoryItem,
  Product,
  StudentAccount,
} from '@/types';
import { getDaysUntilExpiry, getInventoryStatus } from '@/utils/format';

export interface AdminOverviewMetrics {
  totalSales: number;
  totalOrders: number;
  averageOrderValue: number;
  activeStudents: number;
  totalProducts: number;
  inventoryAvailabilityPct: number;
  lowStockCount: number;
  outOfStockCount: number;
  nearingExpiryCount: number;
  expiredCount: number;
  discrepancyCount: number;
}

export const adminService = {
  getDailySalesSeries(): DailySalesPoint[] {
    return DAILY_SALES_SERIES;
  },

  getMonthlySalesSeries(): MonthlySalesPoint[] {
    return MONTHLY_SALES_SERIES;
  },

  computeOverviewMetrics(
    orders: Order[],
    students: StudentAccount[],
    products: Product[],
    inventory: PantryInventoryItem[]
  ): AdminOverviewMetrics {
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
    const totalSales = paidOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const totalOrders = paidOrders.length;
    const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
    const activeStudents = students.filter((s) => s.verificationStatus === 'verified').length;
    const activeProducts = products.filter((p) => p.isActive);

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let nearingExpiryCount = 0;
    let expiredCount = 0;
    let discrepancyCount = 0;
    let healthyEntries = 0;

    for (const inv of inventory) {
      const status = getInventoryStatus(inv);
      const days = getDaysUntilExpiry(inv.expiryDate);
      if (status === 'low_stock') lowStockCount += 1;
      if (status === 'out_of_stock') outOfStockCount += 1;
      if (status === 'expired') expiredCount += 1;
      if (days >= 0 && days <= 14) nearingExpiryCount += 1;
      if (inv.discrepancyCount && inv.discrepancyCount > 0) discrepancyCount += 1;
      if (inv.availableQty > 0 && status !== 'expired') healthyEntries += 1;
    }

    const inventoryAvailabilityPct =
      inventory.length > 0 ? Math.round((healthyEntries / inventory.length) * 100) : 100;

    return {
      totalSales: Number(totalSales.toFixed(2)),
      totalOrders,
      averageOrderValue: Number(averageOrderValue.toFixed(2)),
      activeStudents,
      totalProducts: activeProducts.length,
      inventoryAvailabilityPct,
      lowStockCount,
      outOfStockCount,
      nearingExpiryCount,
      expiredCount,
      discrepancyCount,
    };
  },

  computePantryPerformance(pantries: Pantry[], orders: Order[]) {
    return pantries.map((pantry) => {
      const pantryOrders = orders.filter(
        (o) => o.pantryId === pantry.id && o.paymentStatus === 'paid'
      );
      const revenue = pantryOrders.reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        pantryId: pantry.id,
        name: pantry.name.replace(' Pantry', ''),
        orders: pantryOrders.length,
        revenue: Number(revenue.toFixed(0)),
      };
    });
  },

  computeBestSellingProducts(products: Product[], orders: Order[]) {
    const qtyMap = new Map<string, { name: string; units: number; revenue: number }>();
    for (const order of orders) {
      if (order.paymentStatus !== 'paid') continue;
      for (const item of order.items) {
        const existing = qtyMap.get(item.productId) || {
          name: item.name,
          units: 0,
          revenue: 0,
        };
        existing.units += item.quantity;
        existing.revenue += item.lineTotal;
        qtyMap.set(item.productId, existing);
      }
    }

    // Include baseline product rankings if orders list is small
    if (qtyMap.size < 5) {
      for (const p of products.slice(0, 6)) {
        if (!qtyMap.has(p.id)) {
          qtyMap.set(p.id, { name: p.name, units: 0, revenue: 0 });
        }
      }
    }

    return Array.from(qtyMap.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 6);
  },
};
