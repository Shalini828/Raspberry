import { api, apiRequest, apiRequestBlob } from '@/services/apiClient';

export interface VerificationAttempt {
  attempt_id: number;
  student_id: number;
  student_name: string;
  student_email: string;
  university: string;
  enrollment_number: string | null;
  extracted_data: {
    name_on_card?: string | null;
    enrollment_found?: boolean | null;
  } | null;
  match_score: number | null;
  decision_reason: string | null;
  submitted_at: string | null;
}

export interface VerificationDecisionResult {
  message: string;
  attempt_id: number;
  student_id: number;
  status: 'verified' | 'rejected';
  reason?: string;
}

export const verificationAdminApi = {
  pending: (signal?: AbortSignal) =>
    apiRequest<VerificationAttempt[]>('/admin/verifications/pending', { signal }),

  document: (attemptId: number, signal?: AbortSignal) =>
    apiRequestBlob(`/admin/verifications/${attemptId}/document`, { signal }),

  approve: (attemptId: number) =>
    api.post<VerificationDecisionResult>(`/admin/verifications/${attemptId}/approve`),

  reject: (attemptId: number, reason: string) =>
    api.post<VerificationDecisionResult>(`/admin/verifications/${attemptId}/reject`, { reason }),
};
