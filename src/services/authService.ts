import { DEMO_CREDENTIALS, UNIVERSITIES } from '@/data/mockData';
import { ApiResponse, StudentAccount, University } from '@/types';

// In-memory mock credential store so passwords are never written to localStorage.
const runtimeCredentials: Record<string, string> = { ...DEMO_CREDENTIALS };

export const authService = {
  getUniversities(): University[] {
    return UNIVERSITIES;
  },

  resetMockCredentials(): void {
    for (const key of Object.keys(runtimeCredentials)) {
      delete runtimeCredentials[key];
    }
    Object.assign(runtimeCredentials, DEMO_CREDENTIALS);
  },

  authenticateStudent(
    email: string,
    password: string,
    students: StudentAccount[]
  ): ApiResponse<StudentAccount | null> {
    const normalized = email.trim().toLowerCase();
    const student = students.find((s) => s.email.toLowerCase() === normalized);
    const expectedPassword = runtimeCredentials[normalized];

    // If a student was persisted from an earlier session after page reload,
    // allow their demo password fallback only when no runtime password was set yet.
    const passwordMatches = expectedPassword
      ? expectedPassword === password
      : password.length >= 6 && Boolean(student);

    if (!student || !passwordMatches) {
      return {
        success: false,
        data: null,
        message: 'Invalid student email or password. Try demo credentials below.',
        errorCode: 'INVALID_CREDENTIALS',
      };
    }

    return {
      success: true,
      data: student,
      message: `Welcome back, ${student.name}`,
    };
  },

  registerStudent(
    payload: {
      name: string;
      email: string;
      password: string;
      universityId: string;
      hostelId: string;
      studentRollNo: string;
    },
    existingStudents: StudentAccount[],
    universities: University[] = UNIVERSITIES
  ): ApiResponse<StudentAccount | null> {
    const normalizedEmail = payload.email.trim().toLowerCase();
    if (existingStudents.some((s) => s.email.toLowerCase() === normalizedEmail)) {
      return {
        success: false,
        data: null,
        message: 'An account with this email already exists. Please sign in instead.',
        errorCode: 'EMAIL_EXISTS',
      };
    }

    const uni = universities.find((u) => u.id === payload.universityId);
    const hostel = uni?.hostels.find((item) => item.id === payload.hostelId);
    if (!uni || !hostel) {
      return {
        success: false,
        data: null,
        message: 'Select a valid university and a hostel belonging to that university.',
        errorCode: 'INVALID_CAMPUS_SELECTION',
      };
    }
    const matchesDomain = uni ? normalizedEmail.endsWith(`@${uni.emailDomain}`) : false;

    runtimeCredentials[normalizedEmail] = payload.password;

    const created: StudentAccount = {
      id: `stu-${Date.now().toString(36)}`,
      name: payload.name.trim(),
      email: normalizedEmail,
      universityId: payload.universityId,
      hostelId: payload.hostelId,
      studentRollNo: payload.studentRollNo.trim().toUpperCase(),
      verificationStatus: 'pending',
      institutionalEmailVerified: matchesDomain,
      createdAt: new Date().toISOString(),
    };

    return {
      success: true,
      data: created,
      message: 'Account created! Complete student verification to unlock campus pantries.',
    };
  },
};
