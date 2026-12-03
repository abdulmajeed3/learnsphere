import api from '@/lib/axios';
import type { Notification, PaginatedResponse } from '@/types';

export const notificationsApi = {
  getAll: (page = 1) =>
    api
      .get<PaginatedResponse<Notification>>('/notifications', { params: { page } })
      .then((r) => r.data),

  getUnreadCount: () =>
    api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data),

  markRead: (id: string) =>
    api.patch<Notification>(`/notifications/${id}/read`).then((r) => r.data),

  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};
