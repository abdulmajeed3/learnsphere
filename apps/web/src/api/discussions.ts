import api from '@/lib/axios';
import type { DiscussionThread, DiscussionReply, PaginatedResponse } from '@/types';

export const discussionsApi = {
  listThreads: (courseId: string, page = 1) =>
    api
      .get<PaginatedResponse<DiscussionThread>>(`/discussions/course/${courseId}`, {
        params: { page },
      })
      .then((r) => r.data),

  getThread: (threadId: string) =>
    api.get<DiscussionThread>(`/discussions/${threadId}`).then((r) => r.data),

  createThread: (courseId: string, data: { title: string; body: string }) =>
    api.post<DiscussionThread>(`/discussions/course/${courseId}`, data).then((r) => r.data),

  deleteThread: (threadId: string) =>
    api.delete(`/discussions/${threadId}`).then((r) => r.data),

  pinThread: (threadId: string) =>
    api.patch<DiscussionThread>(`/discussions/${threadId}/pin`).then((r) => r.data),

  unpinThread: (threadId: string) =>
    api.patch<DiscussionThread>(`/discussions/${threadId}/unpin`).then((r) => r.data),

  createReply: (threadId: string, body: string) =>
    api.post<DiscussionReply>(`/discussions/${threadId}/replies`, { body }).then((r) => r.data),

  deleteReply: (replyId: string) =>
    api.delete(`/discussions/replies/${replyId}`).then((r) => r.data),

  markAnswer: (replyId: string) =>
    api.patch<DiscussionReply>(`/discussions/replies/${replyId}/answer`).then((r) => r.data),
};
