import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { UNIVERSITIES } from '@/data/mockData';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { isApiMode } from '@/services/apiClient';
import { canStudentShop } from '@/utils/studentVerification';

export const StudentProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const selectStudentDemoAccount = useAppStore((s) => s.selectStudentDemoAccount);
  const logout = useAppStore((s) => s.logout);

  const student = students.find((s) => s.id === currentStudentId);
  if (!student) return null;
  const canShop = canStudentShop(student.verificationStatus, student.verificationMethod, isApiMode());
  const emailOnlyVerified =
    isApiMode() &&
    student.verificationStatus === 'verified' &&
    student.verificationMethod === 'institutional_email';

  const university = UNIVERSITIES.find((u) => u.id === student.universityId);
  const hostel = university?.hostels.find((h) => h.id === student.hostelId);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-orange-strong text-2xl font-extrabold text-white">
              {student.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-ink-primary">{student.name}</h1>
                <Badge
                  variant={
                    canShop
                      ? 'success'
                      : student.verificationStatus === 'rejected'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {emailOnlyVerified ? 'EMAIL VERIFIED · ID REQUIRED' : student.verificationStatus.toUpperCase()}
                </Badge>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
                <Mail className="h-3.5 w-3.5 text-ink-muted" />
                {student.email} • Roll No: {student.studentRollNo}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                <Building2 className="h-3.5 w-3.5 text-brand-orange-hover" />
                {university?.name} • {hostel?.name}
              </p>
              <p className="mt-2 max-w-xl text-sm text-ink-secondary">
                {emailOnlyVerified
                  ? 'Your institutional email is confirmed. Submit an ID card before you can access pantry shopping.'
                  : canShop
                    ? 'Your student ID is verified and you can place pantry orders.'
                  : student.verificationStatus === 'pending'
                    ? 'Verification is pending. Pantry ordering remains unavailable until review is complete.'
                    : 'Verification was not approved. Review your details or submit the required information again.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/student/verification')}
              leftIcon={<BadgeCheck className="h-4 w-4 text-brand-orange-hover" />}
            >
              Verification Status
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                logout();
                navigate('/');
              }}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-brand-orange-hover" />
          <h2 className="text-base font-bold text-ink-primary">
            Switch Demo Student Persona
          </h2>
        </div>
        <p className="text-xs text-ink-secondary">
          Demonstrate how verified, pending, and rejected student states behave with Campus Pantry access rules.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {students.map((stu) => (
            <button
              key={stu.id}
              type="button"
              onClick={() => {
                selectStudentDemoAccount(stu.id);
                if (stu.verificationStatus !== 'verified') {
                  navigate('/student/verification');
                }
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                stu.id === student.id
                  ? 'border-brand-orange bg-brand-orange-light/50'
                  : 'border-surface-border bg-surface-canvas hover:border-brand-orange/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink-primary truncate">{stu.name}</p>
                <ShieldCheck className="h-4 w-4 shrink-0 text-ink-muted" />
              </div>
              <p className="mt-1 truncate text-xs text-ink-muted">{stu.email}</p>
              <div className="mt-2">
                <Badge
                  variant={
                    stu.verificationStatus === 'verified'
                      ? 'success'
                      : stu.verificationStatus === 'pending'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {stu.verificationStatus}
                </Badge>
              </div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};
