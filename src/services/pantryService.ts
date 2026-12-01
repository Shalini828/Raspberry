import { UNIVERSITIES } from '@/data/mockData';
import {
  ApiResponse,
  Pantry,
  PantryInventoryItem,
  Product,
  StudentAccount,
  University,
} from '@/types';
import { decodePantryQr } from '@/utils/qrPayload';
import { getInventoryStatus, isProductExpired } from '@/utils/format';

export interface CatalogueEntry {
  product: Product;
  inventory: PantryInventoryItem;
  isOutOfStock: boolean;
  isExpired: boolean;
  isLowStock: boolean;
  purchasable: boolean;
}

export const pantryService = {
  getUniversities(): University[] {
    return UNIVERSITIES;
  },

  getUniversityById(universityId?: string): University | undefined {
    return UNIVERSITIES.find((u) => u.id === universityId);
  },

  getPantriesForUniversity(pantries: Pantry[], universityId: string): Pantry[] {
    return pantries.filter((p) => p.universityId === universityId);
  },

  createDefaultInventoryForPantry(
    pantryId: string,
    products: Product[],
    existingInventory: PantryInventoryItem[],
    defaultQty = 18
  ): PantryInventoryItem[] {
    const defaultExpiry = new Date();
    defaultExpiry.setDate(defaultExpiry.getDate() + 90);
    const expiryYmd = defaultExpiry.toISOString().slice(0, 10);

    const existingProductIds = new Set(
      existingInventory
        .filter((item) => item.pantryId === pantryId)
        .map((item) => item.productId)
    );

    return products
      .filter((p) => !existingProductIds.has(p.id))
      .map((product) => ({
        id: `inv-${pantryId}-${product.id}`,
        pantryId,
        productId: product.id,
        availableQty: defaultQty,
        reservedQty: 0,
        reorderThreshold: 8,
        expiryDate: expiryYmd,
      }));
  },

  validatePantryQr(
    rawQrOrCode: string,
    pantries: Pantry[],
    student: StudentAccount | null
  ): ApiResponse<Pantry | null> {
    const code = decodePantryQr(rawQrOrCode);
    if (!code) {
      return {
        success: false,
        data: null,
        message: 'Invalid QR code or empty pantry code. Please scan a valid Campus Pantry QR.',
        errorCode: 'INVALID_QR',
      };
    }

    const pantry = pantries.find(
      (p) => p.code.toUpperCase() === code || p.id.toUpperCase() === code
    );
    if (!pantry) {
      return {
        success: false,
        data: null,
        message: `No campus pantry matched code "${code}". Check the code printed below the pantry QR poster.`,
        errorCode: 'PANTRY_NOT_FOUND',
      };
    }

    if (student && pantry.universityId !== student.universityId) {
      return {
        success: false,
        data: null,
        message: `Access restricted: "${pantry.name}" belongs to another university. Students can only shop at pantries on their verified campus.`,
        errorCode: 'UNIVERSITY_MISMATCH',
      };
    }

    if (pantry.status !== 'open') {
      return {
        success: false,
        data: null,
        message: `"${pantry.name}" is currently ${pantry.status === 'maintenance' ? 'under maintenance restocking' : 'closed'} (${pantry.operatingHours}). Please choose another nearby pantry.`,
        errorCode: 'PANTRY_INACTIVE',
      };
    }

    return {
      success: true,
      data: pantry,
      message: `Connected to ${pantry.name}`,
    };
  },

  buildPantryCatalogue(
    pantryId: string,
    products: Product[],
    inventory: PantryInventoryItem[]
  ): CatalogueEntry[] {
    return products
      .filter((product) => product.isActive)
      .map((product) => {
        const inv = inventory.find(
          (item) => item.pantryId === pantryId && item.productId === product.id
        );
        const fallbackInv: PantryInventoryItem = inv ?? {
          id: `missing-${pantryId}-${product.id}`,
          pantryId,
          productId: product.id,
          availableQty: 0,
          reservedQty: 0,
          reorderThreshold: 5,
          expiryDate: '2099-12-31',
        };
        const expired = isProductExpired(fallbackInv.expiryDate);
        const outOfStock = fallbackInv.availableQty <= 0;
        const status = getInventoryStatus(fallbackInv);
        return {
          product,
          inventory: fallbackInv,
          isOutOfStock: outOfStock,
          isExpired: expired,
          isLowStock: status === 'low_stock',
          purchasable: !outOfStock && !expired,
        };
      });
  },
};
