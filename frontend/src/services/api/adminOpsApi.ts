/**
 * Admin-only operations: refunds that need attention, and which admins look after which
 * universities. Both map to existing backend routes and never fall back to mock data.
 */
import { api } from '@/services/apiClient';

export interface PendingRefundDto {
  order_id: number;
  pantry_id: number;
  pantry_name: string;
  payment_id: number;
  payment_method: string | null;
  amount: string;
  refund_id: number | null;
  refund_status: 'pending' | 'success' | 'failed' | null;
  failure_reason: string | null;
  last_attempt_at: string | null;
  cancelled_at: string | null;
}

export interface RefundDto {
  refund_id: number;
  payment_id: number;
  amount: string;
  status: 'pending' | 'success' | 'failed';
  transaction_id: string | null;
  failure_reason: string | null;
}

export interface AdminSummaryDto {
  user_id: number;
  name: string;
  email: string;
}

export interface UniversityAccessDto {
  university_id: number;
  name: string;
  admins: (AdminSummaryDto & { assigned_at: string | null })[];
}

export interface UniversityAccessOverviewDto {
  universities: UniversityAccessDto[];
  available_admins: AdminSummaryDto[];
}

export const adminOpsApi = {
  /** GET /admin/refunds: cancelled orders whose payment has not been refunded yet. */
  pendingRefunds: () => api.get<PendingRefundDto[]>('/admin/refunds'),

  /** POST /admin/refunds/{order_id}/retry. A refund that already succeeded is never repeated. */
  retryRefund: (orderId: number) => api.post<RefundDto>(`/admin/refunds/${orderId}/retry`, {}),

  /** GET /admin/university-assignments: your universities and who looks after each. */
  universityAccess: () => api.get<UniversityAccessOverviewDto>('/admin/university-assignments'),

  grantUniversityAccess: (universityId: number, userId: number) =>
    api.put<UniversityAccessOverviewDto>(`/admin/university-assignments/${universityId}/admins/${userId}`),

  revokeUniversityAccess: (universityId: number, userId: number) =>
    api.delete<UniversityAccessOverviewDto>(`/admin/university-assignments/${universityId}/admins/${userId}`),
};
