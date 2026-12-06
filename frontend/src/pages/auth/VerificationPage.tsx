import React, { useState } from 'react';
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
import { UNIVERSITIES } from '@/data/mockData';
import { useAppStore } from '@/store/useAppStore';

export const VerificationPage: React.FC = () => {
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
