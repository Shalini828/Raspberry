/**
 * Minimal real sign-in for API mode: POST /auth/login + GET /auth/me.
 * Registration and ID verification are Person 1's flows and are not wired here yet.
 */
import { api } from '@/services/apiClient';
import { apiSession } from '@/services/api/session';
import { toId } from '@/services/api/backend2Api';
import { AdminAccount, AttendantAccount, StudentAccount, UserRole, VerificationStatus } from '@/types';

interface UserDto {
  user_id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string | null;
}

interface StudentProfileDto {
  student_id: number;
  university_id: number;
  hostel_id: number | null;
  enrollment_number: string;
  verification_status: string;
  institutional_email_verified: boolean;
  rejection_reason: string | null;
}

interface TokenResponseDto {
  access_token: string;
  user: UserDto;
  student: StudentProfileDto | null;
}

interface MeResponseDto {
  user: UserDto;
  student: StudentProfileDto | null;
}

export type ApiAccount =
  | { role: 'student'; student: StudentAccount }
  | { role: 'admin'; admin: AdminAccount }
  | { role: 'attendant'; attendant: AttendantAccount };

const VERIFICATION_STATUSES: VerificationStatus[] = ['pending', 'verified', 'rejected', 'under_review', 'expired'];

function toVerificationStatus(value: string): VerificationStatus {
  return (VERIFICATION_STATUSES as string[]).includes(value) ? (value as VerificationStatus) : 'pending';
}

function toAccount(user: UserDto, student: StudentProfileDto | null): ApiAccount {
  if (user.role === 'student') {
    if (!student) throw new Error('This student account has no student profile yet.');
    return {
      role: 'student',
      student: {
        id: toId(user.user_id),
        name: user.name,
        email: user.email,
        universityId: toId(student.university_id),
        hostelId: toId(student.hostel_id),
        studentRollNo: student.enrollment_number,
        verificationStatus: toVerificationStatus(student.verification_status),
        institutionalEmailVerified: student.institutional_email_verified,
        rejectionReason: student.rejection_reason ?? undefined,
        createdAt: user.created_at ?? new Date().toISOString(),
      },
    };
  }
  if (user.role === 'attendant') {
    return {
      role: 'attendant',
      attendant: {
        id: toId(user.user_id),
        name: user.name,
        email: user.email,
        assignedPantryId: '', // filled from the pantries the server lets this attendant manage
        shift: '',
      },
    };
  }
  // admin and pantry_manager both use the admin console; the server enforces what each may do.
  return {
    role: 'admin',
    admin: {
      id: toId(user.user_id),
      name: user.name,
      email: user.email,
      title: user.role === 'pantry_manager' ? 'Pantry Manager' : 'Administrator',
    },
  };
}

export const authApi = {
  /** Signs in and keeps the token in memory. `expectedRole` is the portal tab the user chose. */
  async login(email: string, password: string, expectedRole: UserRole): Promise<ApiAccount> {
    const res = await api.post<TokenResponseDto>('/auth/login', { email: email.trim(), password });
    const account = toAccount(res.user, res.student);
    const portal = expectedRole === 'pantry_manager' ? 'admin' : expectedRole;
    if (account.role !== portal) {
      throw new Error(`This account is a ${res.user.role.replace('_', ' ')} account. Use the matching login tab.`);
    }
    apiSession.setToken(res.access_token);
    return account;
  },

  async me(): Promise<ApiAccount> {
    const res = await api.get<MeResponseDto>('/auth/me');
    return toAccount(res.user, res.student);
  },

  logout(): void {
    apiSession.clear();
  },
};
