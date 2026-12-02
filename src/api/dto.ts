import type {
  Hostel, StudentAccount, University, UserRole, VerificationStatus,
} from '@/types';

// =====================================================================
// DTOs: mirror backend/app/schemas/*.py exactly (snake_case, number ids)
// =====================================================================

export interface UserDto {
  user_id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string | null;
}

export interface StudentProfileDto {
  student_id: number;
  university_id: number;
  hostel_id: number | null;
  enrollment_number: string;
  verification_status: VerificationStatus;
  verification_method: string | null;
  verification_valid_until: string | null;
  institutional_email_verified: boolean;
  rejection_reason: string | null;
}

/** POST /auth/register, POST /auth/login */
export interface TokenResponseDto {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserDto;
  verification_status: VerificationStatus | null;
  student: StudentProfileDto | null;   // added to the backend in step 6
}

/** GET /auth/me */
export interface MeResponseDto {
  user: UserDto;
  verification_status: VerificationStatus | null;
  student: StudentProfileDto | null;
}

export interface HostelDto {
  id: number;
  name: string;
}

/** GET /universities -> { items: UniversityDto[] } */
export interface UniversityDto {
  id: number;
  name: string;
  short_name: string | null;
  city: string | null;
  email_domain: string | null;
  hostels: HostelDto[];
}

/** Standard list envelope (BACKEND_INTEGRATION.md) */
export interface ListResponseDto<T> {
  items: T[];
  total?: number;
  page?: number;
  page_size?: number;
}

// Request bodies

export interface RegisterRequestDto {
  name: string;
  email: string;
  password: string;
  university_id: number;
  hostel_id: number | null;
  student_roll_no: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

// =====================================================================
// Mappers: backend -> frontend types
// =====================================================================

/** Backend ids are numbers, frontend ids are strings. */
export const toId = (id: number | null | undefined): string => (id == null ? '' : String(id));

/** Frontend string id -> backend number. Throws early instead of sending NaN. */
export function toApiId(id: string): number {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`"${id}" is not a backend id. Is this still mock data?`);
  }
  return n;
}

export function toHostel(dto: HostelDto, universityId: number): Hostel {
  return {
    id: toId(dto.id),
    name: dto.name,
    blockCode: '',            // backend has no block code yet
    universityId: toId(universityId),
  };
}

export function toUniversity(dto: UniversityDto): University {
  return {
    id: toId(dto.id),
    name: dto.name,
    shortName: dto.short_name ?? dto.name,
    city: dto.city ?? '',
    emailDomain: dto.email_domain ?? '',
    hostels: dto.hostels.map((h) => toHostel(h, dto.id)),
  };
}

/** user + student profile (from login/register/me) -> StudentAccount */
export function toStudentAccount(user: UserDto, student: StudentProfileDto): StudentAccount {
  return {
    id: toId(student.student_id),
    name: user.name,
    email: user.email,
    universityId: toId(student.university_id),
    hostelId: toId(student.hostel_id),
    studentRollNo: student.enrollment_number,
    verificationStatus: student.verification_status,
    institutionalEmailVerified: student.institutional_email_verified,
    rejectionReason: student.rejection_reason ?? undefined,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}