import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from './authApi';
import { apiSession } from './session';
import { backend2Api } from './backend2Api';
import { ApiError } from '@/services/apiClient';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const studentResponse = {
  access_token: 'registered-token',
  token_type: 'bearer',
  expires_in: 3600,
  verification_status: 'pending',
  user: {
    user_id: 24,
    name: 'Test Student',
    email: 'test@campus.example',
    role: 'student',
    is_active: true,
    created_at: '2026-12-09T00:00:00Z',
  },
  student: {
    student_id: 24,
    university_id: 5,
    hostel_id: null,
    enrollment_number: 'ROLL-24',
    verification_status: 'pending',
    verification_method: null,
    verification_valid_until: null,
    institutional_email_verified: false,
    rejection_reason: null,
  },
};

describe('API onboarding contracts', () => {
  beforeEach(() => {
    apiSession.clear();
    vi.restoreAllMocks();
  });

  it('loads universities from the public university API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      items: [{
        id: 5,
        name: 'Campus University',
        short_name: 'CU',
        city: 'Campus',
        email_domain: 'campus.example',
        hostels: [{ id: 9, name: 'North Hostel' }],
      }],
    })));

    await expect(backend2Api.universities()).resolves.toMatchObject([
      { id: '5', name: 'Campus University', emailDomain: 'campus.example', hostels: [{ id: '9', name: 'North Hostel' }] },
    ]);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/universities'),
      expect.objectContaining({ headers: expect.any(Headers) })
    );
  });

  it('registers with backend field names and stores the returned token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(studentResponse, 201)));

    const account = await authApi.registerStudent({
      name: ' Test Student ',
      email: ' test@campus.example ',
      password: 'secure-password',
      universityId: '5',
      hostelId: '',
      studentRollNo: ' ROLL-24 ',
    });

    expect(account.role).toBe('student');
    expect(apiSession.getToken()).toBe('registered-token');
    const request = vi.mocked(fetch).mock.calls[0][1];
    expect(JSON.parse(String(request?.body))).toEqual({
      name: 'Test Student',
      email: 'test@campus.example',
      password: 'secure-password',
      university_id: 5,
      hostel_id: null,
      student_roll_no: 'ROLL-24',
    });
  });

  it('keeps pantry managers distinct while signing in through the admin portal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      access_token: 'manager-token',
      user: {
        user_id: 31,
        name: 'Pantry Manager',
        email: 'manager@campus.example',
        role: 'pantry_manager',
        is_active: true,
        created_at: '2026-12-09T00:00:00Z',
      },
      student: null,
    })));

    await expect(authApi.login('manager@campus.example', 'password', 'admin')).resolves.toMatchObject({
      role: 'pantry_manager',
      admin: { id: '31', title: 'Pantry Manager' },
    });
    expect(apiSession.getToken()).toBe('manager-token');
  });

  it('preserves backend registration validation errors for inline form display', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      detail: [{ loc: ['body', 'student_roll_no'], msg: 'String should have at least 2 characters' }],
    }, 422)));

    await expect(authApi.registerStudent({
      name: 'Test Student',
      email: 'test@campus.example',
      password: 'secure-password',
      universityId: '5',
      hostelId: '',
      studentRollNo: 'x',
    })).rejects.toMatchObject({
      message: 'student_roll_no: String should have at least 2 characters',
      fieldErrors: { student_roll_no: 'String should have at least 2 characters' },
    } satisfies Partial<ApiError>);
  });
});
