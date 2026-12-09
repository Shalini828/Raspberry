import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FileImage,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Input } from '@/components/common/Input';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { UNIVERSITIES } from '@/data/mockData';
import { isApiMode } from '@/services/apiClient';
import { backend2Api } from '@/services/api/backend2Api';
import { verificationApi, StudentVerificationStatus } from '@/services/api/verificationApi';
import { useAppStore } from '@/store/useAppStore';
import { getVerificationPresentation } from '@/utils/studentVerification';

const MAX_ID_CARD_BYTES = 5 * 1024 * 1024;
const ACCEPTED_ID_CARD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const ApiVerificationPage: React.FC = () => {
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const refreshStudentVerification = useAppStore((s) => s.refreshStudentVerification);
  const student = students.find((s) => s.id === currentStudentId);

  const [status, setStatus] = useState<StudentVerificationStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [universityName, setUniversityName] = useState('');
  const [emailDomain, setEmailDomain] = useState('');
  const [otp, setOtp] = useState('');
  const [otpRequest, setOtpRequest] = useState<{ sentTo: string; devOtp: string | null } | null>(null);
  const [otpSecondsRemaining, setOtpSecondsRemaining] = useState(0);
  const [emailBusy, setEmailBusy] = useState(false);
  const [idCardBusy, setIdCardBusy] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const refreshStatus = async () => {
    setStatusLoading(true);
    setStatusError(null);
    const result = await refreshStudentVerification();
    if (result) setStatus(result);
    else setStatusError(useAppStore.getState().apiStatus.error || 'Could not load verification status.');
    setStatusLoading(false);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [result, universities] = await Promise.all([
          refreshStudentVerification(),
          backend2Api.universities(),
        ]);
        if (!active) return;
        if (result) setStatus(result);
        else setStatusError(useAppStore.getState().apiStatus.error || 'Could not load verification status.');
        const university = universities.find((item) => item.id === student?.universityId);
        setUniversityName(university?.name ?? '');
        setEmailDomain(university?.emailDomain ?? '');
      } catch (error) {
        if (active) setStatusError(error instanceof Error ? error.message : 'Could not load verification details.');
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [refreshStudentVerification, student?.universityId]);

  useEffect(() => {
    if (otpSecondsRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSecondsRemaining((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSecondsRemaining > 0]);

  useEffect(() => {
    if (otpSecondsRemaining !== 0 || !otpRequest?.devOtp) return;
    setOtpRequest((current) => current ? { ...current, devOtp: null } : current);
    setOtp('');
  }, [otpSecondsRemaining, otpRequest]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  if (!student) {
    return (
      <EmptyState
        title="Student session unavailable"
        description="Sign in again to continue student verification."
        actionLabel="Go to sign in"
        onAction={() => navigate('/auth')}
      />
    );
  }

  if (statusLoading && !status) return <LoadingSpinner label="Loading your verification status…" />;

  if (statusError && !status) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <p role="alert" className="rounded-xl border border-red-200 bg-status-danger-bg p-4 text-sm text-status-danger">{statusError}</p>
        <Button onClick={() => void refreshStatus()}>Retry loading status</Button>
      </div>
    );
  }

  if (!status) return null;

  const idCardVerified = status.status === 'verified' && status.verification_method === 'id_card';
  const emailOnlyVerified = status.status === 'verified' && status.verification_method === 'institutional_email';
  const canUploadIdCard =
    status.status !== 'under_review' &&
    !idCardVerified &&
    status.attempts_remaining > 0;
  const presentation = getVerificationPresentation(status.status, status.verification_method);
  const statusLabel = presentation.label;
  const statusVariant = presentation.variant;
  const rejectionReason = status.document_rejection_reason || status.rejection_reason;

  const requestOtp = async () => {
    setEmailBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const result = await verificationApi.requestEmailOtp();
      setOtpRequest({ sentTo: result.sent_to, devOtp: result.dev_otp });
      setOtpSecondsRemaining(result.expires_in_seconds);
      setSuccessMessage(`Verification code sent to ${result.sent_to}.`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not request an email code.');
    } finally {
      setEmailBusy(false);
    }
  };

  const confirmOtp = async () => {
    if (!/^\d{6}$/.test(otp)) {
      setActionError('Enter the six-digit verification code.');
      return;
    }
    setEmailBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      await verificationApi.confirmEmailOtp(otp);
      setOtp('');
      setOtpRequest(null);
      setOtpSecondsRemaining(0);
      setSuccessMessage('Institutional email confirmed. ID-card verification is still required for shopping access.');
      await refreshStatus();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not confirm the email code.');
    } finally {
      setEmailBusy(false);
    }
  };

  const selectIdCard = (file?: File) => {
    setSelectedFile(null);
    setActionError(null);
    setSuccessMessage(null);
    if (!file) return;
    if (!ACCEPTED_ID_CARD_TYPES.includes(file.type)) {
      setActionError('Choose a JPEG, PNG or WEBP image.');
      return;
    }
    if (file.size === 0) {
      setActionError('The selected image is empty.');
      return;
    }
    if (file.size > MAX_ID_CARD_BYTES) {
      setActionError('The image must be 5 MB or smaller.');
      return;
    }
    setSelectedFile(file);
  };

  const submitIdCard = async () => {
    if (!selectedFile || !canUploadIdCard) return;
    setIdCardBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const result = await verificationApi.uploadIdCard(selectedFile);
      setSuccessMessage(result.message);
      setSelectedFile(null);
      await refreshStatus();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not submit the ID card.');
    } finally {
      setIdCardBusy(false);
    }
  };

  const emailComplete = status.institutional_email_verified;
  const idCardComplete = idCardVerified || status.status === 'under_review';
  const steps = [
    { label: 'Email', complete: emailComplete },
    { label: 'ID Card', complete: idCardComplete },
    { label: 'Result', complete: idCardVerified },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-xl font-extrabold text-ink-primary">Student Identity Verification</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {student.name} · {student.studentRollNo} · {universityName || 'Your university'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusVariant}>{statusLabel}</Badge>
            <Button size="sm" variant="outline" isLoading={statusLoading} onClick={() => void refreshStatus()}>
              Refresh status
            </Button>
          </div>
        </div>

        <ol aria-label="Verification steps" className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
          {steps.map((step, index) => (
            <li
              key={step.label}
              aria-current={step.complete ? undefined : 'step'}
              className={`rounded-xl border p-3 text-center text-xs font-bold sm:p-4 sm:text-sm ${
                step.complete
                  ? 'border-status-success/30 bg-status-success-bg text-status-success'
                  : 'border-surface-border bg-surface-canvas text-ink-secondary'
              }`}
            >
              <span className="block text-[10px] uppercase tracking-wide sm:text-xs">Step {index + 1}</span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>

        {emailOnlyVerified && (
          <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-status-warning-bg p-3 text-sm text-ink-primary">
            Your email is verified, but ID-card verification is still required. Shopping stays locked until the ID card is verified.
          </p>
        )}
        {status.status === 'under_review' && (
          <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-status-warning-bg p-3 text-sm text-ink-primary">
            Your ID card is under review. You can shop after the review result is approved.
          </p>
        )}
        {status.status === 'rejected' && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-status-danger-bg p-3 text-sm text-status-danger">
            <strong>ID-card verification was rejected.</strong>
            <p className="mt-1">{rejectionReason || 'Please review your details and try again if attempts remain.'}</p>
          </div>
        )}
        {status.status === 'expired' && (
          <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-status-warning-bg p-3 text-sm text-ink-primary">
            Your previous verification has expired. Submit a new ID card to restore access.
          </p>
        )}
        {status.attempts_remaining === 0 && !idCardVerified && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-status-danger-bg p-3 text-sm text-status-danger">
            No ID-card attempts remain. Contact the pantry admin for help.
          </p>
        )}
        {statusError && <p role="alert" className="mt-3 text-sm text-status-danger">{statusError}</p>}
        {actionError && <p role="alert" className="mt-3 rounded-xl bg-status-danger-bg p-3 text-sm text-status-danger">{actionError}</p>}
        {successMessage && <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-status-success-bg p-3 text-sm text-status-success">{successMessage}</p>}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink-primary">1. Institutional Email</h2>
              <p className="text-xs text-ink-muted">{student.email}</p>
            </div>
            <Badge variant={emailComplete ? 'success' : 'warning'}>{emailComplete ? 'Confirmed' : 'Not confirmed'}</Badge>
          </div>
          <p className="text-xs text-ink-secondary">
            University email domain: <strong>{emailDomain ? `@${emailDomain}` : 'not available'}</strong>
          </p>
          {otpRequest && (
            <div className="rounded-xl bg-surface-canvas p-3 text-xs text-ink-secondary">
              Code sent to {otpRequest.sentTo}.
              {otpSecondsRemaining > 0
                ? <> Expires in {Math.floor(otpSecondsRemaining / 60)}:{String(otpSecondsRemaining % 60).padStart(2, '0')}.</>
                : <span role="alert" className="ml-1 font-semibold text-status-danger">This code has expired. Request a new one.</span>}
              {otpRequest.devOtp && otpSecondsRemaining > 0 && <p className="mt-1 font-mono font-bold">Development code: {otpRequest.devOtp}</p>}
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              isLoading={emailBusy}
              disabled={emailBusy || emailComplete || idCardVerified}
              onClick={() => void requestOtp()}
            >
              Request OTP
            </Button>
            <Button
              isLoading={emailBusy}
              disabled={emailBusy || !otpRequest || otpSecondsRemaining <= 0 || !/^\d{6}$/.test(otp)}
              onClick={() => void confirmOtp()}
            >
              Confirm OTP
            </Button>
          </div>
          <Input
            label="Six-digit email code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            disabled={emailBusy || !otpRequest}
            hint="Email verification does not unlock shopping; ID-card verification is mandatory."
          />
        </Card>

        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink-primary">2. Student ID Card</h2>
              <p className="text-xs text-ink-muted">JPEG, PNG or WEBP · maximum 5 MB</p>
            </div>
            <Badge variant={idCardVerified ? 'success' : status.status === 'under_review' ? 'warning' : 'neutral'}>
              {idCardVerified ? 'Verified' : status.status === 'under_review' ? 'Under review' : `${status.attempts_remaining} attempts`}
            </Badge>
          </div>
          <label
            htmlFor="api-student-id-upload"
            className={`relative flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-border bg-surface-canvas px-4 py-5 text-center ${!canUploadIdCard || idCardBusy ? 'cursor-not-allowed opacity-60' : 'hover:border-brand-orange'}`}
          >
            <Upload className="h-6 w-6 text-brand-orange-hover" />
            <span className="mt-2 text-xs font-bold text-ink-primary">
              {selectedFile?.name || 'Choose a student ID-card image'}
            </span>
            <input
              id="api-student-id-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby="api-student-id-hint"
              disabled={!canUploadIdCard || idCardBusy}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              onChange={(event) => selectIdCard(event.target.files?.[0])}
            />
          </label>
          <p id="api-student-id-hint" className="text-xs text-ink-muted">
            Attempts remaining: {status.attempts_remaining}. The image is uploaded for verification and is not saved in the browser session.
          </p>
          {previewUrl && <img src={previewUrl} alt="Selected student ID card preview" className="max-h-48 w-full rounded-xl border border-surface-border object-contain" />}
          {emailOnlyVerified && (
            <p className="text-xs text-status-warning">
              The current backend may return “You are already verified” after email OTP confirmation. If so, the backend must allow ID-card verification for email-verified students before this combined flow can complete.
            </p>
          )}
          <Button
            className="w-full"
            variant="secondary"
            isLoading={idCardBusy}
            disabled={!selectedFile || !canUploadIdCard || idCardBusy}
            onClick={() => void submitIdCard()}
          >
            {idCardBusy ? 'Submitting ID card…' : 'Submit ID for Verification'}
          </Button>
        </Card>
      </div>

      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-bold text-ink-primary">3. Verification Result</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant={statusVariant}>{statusLabel}</Badge>
          {status.verification_method && <span className="text-xs text-ink-muted">Method: {status.verification_method.replace('_', ' ')}</span>}
        </div>
        <p className="mt-2 text-sm text-ink-secondary">{presentation.description}</p>
      </Card>
    </div>
  );
};

const MockVerificationPage: React.FC = () => {
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const idCardPreviews = useAppStore((s) => s.idCardPreviews);
  const submitVerification = useAppStore((s) => s.submitVerification);
  const retryVerification = useAppStore((s) => s.retryVerification);

  const student = students.find((s) => s.id === currentStudentId);
  const university = UNIVERSITIES.find((u) => u.id === student?.universityId);
  const hostel = university?.hostels.find((h) => h.id === student?.hostelId);

  const [emailOtpInput, setEmailOtpInput] = useState('482910');
  const [selectedFileName, setSelectedFileName] = useState<string>(
    student?.idCardFileName || ''
  );
  const [previewUrl, setPreviewUrl] = useState<string>(
    (currentStudentId && idCardPreviews[currentStudentId]) || ''
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!student) {
    return null;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyEmail = () => {
    submitVerification({
      institutionalEmailVerified: true,
      simulateStatus: student.verificationStatus,
    });
    setStatusMessage('Institutional email verified via simulated campus OTP.');
  };

  const handleSubmitDocuments = () => {
    submitVerification({
      institutionalEmailVerified: true,
      idCardFileName: selectedFileName || `${student.studentRollNo}_ID.png`,
      idCardPreviewUrl: previewUrl,
      simulateStatus: 'pending',
    });
    setStatusMessage('Verification packet submitted! Status is now Pending review.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Status Banner */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-ink-primary">
                Student Identity Verification
              </h1>
              {student.verificationStatus === 'verified' && (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                </Badge>
              )}
              {student.verificationStatus === 'pending' && (
                <Badge variant="warning">
                  <Clock className="h-3.5 w-3.5" /> Pending Review
                </Badge>
              )}
              {student.verificationStatus === 'rejected' && (
                <Badge variant="danger">
                  <ShieldAlert className="h-3.5 w-3.5" /> Rejected
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-secondary">
              {student.name} • {student.studentRollNo} • {university?.name} ({hostel?.name})
            </p>
          </div>

          {student.verificationStatus === 'verified' && (
            <Button onClick={() => navigate('/student/home')} rightIcon={<BadgeCheck className="h-4 w-4" />}>
              Enter Campus Pantry
            </Button>
          )}
        </div>

        {student.verificationStatus !== 'verified' && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-status-warning-bg/70 p-3.5 text-xs font-medium text-ink-primary">
            <strong>Campus Access Rule:</strong> Only verified students can scan pantry QR codes, browse live stock, or place orders. Use the verification steps or the mock simulation controls below.
          </div>
        )}

        {student.verificationStatus === 'rejected' && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-status-danger-bg p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-status-danger">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">Verification Rejected</p>
                <p className="mt-0.5 text-xs">
                  {student.rejectionReason ||
                    'Your student ID upload could not be verified. Please re-upload a clear ID card.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => {
                retryVerification();
                setStatusMessage('Verification reset to Pending. Upload your ID and re-submit.');
              }}
            >
              Retry Verification
            </Button>
          </div>
        )}

        {statusMessage && (
          <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-brand-orange-light px-3.5 py-2 text-xs font-semibold text-brand-orange-hover">
            {statusMessage}
          </p>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Step 1: Institutional Email Verification */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-orange-light text-brand-orange-hover">
                <MailCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink-primary">1. Institutional Email</h2>
                <p className="text-xs text-ink-muted">{student.email}</p>
              </div>
            </div>
            <Badge variant={student.institutionalEmailVerified ? 'success' : 'warning'}>
              {student.institutionalEmailVerified ? 'Confirmed' : 'Unverified'}
            </Badge>
          </div>

          <p className="text-xs leading-relaxed text-ink-secondary">
            Expected university domain:{' '}
            <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-semibold">
              @{university?.emailDomain}
            </code>
          </p>

          <div className="space-y-2">
            <label htmlFor="campus-otp" className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              Simulated Campus OTP
            </label>
            <div className="flex gap-2">
              <input
                id="campus-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={emailOtpInput}
                onChange={(e) => setEmailOtpInput(e.target.value)}
                className="min-w-0 w-full rounded-xl border border-surface-border px-3 py-2 font-mono text-sm focus:border-brand-orange-strong focus:outline-none"
              />
              <Button
                size="sm"
                variant={student.institutionalEmailVerified ? 'outline' : 'primary'}
                onClick={handleVerifyEmail}
              >
                {student.institutionalEmailVerified ? 'Re-Verify' : 'Verify OTP'}
              </Button>
            </div>
          </div>
        </Card>

        {/* Step 2: Student ID Card Upload */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-orange-light text-brand-orange-hover">
                <FileImage className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink-primary">2. Student ID Card</h2>
                <p className="text-xs text-ink-muted">Upload front side of college ID</p>
              </div>
            </div>
            {selectedFileName && <Badge variant="info">Attached</Badge>}
          </div>

          <label htmlFor="student-id-upload" className="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-border bg-surface-canvas px-4 py-6 text-center transition hover:border-brand-orange focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-orange-strong">
            <Upload className="h-6 w-6 text-brand-orange-hover" />
            <span className="mt-2 text-xs font-bold text-ink-primary">
              {selectedFileName ? selectedFileName : 'Click to upload Student ID (PNG/JPG)'}
            </span>
            <span id="student-id-upload-hint" className="mt-1 text-[11px] text-ink-muted">
              Mock upload — processed locally in your browser
            </span>
            <input
              id="student-id-upload"
              type="file"
              accept="image/*"
              aria-describedby="student-id-upload-hint"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={handleFileChange}
            />
          </label>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded Student ID preview"
              className="h-28 w-full rounded-xl border border-surface-border object-cover"
            />
          )}

          <Button className="w-full" variant="secondary" onClick={handleSubmitDocuments}>
            Submit ID for Verification
          </Button>
        </Card>
      </div>

      {/* Demo Mock Verification Simulator */}
      <div className="rounded-2xl border border-brand-orange-muted bg-brand-orange-light/40 p-5 shadow-soft">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-orange-hover">
              Mock Verification Controls (Demo Only)
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Simulate how the backend campus verification service approves, flags, or rejects a student application.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="success"
              onClick={() => {
                submitVerification({
                  institutionalEmailVerified: true,
                  idCardFileName: selectedFileName || 'GBU_Verified_ID.png',
                  simulateStatus: 'verified',
                });
                setStatusMessage('Student account marked Verified! Shopping access unlocked.');
              }}
            >
              Simulate Verified
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                submitVerification({ simulateStatus: 'pending' });
                setStatusMessage('Verification status set to Pending.');
              }}
            >
              Set Pending
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                submitVerification({
                  simulateStatus: 'rejected',
                  rejectionReason:
                    'Simulated rejection: Roll number on ID card did not match profile.',
                });
                setStatusMessage('Simulated rejection triggered. Use Retry Verification above.');
              }}
            >
              Simulate Rejection
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const VerificationPage: React.FC = () => {
  return isApiMode() ? <ApiVerificationPage /> : <MockVerificationPage />;
};
