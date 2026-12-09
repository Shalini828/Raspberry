import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCheck, Clock3, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useAppStore } from '@/store/useAppStore';
import { formatDateTime } from '@/utils/format';
import { isApiMode } from '@/services/apiClient';

let notificationPollSubscribers = 0;
let notificationPollTimer: number | null = null;
let pollNotifications: (() => Promise<void>) | null = null;

function subscribeToNotificationPolling(fetchNotifications: () => Promise<void>): () => void {
  notificationPollSubscribers += 1;
  pollNotifications = fetchNotifications;
  if (notificationPollTimer === null) {
    notificationPollTimer = window.setInterval(() => {
      void pollNotifications?.();
    }, 60_000);
  }

  return () => {
    notificationPollSubscribers -= 1;
    if (notificationPollSubscribers === 0 && notificationPollTimer !== null) {
      window.clearInterval(notificationPollTimer);
      notificationPollTimer = null;
      pollNotifications = null;
    }
  };
}

export const NotificationBell: React.FC = () => {
  const activeRole = useAppStore((state) => state.activeRole);
  const currentStudentId = useAppStore((state) => state.currentStudentId);
  const attendantAccount = useAppStore((state) => state.attendantAccount);
  const adminAccount = useAppStore((state) => state.adminAccount);
  const notifications = useAppStore((state) => state.notifications);
  const notificationsOwner = useAppStore((state) => state.notificationsOwner);
  const notificationsLoading = useAppStore((state) => state.notificationsLoading);
  const notificationsError = useAppStore((state) => state.notificationsError);
  const notificationActionIds = useAppStore((state) => state.notificationActionIds);
  const notificationsMarkingAll = useAppStore((state) => state.notificationsMarkingAll);
  const setNotificationsOwner = useAppStore((state) => state.setNotificationsOwner);
  const fetchNotifications = useAppStore((state) => state.fetchNotifications);
  const markNotificationRead = useAppStore((state) => state.markNotificationRead);
  const markAllNotificationsRead = useAppStore((state) => state.markAllNotificationsRead);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const apiMode = isApiMode();

  const accountIdentity = activeRole === 'student'
    ? currentStudentId
    : activeRole === 'attendant'
      ? attendantAccount?.id || attendantAccount?.email
      : activeRole === 'admin' || activeRole === 'pantry_manager'
        ? adminAccount?.id || adminAccount?.email
        : null;
  const ownerKey = activeRole && accountIdentity ? `${activeRole}:${accountIdentity}` : null;
  const visibleNotifications = notificationsOwner === ownerKey ? notifications : [];
  const unreadCount = visibleNotifications.filter((item) => !item.isRead).length;

  useEffect(() => {
    setNotificationsOwner(ownerKey);
    if (!apiMode || !ownerKey) return undefined;

    void fetchNotifications();
    return subscribeToNotificationPolling(fetchNotifications);
  }, [apiMode, fetchNotifications, ownerKey, setNotificationsOwner]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const markSelectedRead = (notificationId: number) => {
    void markNotificationRead(notificationId);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-surface-border bg-white text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange-strong"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only" aria-live="polite">
          {unreadCount} unread notifications
        </span>
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-status-danger px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id={panelId}
          aria-labelledby={`${panelId}-heading`}
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-card border border-surface-border bg-white shadow-elevated"
        >
          <div className="flex items-center justify-between gap-3 border-b border-surface-border px-4 py-3">
            <div className="min-w-0">
              <h2 id={`${panelId}-heading`} className="text-sm font-extrabold text-ink-primary">
                Notifications
              </h2>
              <p className="text-xs text-ink-muted">
                {unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}
              </p>
            </div>
            {apiMode && unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="shrink-0 px-2"
                disabled={notificationsMarkingAll || notificationActionIds.length > 0}
                isLoading={notificationsMarkingAll}
                leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                onClick={() => void markAllNotificationsRead()}
              >
                Mark all as read
              </Button>
            )}
          </div>

          {notificationsError && (
            <div role="alert" className="flex items-start gap-2 border-b border-status-danger/20 bg-status-danger-bg px-4 py-2.5 text-xs text-status-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notificationsError}</span>
            </div>
          )}

          {!apiMode ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-6 w-6 text-ink-muted" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-ink-primary">Notifications unavailable</p>
              <p className="mt-1 text-xs text-ink-muted">Connect to the Campus Pantry service to load notifications.</p>
            </div>
          ) : notificationsLoading && visibleNotifications.length === 0 ? (
            <LoadingSpinner label="Loading notifications..." />
          ) : visibleNotifications.length === 0 ? (
            notificationsError ? (
              <div className="px-4 py-5 text-center">
                <p className="text-sm font-semibold text-ink-primary">Could not load notifications</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  isLoading={notificationsLoading}
                  onClick={() => void fetchNotifications()}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <div className="px-3 py-4">
                <EmptyState
                  icon={<Bell className="h-6 w-6" />}
                  title="No notifications yet"
                  description="Updates from your Campus Pantry account will appear here."
                />
              </div>
            )
          ) : (
            <ul className="max-h-[min(65vh,28rem)] overflow-y-auto divide-y divide-surface-border">
              {visibleNotifications.map((notification) => {
                const isMarkingRead = notificationActionIds.includes(notification.notificationId);
                return (
                  <li key={notification.notificationId}>
                    <button
                      type="button"
                      aria-label={`${notification.title}${notification.isRead ? ', read' : ', unread'}`}
                      onClick={() => markSelectedRead(notification.notificationId)}
                      disabled={isMarkingRead || notificationsMarkingAll}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-orange-strong disabled:cursor-wait ${
                        notification.isRead ? 'bg-white' : 'bg-brand-orange-light/40'
                      }`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.isRead ? 'bg-surface-border' : 'bg-brand-orange-strong'
                      }`} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink-primary">{notification.title}</span>
                        <span className="mt-0.5 block whitespace-normal break-words text-xs leading-relaxed text-ink-secondary">
                          {notification.message}
                        </span>
                        <span className="mt-1.5 flex items-center gap-1 text-[11px] text-ink-muted">
                          <Clock3 className="h-3 w-3" aria-hidden="true" />
                          {notification.createdAt ? formatDateTime(notification.createdAt) : 'Time unavailable'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
