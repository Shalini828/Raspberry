import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminVerificationsPage } from './AdminVerificationsPage';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { VerificationAttempt } from '@/services/api/verificationAdminApi';

const apiMocks = vi.hoisted(() => ({
  pending: vi.fn(),
  document: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
}));

vi.mock('@/services/api/verificationAdminApi', () => ({
  verificationAdminApi: apiMocks,
}));

const attempt: VerificationAttempt = {
  attempt_id: 8,
  student_id: 32,
  student_name: 'Nisha Rao',
  student_email: 'nisha@university.example',
  university: 'Campus University',
  enrollment_number: 'CU2026008',
  extracted_data: {
    name_on_card: 'Nisha Rao',
    enrollment_found: true,
  },
  match_score: 83.5,
  decision_reason: 'Automatic check needs a manual review',
  submitted_at: '2026-12-08T19:19:03.088681+05:30',
};

describe('AdminVerificationsPage', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    vi.clearAllMocks();
    useAppStore.setState({ pendingVerificationCount: null });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn().mockReturnValue('blob:student-card'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('shows loading state before rendering pending students', async () => {
    let resolvePending!: (items: VerificationAttempt[]) => void;
    apiMocks.pending.mockReturnValue(new Promise<VerificationAttempt[]>((resolve) => {
      resolvePending = resolve;
    }));

    render(<AdminVerificationsPage />);
    expect(screen.getByText('Loading pending student verifications...')).toBeInTheDocument();

    resolvePending([attempt]);
    expect(await screen.findByText('Nisha Rao')).toBeInTheDocument();
    expect(screen.getByText('Campus University')).toBeInTheDocument();
    expect(screen.getByText('83.5')).toBeInTheDocument();
    expect(useAppStore.getState().pendingVerificationCount).toBe(1);
  });

  it('shows an empty state when the backend has no pending students', async () => {
    apiMocks.pending.mockResolvedValue([]);

    render(<AdminVerificationsPage />);

    expect(await screen.findByText('No pending student verifications')).toBeInTheDocument();
    expect(useAppStore.getState().pendingVerificationCount).toBe(0);
  });

  it('shows a retryable error when the pending list request fails', async () => {
    apiMocks.pending.mockRejectedValue(new Error('Backend is unavailable'));

    render(<AdminVerificationsPage />);

    expect(await screen.findByText('Backend is unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('loads the private image, approves a student, and refreshes the queue', async () => {
    apiMocks.pending.mockResolvedValueOnce([attempt]).mockResolvedValueOnce([]);
    apiMocks.document.mockResolvedValue(new Blob(['private-card'], { type: 'image/png' }));
    apiMocks.approve.mockResolvedValue({
      message: 'Student verification approved successfully',
      attempt_id: attempt.attempt_id,
      student_id: attempt.student_id,
      status: 'verified',
    });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn().mockReturnValue('blob:private-card'),
      revokeObjectURL: vi.fn(),
    });

    render(<AdminVerificationsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review student' }));

    expect(await screen.findByRole('img', { name: 'Student ID card for Nisha Rao' })).toHaveAttribute(
      'src',
      'blob:private-card'
    );
    expect(apiMocks.document).toHaveBeenCalledWith(attempt.attempt_id, expect.any(AbortSignal));

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText("Nisha Rao's student ID card was approved.")).toBeInTheDocument();
    await waitFor(() => expect(apiMocks.pending).toHaveBeenCalledTimes(2));
    expect(useAppStore.getState().pendingVerificationCount).toBe(0);
    expect(screen.getByText('No pending student verifications')).toBeInTheDocument();
  });

  it('shows backend approve errors without removing the pending student', async () => {
    apiMocks.pending.mockResolvedValue([attempt]);
    apiMocks.document.mockResolvedValue(new Blob(['private-card'], { type: 'image/png' }));
    apiMocks.approve.mockRejectedValue(new Error('This verification attempt is not awaiting review'));

    render(<AdminVerificationsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review student' }));
    await screen.findByRole('img', { name: 'Student ID card for Nisha Rao' });
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('This verification attempt is not awaiting review')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useAppStore.getState().pendingVerificationCount).toBe(1);
  });

  it('validates a rejection reason and refreshes after a successful rejection', async () => {
    apiMocks.pending.mockResolvedValueOnce([attempt]).mockResolvedValueOnce([]);
    apiMocks.document.mockResolvedValue(new Blob(['private-card'], { type: 'image/png' }));
    apiMocks.reject.mockResolvedValue({
      message: 'Student verification rejected',
      attempt_id: attempt.attempt_id,
      student_id: attempt.student_id,
      status: 'rejected',
      reason: 'Image is blurry',
    });

    render(<AdminVerificationsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review student' }));
    await screen.findByRole('img', { name: 'Student ID card for Nisha Rao' });
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));

    expect(screen.getByText('Enter a rejection reason between 5 and 500 characters.')).toBeInTheDocument();
    expect(apiMocks.reject).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Rejection reason/), { target: { value: 'Image is blurry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText("Nisha Rao's student ID card was rejected.")).toBeInTheDocument();
    expect(apiMocks.reject).toHaveBeenCalledWith(attempt.attempt_id, 'Image is blurry');
    await waitFor(() => expect(apiMocks.pending).toHaveBeenCalledTimes(2));
    expect(useAppStore.getState().pendingVerificationCount).toBe(0);
  });
});
