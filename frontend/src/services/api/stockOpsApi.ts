/**
 * Stock operations for staff screens: "Notify staff" about stock alerts, manual stock
 * adjustments, and the pantry QR poster (download / rotate). Every call maps to an existing
 * backend route; nothing here falls back to mock data.
 */
import { api, apiRequestBlob } from '@/services/apiClient';
import { InventoryRowDto, PantryDto, toApiId } from '@/services/api/backend2Api';

export type AdjustReason = 'damage' | 'expiry' | 'adjustment' | 'return';

export interface NotifyResultDto {
  notifications_created: number;
}

export const stockOpsApi = {
  /**
   * POST /admin/alerts/notify. With a pantry: that pantry's alerts (managers may do this for
   * their own pantries). Without one: every pantry, which the server allows for admins only.
   */
  notifyStaff(pantryId?: string): Promise<NotifyResultDto> {
    const query = pantryId === undefined ? '' : `?pantry_id=${toApiId(pantryId)}`;
    return api.post<NotifyResultDto>(`/admin/alerts/notify${query}`);
  },

  /**
   * POST /admin/inventory/{id}/adjust. Negative removes stock. The server insists damage and
   * expiry are negative, a return is positive, and a note of at least 3 characters.
   */
  adjust(inventoryId: string, quantityChange: number, reason: AdjustReason, notes: string) {
    return api.post<InventoryRowDto>(`/admin/inventory/${toApiId(inventoryId)}/adjust`, {
      quantity_change: quantityChange,
      reason,
      notes: notes.trim(),
    });
  },

  /** GET /admin/pantries/{id}/qr.png: the printable poster image (needs the staff token). */
  pantryQrPng(pantryId: string): Promise<Blob> {
    return apiRequestBlob(`/admin/pantries/${toApiId(pantryId)}/qr.png`);
  },

  /** POST /admin/pantries/{id}/qr/rotate (admins only). Old printed posters stop working. */
  rotatePantryQr(pantryId: string): Promise<PantryDto> {
    return api.post<PantryDto>(`/admin/pantries/${toApiId(pantryId)}/qr/rotate`);
  },
};

/** Save a blob as a file through a temporary link. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
