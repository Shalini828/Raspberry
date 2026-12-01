import {
  ApiResponse,
  CartItem,
  Offer,
  Order,
  OrderItem,
  Pantry,
  PantryInventoryItem,
  PaymentMethod,
  Product,
  StudentAccount,
} from '@/types';
import { isProductExpired } from '@/utils/format';
import { decodeReceiptQr, encodeReceiptQr } from '@/utils/qrPayload';

export interface CartTotals {
  items: OrderItem[];
  subtotalMrp: number;
  subtotalSelling: number;
  itemDiscount: number;
  promoDiscount: number;
  taxAmount: number;
  deliveryFee: number; // Always 0
  totalAmount: number;
  appliedOffer: Offer | null;
  promoError?: string;
}

function generateUniqueSuffix(existingOrders: Order[]): string {
  const existingCodes = new Set(existingOrders.map((o) => o.receiptCode));
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (!existingCodes.has(`RCPT-${candidate}`)) {
      return candidate;
    }
  }
  return Date.now().toString().slice(-6);
}

export const orderService = {
  calculateCartTotals(
    cart: CartItem[],
    products: Product[],
    offers: Offer[],
    promoCode?: string
  ): CartTotals {
    const items: OrderItem[] = [];
    let subtotalMrp = 0;
    let subtotalSelling = 0;
    let taxAmount = 0;

    for (const entry of cart) {
      if (entry.quantity <= 0) continue;
      const product = products.find((p) => p.id === entry.productId);
      if (!product) continue;
      const lineTotal = product.sellingPrice * entry.quantity;
      const lineMrp = product.mrp * entry.quantity;
      subtotalMrp += lineMrp;
      subtotalSelling += lineTotal;
      items.push({
        productId: product.id,
        name: product.name,
        unit: product.unit,
        quantity: entry.quantity,
        mrp: product.mrp,
        unitPrice: product.sellingPrice,
        taxRatePercent: product.taxRatePercent,
        lineTotal,
        imageUrl: product.imageUrl,
      });
    }

    const itemDiscount = Math.max(0, Number((subtotalMrp - subtotalSelling).toFixed(2)));

    let appliedOffer: Offer | null = null;
    let promoDiscount = 0;
    let promoError: string | undefined;

    if (promoCode && promoCode.trim()) {
      const normalized = promoCode.trim().toUpperCase();
      const found = offers.find((o) => o.code.toUpperCase() === normalized);
      if (!found || !found.isActive || isProductExpired(found.validUntil)) {
        promoError = `Promo code "${normalized}" is invalid or expired.`;
      } else if (subtotalSelling < found.minOrderAmount) {
        promoError = `Minimum order of ₹${found.minOrderAmount} required for ${found.code}.`;
      } else {
        appliedOffer = found;
        if (found.discountType === 'flat') {
          promoDiscount = Math.min(found.discountValue, subtotalSelling);
        } else {
          const pct = (subtotalSelling * found.discountValue) / 100;
          promoDiscount = found.maxDiscount ? Math.min(pct, found.maxDiscount) : pct;
        }
        promoDiscount = Number(promoDiscount.toFixed(2));
      }
    }

    const discountRatio =
      subtotalSelling > 0 ? Math.max(0, (subtotalSelling - promoDiscount) / subtotalSelling) : 1;
    for (const item of items) {
      const taxableAmount = item.lineTotal * discountRatio;
      taxAmount += (taxableAmount * item.taxRatePercent) / 100;
    }
    taxAmount = Number(taxAmount.toFixed(2));

    const deliveryFee = 0; // Business Rule: Always ₹0
    const totalAmount = Number(
      Math.max(0, subtotalSelling - promoDiscount + taxAmount + deliveryFee).toFixed(2)
    );

    return {
      items,
      subtotalMrp: Number(subtotalMrp.toFixed(2)),
      subtotalSelling: Number(subtotalSelling.toFixed(2)),
      itemDiscount,
      promoDiscount,
      taxAmount,
      deliveryFee,
      totalAmount,
      appliedOffer,
      promoError,
    };
  },

  validateCartAgainstInventory(
    cart: CartItem[],
    pantryId: string,
    products: Product[],
    inventory: PantryInventoryItem[]
  ): ApiResponse<boolean> {
    if (cart.length === 0) {
      return { success: false, data: false, message: 'Your cart is empty.' };
    }
    const productIds = new Set<string>();
    for (const item of cart) {
      if (productIds.has(item.productId)) {
        return { success: false, data: false, message: 'Cart contains duplicate product rows.', errorCode: 'DUPLICATE_CART_ITEM' };
      }
      productIds.add(item.productId);
      if (item.pantryId !== pantryId) {
        return {
          success: false,
          data: false,
          message: 'Cart contains items from a different pantry. Please refresh your cart.',
          errorCode: 'PANTRY_MISMATCH',
        };
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        return {
          success: false,
          data: false,
          message: 'Cart item quantity must be at least 1.',
          errorCode: 'INVALID_QUANTITY',
        };
      }
      const product = products.find((p) => p.id === item.productId);
      const inv = inventory.find(
        (i) => i.pantryId === pantryId && i.productId === item.productId
      );
      if (!product || !product.isActive) {
        return {
          success: false,
          data: false,
          message: `${product?.name ?? 'A product'} is no longer available.`,
          errorCode: 'PRODUCT_INACTIVE',
        };
      }
      if (!inv || inv.availableQty <= 0) {
        return {
          success: false,
          data: false,
          message: `${product.name} is currently out of stock at this pantry.`,
          errorCode: 'OUT_OF_STOCK',
        };
      }
      if (isProductExpired(inv.expiryDate)) {
        return {
          success: false,
          data: false,
          message: `${product.name} has expired and cannot be purchased.`,
          errorCode: 'PRODUCT_EXPIRED',
        };
      }
      if (item.quantity > inv.availableQty) {
        return {
          success: false,
          data: false,
          message: `Only ${inv.availableQty} unit(s) of ${product.name} left at this pantry.`,
          errorCode: 'EXCEEDS_STOCK',
        };
      }
    }
    return { success: true, data: true };
  },

  createSimulatedOrder(params: {
    student: StudentAccount;
    pantry: Pantry;
    totals: CartTotals;
    paymentMethod: PaymentMethod;
    simulateSuccess: boolean;
    existingOrders?: Order[];
    idempotencyKey?: string;
  }): ApiResponse<{ order: Order | null; transactionId: string }> {
    const existingOrders = params.existingOrders ?? [];

    // Duplicate-submission protection via idempotencyKey
    if (params.idempotencyKey) {
      const duplicate = existingOrders.find(
        (o) => o.idempotencyKey && o.idempotencyKey === params.idempotencyKey
      );
      if (duplicate) {
        return {
          success: true,
          data: { order: duplicate, transactionId: duplicate.transactionId },
          message: 'Duplicate checkout request prevented. Returning existing order.',
        };
      }
    }

    const suffix = generateUniqueSuffix(existingOrders);
    const txPrefix =
      params.paymentMethod === 'upi'
        ? 'SIM-UPI'
        : params.paymentMethod === 'swiggy_pay'
          ? 'SIM-SWP'
          : params.paymentMethod === 'card'
            ? 'SIM-CRD'
            : 'SIM-NBK';
    const transactionId = `${txPrefix}-${Date.now().toString().slice(-6)}${suffix}`;

    if (!params.simulateSuccess) {
      return {
        success: false,
        data: { order: null, transactionId },
        message:
          'Simulated payment was declined by the bank/UPI gateway. No inventory was deducted.',
        errorCode: 'PAYMENT_FAILED',
      };
    }

    const orderId = `ORD-2612-${suffix}`;
    const receiptCode = `RCPT-${suffix}`;
    const order: Order = {
      id: orderId,
      receiptCode,
      qrPayload: encodeReceiptQr(orderId, receiptCode),
      idempotencyKey: params.idempotencyKey,
      studentId: params.student.id,
      studentName: params.student.name,
      studentEmail: params.student.email,
      universityId: params.student.universityId,
      pantryId: params.pantry.id,
      pantryName: params.pantry.name,
      pantryLocation: params.pantry.location,
      items: params.totals.items,
      subtotalMrp: params.totals.subtotalMrp,
      itemDiscount: params.totals.itemDiscount,
      promoCode: params.totals.appliedOffer?.code,
      promoDiscount: params.totals.promoDiscount,
      taxAmount: params.totals.taxAmount,
      deliveryFee: 0,
      totalAmount: params.totals.totalAmount,
      paymentMethod: params.paymentMethod,
      paymentStatus: 'paid',
      transactionId,
      collectionStatus: 'ready_for_collection',
      createdAt: new Date().toISOString(),
    };

    return {
      success: true,
      data: { order, transactionId },
      message: 'Payment confirmed! Your digital receipt is ready.',
    };
  },

  verifyReceiptForAttendant(
    rawInput: string,
    orders: Order[],
    attendantPantryId?: string
  ): ApiResponse<Order | null> {
    const extracted = decodeReceiptQr(rawInput);
    if (!extracted) {
      return {
        success: false,
        data: null,
        message: 'Unrecognized QR payload or empty receipt code.',
        errorCode: 'INVALID_FORMAT',
      };
    }

    const order = orders.find(
      (o) =>
        o.receiptCode.toUpperCase() === extracted ||
        o.id.toUpperCase() === extracted ||
        o.qrPayload.toUpperCase() === rawInput.trim().toUpperCase()
    );

    if (!order) {
      return {
        success: false,
        data: null,
        message: `Receipt "${extracted}" does not match any order record.`,
        errorCode: 'RECEIPT_NOT_FOUND',
      };
    }

    if (order.paymentStatus !== 'paid') {
      return {
        success: false,
        data: order,
        message: `Order ${order.id} payment is not settled (${order.paymentStatus}). Do not hand over items.`,
        errorCode: 'PAYMENT_UNSETTLED',
      };
    }

    if (order.collectionStatus === 'collected') {
      return {
        success: false,
        data: order,
        message: `Receipt ${order.receiptCode} was ALREADY REDEEMED on ${new Date(
          order.collectedAt || order.createdAt
        ).toLocaleString('en-IN')}. Cannot collect twice.`,
        errorCode: 'ALREADY_REDEEMED',
      };
    }

    if (order.collectionStatus === 'cancelled') {
      return {
        success: false,
        data: order,
        message: `Order ${order.id} was cancelled and is invalid for collection.`,
        errorCode: 'ORDER_CANCELLED',
      };
    }

    if (attendantPantryId && order.pantryId !== attendantPantryId) {
      return {
        success: false,
        data: order,
        message: `Wrong Pantry: This receipt is for "${order.pantryName}", not your current pantry counter.`,
        errorCode: 'PANTRY_MISMATCH',
      };
    }

    return {
      success: true,
      data: order,
      message: `Valid receipt ${order.receiptCode} verified for ${order.studentName}. Ready for handover.`,
    };
  },
};
