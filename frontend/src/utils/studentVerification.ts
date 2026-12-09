import { VerificationStatus } from '@/types';

export function canStudentShop(
  status: VerificationStatus | undefined,
  method: 'institutional_email' | 'id_card' | null | undefined,
  apiMode: boolean
): boolean {
  return status === 'verified' && (!apiMode || method === 'id_card');
}

export function getVerificationPresentation(
  status: VerificationStatus,
  method: 'institutional_email' | 'id_card' | null
): { label: string; variant: 'success' | 'warning' | 'danger'; description: string } {
  if (status === 'verified' && method === 'id_card') {
    return {
      label: 'Verified',
      variant: 'success',
      description: 'Your student ID card is verified. Shopping access is enabled.',
    };
  }
  if (status === 'verified') {
    return {
      label: 'Verified by email',
      variant: 'warning',
      description: 'Email confirmation is complete, but shopping remains locked until ID-card verification is approved.',
    };
  }
  if (status === 'under_review') {
    return {
      label: 'Under review',
      variant: 'warning',
      description: 'Your ID card is being checked by an administrator.',
    };
  }
  if (status === 'rejected') {
    return {
      label: 'Rejected',
      variant: 'danger',
      description: 'Your ID card was rejected. Review the reason and submit another image if attempts remain.',
    };
  }
  if (status === 'expired') {
    return {
      label: 'Expired',
      variant: 'warning',
      description: 'Your previous verification has expired. Submit a new ID card to restore access.',
    };
  }
  return {
    label: 'Pending',
    variant: 'warning',
    description: 'Complete email confirmation if available and submit your ID card to receive a verification result.',
  };
}
