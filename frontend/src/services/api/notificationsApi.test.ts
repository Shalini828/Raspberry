import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { NotificationDto, notificationsApi } from './notificationsApi';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const notification: NotificationDto = {
  notification_id: 17,
  user_id: 4,
  notification_type: 'order_ready',
  title: 'Order ready',
  message: 'Your order is ready for collection.',
  related_entity_type: 'order',
  related_entity_id: 72,
  is_read: false,
  created_at: '2026-12-09T08:00:00Z',
  read_at: null,
};

describe('notifications API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  it('loads all pages using the backend page contract and authenticated user scope', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      ...notification,
      notification_id: notification.notification_id + index,
    }));
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        items: firstPage,
        total: 101,
        page: 1,
        page_size: 100,
      }))
      .mockResolvedValueOnce(jsonResponse({
        items: [{ ...notification, notification_id: 117 }],
        total: 101,
        page: 2,
        page_size: 100,
      })));

    const items = await notificationsApi.list();

    expect(items).toHaveLength(101);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/notifications?page=1&page_size=100'),
      expect.any(Object)
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/notifications?page=2&page_size=100'),
      expect.any(Object)
    );
    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer session-token');
    expect(String(vi.mocked(fetch).mock.calls[0][0])).not.toContain('user_id');
  });

  it('uses bodyless authenticated PATCH requests for individual and all-read actions', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ ...notification, is_read: true, read_at: '2026-12-09T08:01:00Z' }))
      .mockResolvedValueOnce(jsonResponse({ updated: 3 })));

    const updated = await notificationsApi.markRead(17);
    const allRead = await notificationsApi.markAllRead();

    expect(updated.is_read).toBe(true);
    expect(allRead.updated).toBe(3);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/notifications/17/read'),
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/notifications/read-all'),
      expect.objectContaining({ method: 'PATCH' })
    );
    for (const [, options] of vi.mocked(fetch).mock.calls) {
      expect((options?.headers as Headers).get('Authorization')).toBe('Bearer session-token');
    }
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });
});
