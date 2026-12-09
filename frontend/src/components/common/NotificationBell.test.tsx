import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { NotificationDto } from '@/services/api/notificationsApi';
import { NotificationItem } from '@/types';
import { NotificationBell } from './NotificationBell';

const notices: NotificationDto[] = [
  {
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
  },
  {
    notification_id: 18,
    user_id: 4,
    notification_type: 'verification_approved',
    title: 'Verification approved',
    message: 'Your student ID has been verified.',
    related_entity_type: 'student',
    related_entity_id: 11,
    is_read: false,
    created_at: '2026-12-08T08:00:00Z',
    read_at: null,
  },
];

const firstNotification: NotificationItem = {
  notificationId: notices[0].notification_id,
  notificationType: notices[0].notification_type,
  title: notices[0].title,
  message: notices[0].message,
  relatedEntityType: notices[0].related_entity_type,
  relatedEntityId: notices[0].related_entity_id,
  isRead: notices[0].is_read,
  createdAt: notices[0].created_at,
  readAt: notices[0].read_at,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function pageResponse(items: NotificationDto[]) {
  return jsonResponse({ items, total: items.length, page: 1, page_size: 100 });
}

describe('NotificationBell', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.getState().clearNotifications();
    useAppStore.setState({
      activeRole: 'student',
      currentStudentId: 'student-1',
      notifications: [],
      notificationsOwner: null,
      notificationsLoading: false,
      notificationsError: null,
      notificationActionIds: [],
      notificationsMarkingAll: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('shows a loading state while the first notification request is pending', async () => {
    let resolveRequest!: (response: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => {
      resolveRequest = resolve;
    }));
    vi.stubGlobal('fetch', fetchMock);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(screen.getByRole('status')).toHaveTextContent('Loading notifications...');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest(pageResponse([notices[0]]));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(await screen.findByRole('button', { name: 'Order ready, unread' })).toBeInTheDocument();
  });

  it('loads notifications and displays the unread count and backend fields', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(pageResponse(notices)));
    render(<NotificationBell />);

    const trigger = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    fireEvent.click(trigger);

    expect(await screen.findByRole('button', { name: 'Order ready, unread' })).toBeInTheDocument();
    expect(screen.getByText('Your order is ready for collection.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verification approved, unread' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/notifications?page=1&page_size=100'),
      expect.any(Object)
    );
  });

  it('marks a selected notification as read without closing the dropdown', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(pageResponse(notices))
      .mockResolvedValueOnce(jsonResponse({ ...notices[0], is_read: true, read_at: '2026-12-09T08:05:00Z' })));
    render(<NotificationBell />);

    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Order ready, unread' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument());
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Order ready, read' })).toBeInTheDocument();
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/notifications/17/read'),
      expect.objectContaining({ method: 'PATCH' })
    );
  });

  it('marks all notifications read and immediately clears the unread count', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(pageResponse(notices))
      .mockResolvedValueOnce(jsonResponse({ updated: 2 })));
    render(<NotificationBell />);

    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Order ready, read' })).toBeInTheDocument();
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/notifications/read-all'),
      expect.objectContaining({ method: 'PATCH' })
    );
  });

  it('refreshes every 60 seconds and clears the interval on unmount', async () => {
    const fetchMock = vi.fn().mockResolvedValue(pageResponse([notices[0]]));
    vi.stubGlobal('fetch', fetchMock);
    vi.useFakeTimers();
    const view = render(<NotificationBell />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    view.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows backend failures without hiding the retry action', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ detail: 'Notifications are temporarily unavailable.' }, 503)
    ));
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Notifications are temporarily unavailable.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('clears notification state when the account changes or logs out', () => {
    const store = useAppStore.getState();
    store.setNotificationsOwner('student:student-1');
    useAppStore.setState({ notifications: [firstNotification] });
    store.setNotificationsOwner('student:student-2');

    expect(useAppStore.getState().notifications).toEqual([]);
    expect(useAppStore.getState().notificationsOwner).toBe('student:student-2');

    useAppStore.setState({ notifications: [firstNotification] });
    useAppStore.getState().logout();
    expect(useAppStore.getState().notifications).toEqual([]);
    expect(useAppStore.getState().notificationsOwner).toBeNull();
  });
});
