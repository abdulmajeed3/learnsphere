import api from '@/lib/axios';

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  inputTokens: number;
  outputTokens: number;
}

export const aiApi = {
  chat: (
    lessonId: string,
    message: string,
    history: ChatHistoryItem[] = [],
  ): Promise<ChatResponse> =>
    api.post<ChatResponse>(`/ai/chat/${lessonId}`, { message, history }).then((r) => r.data),
};
