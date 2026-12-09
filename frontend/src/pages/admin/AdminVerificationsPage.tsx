import React, { useCallback, useEffect, useState } from 'react';
import { Check, Eye, RefreshCw, X } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import {
  VerificationAttempt,
  verificationAdminApi,
} from '@/services/api/verificationAdminApi';
import { useAppStore } from '@/store/useAppStore';

function formatSubmittedAt(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export const AdminVerificationsPage: React.FC = () => {
  const apiMode = isApiMode();
  const pendingCount = useAppStore((state) => state.pendingVerificationCount);
  const setPendingVerificationCount = useAppStore((state) => state.setPendingVerificationCount);
  const [attempts, setAttempts] = useState<VerificationAttempt[]>([]);
  const [loading, setLoading] = useState(apiMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAttempt, setSelectedAttempt] = useState<VerificationAttempt | null>(null);
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [decisionBusy, setDecisionBusy] = useState<'approve' | 'reject' | null>(null);

  const loadPending = useCallback(async (signal?: AbortSignal) => {
    if (!apiMode) {
      setAttempts([]);
      setLoading(false);
      setPendingVerificationCount(null);
      return false;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const pending = await verificationAdminApi.pending(signal);
      setAttempts(pending);
      setPendingVerificationCount(pending.length);
      return true;
    } catch (error) {
      if (signal?.aborted) return false;
      setLoadError(normalizeApiError(error).message);
      setPendingVerificationCount(null);
      return false;
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [apiMode, setPendingVerificationCount]);

  useEffect(() => {
    const controller = new AbortController();
    void loadPending(controller.signal);
    return () => controller.abort();
  }, [loadPending]);

  useEffect(() => {
    if (!selectedAttempt || !apiMode) return;
    let active = true;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    setDocumentUrl(null);
    setDocumentLoading(true);
    setDocumentError(null);

    void verificationAdminApi.document(selectedAttempt.attempt_id, controller.signal)
      .then((image) => {
        if (!image.type.startsWith('image/')) {
          throw new Error('The server did not return an ID-card image.');
        }
        objectUrl = URL.createObjectURL(image);
        if (active) setDocumentUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error: unknown) => {
        if (active) setDocumentError(normalizeApiError(error).message);
      })
      .finally(() => {
        if (active) setDocumentLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [apiMode, selectedAttempt]);

  const openReview = (attempt: VerificationAttempt) => {
    setSelectedAttempt(attempt);
    setRejectReason('');
    setReasonError(null);
    setActionError(null);
    setActionMessage(null);
  };

  const closeReview = () => {
    if (decisionBusy) return;
    setSelectedAttempt(null);
    setRejectReason('');
    setReasonError(null);
    setActionError(null);
  };

  const decide = async (decision: 'approve' | 'reject') => {
    if (!selectedAttempt || decisionBusy) return;
    const reason = rejectReason.trim();
    if (decision === 'reject' && (reason.length < 5 || reason.length > 500)) {
      setReasonError('Enter a rejection reason between 5 and 500 characters.');
      return;
    }

    setDecisionBusy(decision);
    setActionError(null);
    setReasonError(null);
    try {
      if (decision === 'approve') {
        await verificationAdminApi.approve(selectedAttempt.attempt_id);
      } else {
        await verificationAdminApi.reject(selectedAttempt.attempt_id, reason);
      }

      const reviewedName = selectedAttempt.student_name;
      setAttempts((current) => current.filter((item) => item.attempt_id !== selectedAttempt.attempt_id));
      setPendingVerificationCount(Math.max(0, attempts.length - 1));
      setSelectedAttempt(null);
      setActionMessage(
        decision === 'approve'
          ? `${reviewedName}'s student ID card was approved.`
          : `${reviewedName}'s student ID card was rejected.`
      );
      await loadPending();
    } catch (error) {
      setActionError(normalizeApiError(error).message);
    } finally {
      setDecisionBusy(null);
    }
  };

  const countLabel = apiMode && pendingCount !== null ? pendingCount : '—';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary">Student Verification Queue</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Review student ID cards that need a manual decision.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {apiMode && (
            <Button
              size="sm"
              variant="outline"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              isLoading={loading}
              disabled={loading}
              onClick={() => void loadPending()}
            >
              Refresh
            </Button>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-surface-border bg-white px-4 py-3">
            <span className="text-sm font-semibold text-ink-secondary">Pending</span>
            <Badge variant={pendingCount ? 'warning' : 'neutral'}>{countLabel}</Badge>
          </div>
        </div>
      </header>

      {actionMessage && (
        <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
          {actionMessage}
        </p>
      )}

      {!apiMode ? (
        <EmptyState
          title="Verification queue is unavailable in demo mode"
          description="Connect to the backend in API mode to review real student ID-card submissions."
        />
      ) : loading ? (
        <LoadingSpinner label="Loading pending student verifications..." />
      ) : loadError ? (
        <div role="alert" className="rounded-card border border-status-danger/25 bg-status-danger-bg p-4 text-sm text-status-danger">
          <p className="font-semibold">Unable to load the verification queue.</p>
          <p className="mt-1">{loadError}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void loadPending()}>
            Try again
          </Button>
        </div>
      ) : attempts.length === 0 ? (
        <EmptyState
          title="No pending student verifications"
          description="New ID-card submissions that need manual review will appear here."
          actionLabel="Refresh queue"
          onAction={() => void loadPending()}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {attempts.map((attempt) => {
            const submittedAt = formatSubmittedAt(attempt.submitted_at);
            return (
              <Card key={attempt.attempt_id} className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-ink-primary">{attempt.student_name}</h3>
                    <p className="mt-0.5 break-all text-xs text-ink-secondary">{attempt.student_email}</p>
                  </div>
                  <Badge variant="warning">Pending review</Badge>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-ink-muted">Student ID</dt>
                    <dd className="font-medium text-ink-primary">#{attempt.student_id}</dd>
                  </div>
                  {attempt.enrollment_number && (
                    <div>
                      <dt className="text-xs font-semibold text-ink-muted">Enrollment number</dt>
                      <dd className="break-all font-medium text-ink-primary">{attempt.enrollment_number}</dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold text-ink-muted">University</dt>
                    <dd className="font-medium text-ink-primary">{attempt.university}</dd>
                  </div>
                  {submittedAt && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold text-ink-muted">Submitted</dt>
                      <dd className="font-medium text-ink-primary">{submittedAt}</dd>
                    </div>
                  )}
                  {typeof attempt.match_score === 'number' && Number.isFinite(attempt.match_score) && (
                    <div>
                      <dt className="text-xs font-semibold text-ink-muted">Match score</dt>
                      <dd className="font-medium text-ink-primary">{attempt.match_score}</dd>
                    </div>
                  )}
                  {attempt.decision_reason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold text-ink-muted">Review reason</dt>
                      <dd className="text-ink-primary">{attempt.decision_reason}</dd>
                    </div>
                  )}
                </dl>

                <Button
                  className="mt-auto w-full"
                  variant="outline"
                  leftIcon={<Eye className="h-4 w-4" />}
                  onClick={() => openReview(attempt)}
                >
                  Review student
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedAttempt)}
        onClose={closeReview}
        title="Review student ID card"
        subtitle="Confirm the student details against the submitted document."
        maxWidth="xl"
      >
        {selectedAttempt && (
          <div className="space-y-5">
            <section aria-label="Student details" className="grid gap-3 rounded-xl bg-surface-canvas p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-ink-muted">Student</p>
                <p className="font-bold text-ink-primary">{selectedAttempt.student_name}</p>
                <p className="break-all text-sm text-ink-secondary">{selectedAttempt.student_email}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink-muted">University</p>
                <p className="font-semibold text-ink-primary">{selectedAttempt.university}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink-muted">Student ID</p>
                <p className="font-semibold text-ink-primary">#{selectedAttempt.student_id}</p>
              </div>
              {selectedAttempt.enrollment_number && (
                <div>
                  <p className="text-xs font-semibold text-ink-muted">Enrollment number</p>
                  <p className="break-all font-semibold text-ink-primary">{selectedAttempt.enrollment_number}</p>
                </div>
              )}
            </section>

            {(selectedAttempt.match_score !== null ||
              selectedAttempt.decision_reason ||
              selectedAttempt.extracted_data) && (
              <section aria-label="Automatic match information" className="space-y-2 rounded-xl border border-surface-border p-4">
                <h4 className="text-sm font-bold text-ink-primary">Automatic match information</h4>
                {typeof selectedAttempt.match_score === 'number' && Number.isFinite(selectedAttempt.match_score) && (
                  <p className="text-sm text-ink-secondary">Match score: {selectedAttempt.match_score}</p>
                )}
                {selectedAttempt.decision_reason && (
                  <p className="text-sm text-ink-secondary">Reason: {selectedAttempt.decision_reason}</p>
                )}
                {selectedAttempt.extracted_data?.name_on_card && (
                  <p className="text-sm text-ink-secondary">
                    Name on card: {selectedAttempt.extracted_data.name_on_card}
                  </p>
                )}
                {typeof selectedAttempt.extracted_data?.enrollment_found === 'boolean' && (
                  <p className="text-sm text-ink-secondary">
                    Enrollment match: {selectedAttempt.extracted_data.enrollment_found ? 'Found' : 'Not found'}
                  </p>
                )}
              </section>
            )}

            <section aria-label="Submitted ID-card image">
              <h4 className="mb-2 text-sm font-bold text-ink-primary">Submitted ID card</h4>
              {documentLoading ? (
                <LoadingSpinner label="Loading private ID-card image..." />
              ) : documentError ? (
                <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
                  {documentError}
                </p>
              ) : documentUrl ? (
                <img
                  src={documentUrl}
                  alt={`Student ID card for ${selectedAttempt.student_name}`}
                  className="mx-auto max-h-[50vh] w-full rounded-xl border border-surface-border bg-surface-canvas object-contain"
                />
              ) : (
                <p className="rounded-control bg-surface-canvas px-3 py-2 text-sm text-ink-muted">
                  The ID-card image is not available.
                </p>
              )}
            </section>

            <div className="space-y-2">
              <label htmlFor="verification-rejection-reason" className="block text-sm font-semibold text-ink-primary">
                Rejection reason <span className="text-status-danger">(required to reject)</span>
              </label>
              <textarea
                id="verification-rejection-reason"
                value={rejectReason}
                maxLength={500}
                rows={3}
                aria-invalid={Boolean(reasonError)}
                aria-describedby={reasonError ? 'verification-rejection-error' : 'verification-rejection-hint'}
                onChange={(event) => {
                  setRejectReason(event.target.value);
                  setReasonError(null);
                }}
                className="w-full resize-y rounded-xl border border-surface-border px-3 py-2 text-sm text-ink-primary focus:border-brand-orange-strong focus:outline-none focus:ring-2 focus:ring-brand-orange-light"
              />
              {reasonError ? (
                <p id="verification-rejection-error" role="alert" className="text-xs font-medium text-status-danger">
                  {reasonError}
                </p>
              ) : (
                <p id="verification-rejection-hint" className="text-xs text-ink-muted">
                  Provide 5–500 characters. {rejectReason.length}/500
                </p>
              )}
            </div>

            {actionError && (
              <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
                {actionError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-surface-border pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={Boolean(decisionBusy)} onClick={closeReview}>
                Close
              </Button>
              <Button
                variant="danger"
                leftIcon={<X className="h-4 w-4" />}
                isLoading={decisionBusy === 'reject'}
                disabled={Boolean(decisionBusy) || documentLoading || !documentUrl}
                onClick={() => void decide('reject')}
              >
                Reject
              </Button>
              <Button
                variant="success"
                leftIcon={<Check className="h-4 w-4" />}
                isLoading={decisionBusy === 'approve'}
                disabled={Boolean(decisionBusy) || documentLoading || !documentUrl}
                onClick={() => void decide('approve')}
              >
                Approve
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
