import { api, apiRequest } from '@/services/apiClient';

export interface NotificationDto {
  notification_id: number;
  user_id: number;
  notification_type: string;
  title: string;
  message: string;
  related_entity_type: string | null;
  related_entity_id: number | null;
  is_read: boolean;
  created_at: string | null;
  read_at: string | null;
}

interface NotificationPageDto {
  items: NotificationDto[];
  total: number;
  page: number;
  page_size: number;
}

interface MarkAllReadDto {
  updated: number;
}

export const notificationsApi = {
  async list(): Promise<NotificationDto[]> {
    const items: NotificationDto[] = [];
    let page = 1;
    let total = 0;

    do {
      const result = await api.get<NotificationPageDto>(
        `/notifications?page=${page}&page_size=100`
      );
      items.push(...result.items);
      total = result.total;
      page += 1;
      if (result.items.length === 0) break;
    } while (items.length < total);

    return items;
  },

  markRead(notificationId: number): Promise<NotificationDto> {
    return apiRequest<NotificationDto>(`/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  },

  markAllRead(): Promise<MarkAllReadDto> {
    return apiRequest<MarkAllReadDto>('/notifications/read-all', {
      method: 'PATCH',
    });
  },
};
