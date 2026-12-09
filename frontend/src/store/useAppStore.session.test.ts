import { afterEach, describe, expect, it, vi } from 'vitest';

const userDto = {
  user_id: 7,
  name: 'Student',
  email: 'student@campus.example',
  role: 'student',
  is_active: true,
  created_at: '2026-12-09T00:00:00Z',
};

const studentDto = {
  student_id: 7,
  university_id: 3,
  hostel_id: null,
  enrollment_number: 'ROLL-7',
  verification_status: 'verified',
  verification_method: 'institutional_email',
  verification_valid_until: null,
  institutional_email_verified: true,
  rejection_reason: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  window.sessionStorage.clear();
});

describe('API session restoration', () => {
  it('restores a user and server verification status from sessionStorage after module reload', async () => {
    vi.stubEnv('VITE_APP_MODE', 'api');
    window.sessionStorage.setItem('swiggy-campus-pantry-access-token', 'restored-token');
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ user: userDto, student: studentDto, verification_status: 'verified' }));
      }
      if (url.endsWith('/students/status')) {
        return Promise.resolve(jsonResponse({
          status: 'verified',
          rejection_reason: null,
          institutional_email_verified: true,
          verification_method: 'institutional_email',
          valid_until: null,
          attempts_used: 0,
          attempts_remaining: 5,
          document_review_status: null,
          document_rejection_reason: null,
          document_submitted_at: null,
        }));
      }
      return Promise.resolve(jsonResponse({ detail: `Unexpected request ${url}` }, 404));
    }));

    vi.resetModules();
    const [{ useAppStore }, { apiSession }] = await Promise.all([
      import('./useAppStore'),
      import('@/services/api/session'),
    ]);

    expect(apiSession.getToken()).toBe('restored-token');
    await useAppStore.getState().restoreApiSession();
    expect(useAppStore.getState().activeRole).toBe('student');
    expect(useAppStore.getState().students[0]).toMatchObject({
      verificationStatus: 'verified',
      verificationMethod: 'institutional_email',
    });

    useAppStore.getState().logout();
    expect(window.sessionStorage.getItem('swiggy-campus-pantry-access-token')).toBeNull();
    expect(useAppStore.getState().activeRole).toBeNull();
  });

  it('clears an expired token and keeps the session signed out', async () => {
    vi.stubEnv('VITE_APP_MODE', 'api');
    window.sessionStorage.setItem('swiggy-campus-pantry-access-token', 'expired-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ detail: 'Token has expired' }, 401)
    ));

    vi.resetModules();
    const [{ useAppStore }, { apiSession }] = await Promise.all([
      import('./useAppStore'),
      import('@/services/api/session'),
    ]);
    await useAppStore.getState().restoreApiSession();

    expect(apiSession.getToken()).toBeNull();
    expect(window.sessionStorage.getItem('swiggy-campus-pantry-access-token')).toBeNull();
    expect(useAppStore.getState().activeRole).toBeNull();
  });

  it('restores pantry-manager role without elevating it to admin', async () => {
    vi.stubEnv('VITE_APP_MODE', 'api');
    window.sessionStorage.setItem('swiggy-campus-pantry-access-token', 'manager-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      user: {
        user_id: 8,
        name: 'Pantry Manager',
        email: 'manager@campus.example',
        role: 'pantry_manager',
        is_active: true,
        created_at: '2026-12-09T00:00:00Z',
      },
      student: null,
    })));

    vi.resetModules();
    const [{ useAppStore }, { apiSession }] = await Promise.all([
      import('./useAppStore'),
      import('@/services/api/session'),
    ]);

    await useAppStore.getState().restoreApiSession();
    expect(useAppStore.getState().activeRole).toBe('pantry_manager');
    expect(useAppStore.getState().adminAccount?.title).toBe('Pantry Manager');

    useAppStore.getState().logout();
    expect(apiSession.getToken()).toBeNull();
    expect(useAppStore.getState().activeRole).toBeNull();
  });
});
