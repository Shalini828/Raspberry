import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verificationApi } from './verificationApi';
import { apiSession } from './session';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('student verification API', () => {
  beforeEach(() => {
    apiSession.setToken('student-token');
    vi.restoreAllMocks();
  });

  it('requests status and an email OTP using documented routes', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        status: 'pending',
        rejection_reason: null,
        institutional_email_verified: false,
        verification_method: null,
        valid_until: null,
        attempts_used: 0,
        attempts_remaining: 5,
        document_review_status: null,
        document_rejection_reason: null,
        document_submitted_at: null,
      }))
      .mockResolvedValueOnce(jsonResponse({
        message: 'Verification code sent',
        sent_to: 's***@campus.example',
        expires_in_seconds: 600,
        dev_otp: '123456',
      }));
    vi.stubGlobal('fetch', fetchMock);

    const status = await verificationApi.status();
    const otp = await verificationApi.requestEmailOtp();

    expect(status.attempts_remaining).toBe(5);
    expect(otp.sent_to).toBe('s***@campus.example');
    expect(fetchMock.mock.calls[0][0]).toContain('/students/status');
    expect(fetchMock.mock.calls[1][0]).toContain('/students/verify/email/request');
  });

  it('confirms the six-digit OTP and returns the backend expiry message unchanged', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        verification_status: 'verified',
        verification_method: 'institutional_email',
        institutional_email_verified: true,
        rejection_reason: null,
      }))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Your code has expired. Please request a new one.' }, 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(verificationApi.confirmEmailOtp('123456')).resolves.toMatchObject({
      verification_method: 'institutional_email',
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ otp: '123456' });
    await expect(verificationApi.confirmEmailOtp('123456')).rejects.toThrow(
      'Your code has expired. Please request a new one.'
    );
  });

  it('uploads the ID card as multipart FormData without overriding its boundary', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      status: 'under_review',
      message: 'Enrollment number not found in university records',
      match_score: null,
      attempts_remaining: 4,
    }));
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['image'], 'student-id.png', { type: 'image/png' });

    await expect(verificationApi.uploadIdCard(file)).resolves.toMatchObject({
      status: 'under_review',
      attempts_remaining: 4,
    });

    const [url, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(url).toContain('/students/verify/id-card');
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get('file')).toBe(file);
    expect(headers.get('Content-Type')).toBeNull();
    expect(headers.get('Authorization')).toBe('Bearer student-token');
  });
});
