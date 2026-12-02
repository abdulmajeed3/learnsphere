import api from '@/lib/axios';
import type { Announcement } from '@/types';

export const announcementsApi = {
  getByCourse: (courseId: string) =>
    api.get<Announcement[]>(`/announcements/course/${courseId}`).then((r) => r.data),

  create: (courseId: string, data: { title: string; body: string }) =>
    api.post<Announcement>(`/announcements/course/${courseId}`, data).then((r) => r.data),

  delete: (announcementId: string) =>
    api.delete(`/announcements/${announcementId}`).then((r) => r.data),
};
