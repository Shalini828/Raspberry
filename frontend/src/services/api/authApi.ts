/**
 * API-mode authentication against the FastAPI auth routes.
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
  verification_method: string | null;
  verification_valid_until: string | null;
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
  | { role: 'pantry_manager'; admin: AdminAccount }
  | { role: 'attendant'; attendant: AttendantAccount };

export interface RegisterStudentInput {
  name: string;
  email: string;
  password: string;
  universityId: string;
  hostelId: string;
  studentRollNo: string;
}

const VERIFICATION_STATUSES: VerificationStatus[] = ['pending', 'verified', 'rejected', 'under_review', 'expired'];

function toVerificationStatus(value: string): VerificationStatus {
  return (VERIFICATION_STATUSES as string[]).includes(value) ? (value as VerificationStatus) : 'pending';
}

function toVerificationMethod(value: string | null | undefined): StudentAccount['verificationMethod'] {
  return value === 'id_card' || value === 'institutional_email' ? value : null;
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
        verificationMethod: toVerificationMethod(student.verification_method),
        verificationValidUntil: student.verification_valid_until ?? undefined,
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
  if (user.role === 'admin' || user.role === 'pantry_manager') {
    return {
      role: user.role,
      admin: {
        id: toId(user.user_id),
        name: user.name,
        email: user.email,
        title: user.role === 'pantry_manager' ? 'Pantry Manager' : 'Administrator',
      },
    };
  }
  throw new Error('This account has an unsupported role.');
}

export const authApi = {
  /** Signs in and keeps the short-lived access token in this tab's session. */
  async login(email: string, password: string, expectedRole: UserRole): Promise<ApiAccount> {
    const res = await api.post<TokenResponseDto>('/auth/login', { email: email.trim(), password });
    const account = toAccount(res.user, res.student);
    const accountMatchesPortal = expectedRole === 'admin'
      ? account.role === 'admin' || account.role === 'pantry_manager'
      : account.role === expectedRole;
    if (!accountMatchesPortal) {
      throw new Error(`This account is a ${res.user.role.replace('_', ' ')} account. Use the matching login tab.`);
    }
    apiSession.setToken(res.access_token);
    return account;
  },

  async registerStudent(input: RegisterStudentInput): Promise<ApiAccount & { role: 'student' }> {
    const res = await api.post<TokenResponseDto>('/auth/register', {
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
      university_id: Number(input.universityId),
      hostel_id: input.hostelId ? Number(input.hostelId) : null,
      student_roll_no: input.studentRollNo.trim(),
    });
    const account = toAccount(res.user, res.student);
    if (account.role !== 'student') throw new Error('Registration did not return a student account.');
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
