import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/Select';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { INITIAL_STUDENTS, UNIVERSITIES } from '@/data/mockData';
import { isApiMode } from '@/services/apiClient';
import { backend2Api } from '@/services/api/backend2Api';
import { useAppStore } from '@/store/useAppStore';
import { University, UserRole } from '@/types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid college email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Minimum 6 characters required'),
  universityId: z.string().min(1, 'Select your university'),
  hostelId: z.string(),
  studentRollNo: z.string().min(3, 'Enter your college roll / ID number'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

// API mode: password of the demo accounts created by backend/scripts/seed_demo.py
const SEED_DEMO_PASSWORD = 'password123';
type RegisterFormValues = z.infer<typeof registerSchema>;

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { targetRole?: UserRole } | null;

  const [portalTab, setPortalTab] = useState<UserRole>(state?.targetRole || 'student');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authError, setAuthError] = useState<string | null>(null);

  const loginStudent = useAppStore((s) => s.loginStudent);
  const registerStudent = useAppStore((s) => s.registerStudent);
  const selectStudentDemoAccount = useAppStore((s) => s.selectStudentDemoAccount);
  const loginAttendant = useAppStore((s) => s.loginAttendant);
  const loginAdmin = useAppStore((s) => s.loginAdmin);
  const loginWithApi = useAppStore((s) => s.loginWithApi);
  const registerWithApi = useAppStore((s) => s.registerWithApi);
  const apiMode = isApiMode();
  const [signingIn, setSigningIn] = useState(false);
  const pantries = useAppStore((s) => s.pantries);
  const students = useAppStore((s) => s.students);
  const [registrationUniversities, setRegistrationUniversities] = useState<University[]>(
    apiMode ? [] : UNIVERSITIES
  );
  const [loadingUniversities, setLoadingUniversities] = useState(apiMode);
  const [universityLoadError, setUniversityLoadError] = useState<string | null>(null);

  const [attendantEmail, setAttendantEmail] = useState('ramesh.pantry@campuspantry.demo');
  const [attendantPantryId, setAttendantPantryId] = useState(pantries[0]?.id || '');
  const [adminEmail, setAdminEmail] = useState('kavya.ops@campuspantry.demo');
  const [staffPassword, setStaffPassword] = useState(apiMode ? SEED_DEMO_PASSWORD : '');

  /** API mode: real sign-in for any portal tab. */
  const signInWithServer = async (role: UserRole, email: string, password: string) => {
    setAuthError(null);
    setSigningIn(true);
    const res = await loginWithApi(role, email, password);
    setSigningIn(false);
    if (!res.success) {
      setAuthError(res.message);
      return;
    }
    if (role === 'student') navigate(res.verified ? '/student/home' : '/student/verification');
    else if (role === 'attendant') navigate('/attendant/overview');
    else navigate('/admin/overview');
  };

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'arjun.sharma@gbu.ac.in',
      password: 'password123',
    },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      universityId: apiMode ? '' : UNIVERSITIES[0].id,
      hostelId: apiMode ? '' : UNIVERSITIES[0].hostels[0]?.id ?? '',
      studentRollNo: '',
    },
  });

  const loadRegistrationUniversities = async () => {
    if (!apiMode) return;
    setLoadingUniversities(true);
    setUniversityLoadError(null);
    try {
      const options = await backend2Api.universities();
      setRegistrationUniversities(options);
      if (options.length === 0) setUniversityLoadError('No universities are currently available.');
      const selectedId = registerForm.getValues('universityId');
      if (!options.some((university) => university.id === selectedId)) {
        registerForm.setValue('universityId', options[0]?.id ?? '', { shouldValidate: true });
        registerForm.setValue('hostelId', options[0]?.hostels[0]?.id ?? '');
      }
    } catch (error) {
      setUniversityLoadError(error instanceof Error ? error.message : 'Could not load universities.');
    } finally {
      setLoadingUniversities(false);
    }
  };

  useEffect(() => {
    void loadRegistrationUniversities();
  }, [apiMode]);

  const selectedUniId = registerForm.watch('universityId');
  const hostelOptions = useMemo(() => {
    const uni = registrationUniversities.find((u) => u.id === selectedUniId);
    return (uni?.hostels ?? []).map((h) => ({
      value: h.id,
      label: h.blockCode ? `${h.name} (${h.blockCode})` : h.name,
    }));
  }, [registrationUniversities, selectedUniId]);

  const onLoginSubmit = (values: LoginFormValues) => {
    if (apiMode) {
      void signInWithServer('student', values.email, values.password);
      return;
    }
    setAuthError(null);
    const res = loginStudent(values.email, values.password);
    if (!res.success) {
      setAuthError(res.message);
      return;
    }
    const loggedStudent = useAppStore
      .getState()
      .students.find((s) => s.email.toLowerCase() === values.email.toLowerCase());
    if (loggedStudent?.verificationStatus === 'verified') {
      navigate('/student/home');
    } else {
      navigate('/student/verification');
    }
  };

  const onRegisterSubmit = async (values: RegisterFormValues) => {
    setAuthError(null);
    if (apiMode) {
      if (values.password.length < 8) {
        registerForm.setError('password', { message: 'Password must be at least 8 characters.' });
        return;
      }
      setSigningIn(true);
      const result = await registerWithApi(values);
      setSigningIn(false);
      if (!result.success) {
        setAuthError(result.message);
        const fields: Record<string, keyof RegisterFormValues> = {
          name: 'name',
          email: 'email',
          password: 'password',
          university_id: 'universityId',
          hostel_id: 'hostelId',
          student_roll_no: 'studentRollNo',
        };
        Object.entries(result.fieldErrors ?? {}).forEach(([field, message]) => {
          const formField = fields[field];
          if (formField) registerForm.setError(formField, { message });
        });
        return;
      }
      navigate('/student/verification');
      return;
    }
    if (!values.hostelId) {
      registerForm.setError('hostelId', { message: 'Select your hostel' });
      return;
    }
    const res = registerStudent(values);
    if (!res.success) {
      setAuthError(res.message);
      return;
    }
    navigate('/student/verification');
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <DisclaimerBanner />

      <header className="border-b border-surface-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo to="/" />
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            Back to Home
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full gap-8 lg:grid-cols-12">
          {/* Left Form Panel */}
          <Card className="p-6 sm:p-8 lg:col-span-7">
            {/* Role Portal Tabs */}
            <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-subtle p-1.5">
              {(
                [
                  { id: 'student', label: 'Student', icon: GraduationCap },
                  { id: 'attendant', label: 'Attendant', icon: Store },
                  { id: 'admin', label: 'Admin', icon: ShieldCheck },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPortalTab(id);
                    setAuthError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
                    portalTab === id
                      ? 'bg-white text-brand-orange-hover shadow-xs'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {portalTab === 'student' && (
              <>
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold text-ink-primary">
                      {authMode === 'login' ? 'Student Sign In' : 'Create Student Account'}
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      {authMode === 'login'
                        ? 'Access your university hostel pantries & QR receipts'
                        : 'Register with your university and hostel details'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'login' ? 'register' : 'login');
                      setAuthError(null);
                    }}
                    className="text-xs font-bold text-brand-orange-hover hover:underline"
                  >
                    {authMode === 'login' ? 'New student? Register' : 'Already registered? Sign In'}
                  </button>
                </div>

                {authError && (
                  <div role="alert" aria-live="assertive" className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-status-danger-bg p-3 text-xs font-medium text-status-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                {authMode === 'login' ? (
                  <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                    <Input
                      label="Institutional Email"
                      type="email"
                      placeholder="name@gbu.ac.in"
                      leftIcon={<Mail className="h-4 w-4" />}
                      error={loginForm.formState.errors.email?.message}
                      {...loginForm.register('email')}
                    />
                    <Input
                      label="Password"
                      type="password"
                      placeholder="••••••••"
                      leftIcon={<Lock className="h-4 w-4" />}
                      error={loginForm.formState.errors.password?.message}
                      {...loginForm.register('password')}
                    />
                    <Button type="submit" size="lg" className="w-full" disabled={signingIn}>
                      {signingIn ? 'Signing in…' : 'Sign In to Campus Pantry'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Full Name"
                        placeholder="e.g., Kabir Malhotra"
                        leftIcon={<User className="h-4 w-4" />}
                        error={registerForm.formState.errors.name?.message}
                        {...registerForm.register('name')}
                      />
                      <Input
                        label="Roll / Student ID"
                        placeholder="e.g., 23/ICS/102"
                        error={registerForm.formState.errors.studentRollNo?.message}
                        {...registerForm.register('studentRollNo')}
                      />
                    </div>
                    <Input
                      label="College Email"
                      type="email"
                      placeholder="you@gbu.ac.in"
                      leftIcon={<Mail className="h-4 w-4" />}
                      hint="Use @gbu.ac.in for instant domain match during verification."
                      error={registerForm.formState.errors.email?.message}
                      {...registerForm.register('email')}
                    />
                    <Input
                      label="Password"
                      type="password"
                      placeholder={apiMode ? 'Minimum 8 characters' : 'Minimum 6 characters'}
                      leftIcon={<Lock className="h-4 w-4" />}
                      error={registerForm.formState.errors.password?.message}
                      {...registerForm.register('password')}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Select
                        label="University"
                        options={registrationUniversities.map((u) => ({ value: u.id, label: u.name }))}
                        disabled={loadingUniversities || registrationUniversities.length === 0}
                        error={registerForm.formState.errors.universityId?.message}
                        {...registerForm.register('universityId', {
                          onChange: (e) => {
                            const uni = registrationUniversities.find((u) => u.id === e.target.value);
                            registerForm.setValue('hostelId', uni?.hostels[0]?.id ?? '');
                          },
                        })}
                      />
                      <Select
                        label="Hostel"
                        options={hostelOptions}
                        error={registerForm.formState.errors.hostelId?.message}
                        disabled={loadingUniversities || (apiMode && hostelOptions.length === 0)}
                        {...registerForm.register('hostelId')}
                      />
                    </div>
                    {loadingUniversities && <LoadingSpinner label="Loading universities…" />}
                    {universityLoadError && apiMode && (
                      <div className="space-y-2" role="alert">
                        <EmptyState
                          title="University list unavailable"
                          description={universityLoadError}
                          actionLabel="Retry"
                          onAction={() => void loadRegistrationUniversities()}
                        />
                      </div>
                    )}
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={signingIn || (apiMode && (loadingUniversities || registrationUniversities.length === 0))}
                      isLoading={signingIn}
                    >
                      Register & Proceed to Verification
                    </Button>
                  </form>
                )}
              </>
            )}

            {portalTab === 'attendant' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary">Pantry Attendant Login</h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Select your assigned campus pantry counter to verify student QR receipts and confirm handovers.
                  </p>
                </div>
                <Input
                  label="Attendant Email"
                  value={attendantEmail}
                  onChange={(e) => setAttendantEmail(e.target.value)}
                  leftIcon={<Mail className="h-4 w-4" />}
                />
                {apiMode && (
                  <Input
                    label="Password"
                    type="password"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" />}
                  />
                )}
                {authError && (
                  <div role="alert" aria-live="assertive" className="flex items-start gap-2 rounded-xl border border-red-200 bg-status-danger-bg p-3 text-xs font-medium text-status-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}
                {!apiMode && (
                  <Select
                    label="Assigned Pantry Counter"
                    value={attendantPantryId}
                    onChange={(e) => setAttendantPantryId(e.target.value)}
                    options={pantries
                      .filter((p) => p.status !== 'maintenance')
                      .map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))}
                  />
                )}
                <Button
                  size="lg"
                  className="w-full"
                  disabled={signingIn}
                  onClick={() => {
                    if (apiMode) {
                      void signInWithServer('attendant', attendantEmail, staffPassword);
                      return;
                    }
                    loginAttendant(attendantEmail, attendantPantryId);
                    navigate('/attendant/overview');
                  }}
                >
                  Enter Attendant Console
                </Button>
              </div>
            )}

            {portalTab === 'admin' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary">
                    Admin & Pantry Manager Login
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Access analytics, live multi-pantry inventory, expiry alerts, and student offers.
                  </p>
                </div>
                <Input
                  label="Operations Admin Email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  leftIcon={<Mail className="h-4 w-4" />}
                />
                {apiMode && (
                  <Input
                    label="Password"
                    type="password"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" />}
                  />
                )}
                {authError && (
                  <div role="alert" aria-live="assertive" className="flex items-start gap-2 rounded-xl border border-red-200 bg-status-danger-bg p-3 text-xs font-medium text-status-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}
                <Button
                  size="lg"
                  className="w-full"
                  disabled={signingIn}
                  onClick={() => {
                    if (apiMode) {
                      void signInWithServer('admin', adminEmail, staffPassword);
                      return;
                    }
                    loginAdmin(adminEmail);
                    navigate('/admin/overview');
                  }}
                >
                  Open Admin SaaS Dashboard
                </Button>
              </div>
            )}
          </Card>

          {/* Right Quick Demo Accounts Panel */}
          <div className="space-y-4 lg:col-span-5">
            <Card className="p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-orange-hover">
                1-Click Judge & Stakeholder Demo
              </p>
              <h3 className="mt-1 text-lg font-bold text-ink-primary">
                Test Any Student State Instantly
              </h3>
              <p className="mt-1 text-xs text-ink-secondary">
                Switch between pre-seeded Gautam Buddha University student accounts to test verification gating and shopping.
              </p>

              <div className="mt-4 space-y-2.5">
                {(apiMode ? INITIAL_STUDENTS : students).slice(0, 3).map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    disabled={signingIn}
                    onClick={() => {
                      if (apiMode) {
                        void signInWithServer('student', stu.email, SEED_DEMO_PASSWORD);
                        return;
                      }
                      selectStudentDemoAccount(stu.id);
                      if (stu.verificationStatus === 'verified') {
                        navigate('/student/home');
                      } else {
                        navigate('/student/verification');
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-surface-border bg-surface-canvas px-4 py-3 text-left transition hover:border-brand-orange hover:bg-brand-orange-light/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-primary">{stu.name}</p>
                      <p className="break-all text-xs text-ink-muted sm:break-normal">{stu.email}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        stu.verificationStatus === 'verified'
                          ? 'bg-status-success-bg text-status-success'
                          : stu.verificationStatus === 'pending'
                            ? 'bg-status-warning-bg text-status-warning'
                            : 'bg-status-danger-bg text-status-danger'
                      } shrink-0`}
                    >
                      {stu.verificationStatus}
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            <div className="rounded-2xl border border-ink-primary bg-ink-primary p-6 text-white shadow-soft">
              <h4 className="text-sm font-bold">FastAPI-Ready Architecture</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {apiMode ? (
                  <>Connected to the FastAPI backend. Sign-in, pantries, catalogue, stock and offers come from the server; demo accounts are created by <code className="rounded bg-white/15 px-1">scripts/seed_demo.py</code> (password <code className="rounded bg-white/15 px-1">{SEED_DEMO_PASSWORD}</code>).</>
                ) : (
                  <>All auth, pantry validation, inventory deduction, and receipt verification workflows currently run on a local mock service layer persisted in <code className="rounded bg-white/15 px-1">localStorage</code>, ready for FastAPI + JWT integration.</>
                )}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
