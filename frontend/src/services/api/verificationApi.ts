import { api, apiRequest } from '@/services/apiClient';
import { VerificationStatus } from '@/types';

export interface StudentVerificationStatus {
  status: VerificationStatus;
  rejection_reason: string | null;
  institutional_email_verified: boolean;
  verification_method: 'institutional_email' | 'id_card' | null;
  valid_until: string | null;
  attempts_used: number;
  attempts_remaining: number;
  document_review_status: 'under_review' | 'verified' | 'rejected' | null;
  document_rejection_reason: string | null;
  document_submitted_at: string | null;
}

export interface EmailOtpRequestResult {
  message: string;
  sent_to: string;
  expires_in_seconds: number;
  dev_otp: string | null;
}

export interface IdCardVerificationResult {
  status: 'verified' | 'under_review' | 'rejected';
  message: string;
  match_score: number | null;
  attempts_remaining: number;
}

interface StudentProfileResult {
  verification_status: VerificationStatus;
  verification_method: 'institutional_email' | 'id_card' | null;
  institutional_email_verified: boolean;
  rejection_reason: string | null;
}

export const verificationApi = {
  status: () => api.get<StudentVerificationStatus>('/students/status'),

  requestEmailOtp: () => api.post<EmailOtpRequestResult>('/students/verify/email/request'),

  confirmEmailOtp: (otp: string) =>
    api.post<StudentProfileResult>('/students/verify/email/confirm', { otp }),

  uploadIdCard: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequest<IdCardVerificationResult>('/students/verify/id-card', {
      method: 'POST',
      body: form,
    });
  },
};
