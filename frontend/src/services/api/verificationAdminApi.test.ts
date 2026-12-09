import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { verificationAdminApi } from './verificationAdminApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('admin verification API contracts', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('admin-session-token');
  });

  it('loads the documented pending review list with admin authentication', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])));

    await expect(verificationAdminApi.pending()).resolves.toEqual([]);

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/verifications/pending'),
      expect.objectContaining({
        headers: expect.objectContaining({ get: expect.any(Function) }),
      })
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer admin-session-token');
  });

  it('retrieves the private ID-card image using the authenticated document endpoint', async () => {
    const image = new Blob(['image-bytes'], { type: 'image/png' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(image, {
      headers: { 'Content-Type': 'image/png' },
    })));

    const result = await verificationAdminApi.document(41);

    expect(result.type).toBe('image/png');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/verifications/41/document'),
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer admin-session-token');
  });

  it('approves with no request body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      message: 'Student verification approved successfully',
      attempt_id: 41,
      student_id: 12,
      status: 'verified',
    })));

    await verificationAdminApi.approve(41);

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/verifications/41/approve'),
      expect.objectContaining({ method: 'POST', body: undefined })
    );
  });

  it('rejects with the documented reason field', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      message: 'Student verification rejected',
      attempt_id: 41,
      student_id: 12,
      status: 'rejected',
      reason: 'Image is unclear',
    })));

    await verificationAdminApi.reject(41, 'Image is unclear');

    const request = vi.mocked(fetch).mock.calls[0][1];
    expect(request?.method).toBe('POST');
    expect(JSON.parse(String(request?.body))).toEqual({ reason: 'Image is unclear' });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });
});
