import { apiClient, type ApiResultWithMeta } from '@/lib/api/client';

export interface SupportMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  crisis: boolean;
  createdAt: string;
}

export interface SupportThread {
  threadId: string | null;
  messages: SupportMessage[];
}

export interface SupportSendResult {
  threadId: string;
  userMessage: SupportMessage;
  reply: SupportMessage;
}

export interface SupportAlert {
  id: string;
  status: 'new' | 'acknowledged';
  excerpts: string[];
  student: {
    fullName: string;
    email: string;
    rollNumber: string | null;
    yearOfStudy: number | null;
    semesterLabel: string;
  };
  suggestedFaculty: { fullName: string; gender: string | null } | null;
  emailSentTo: string[];
  notifiedAt: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
}

export const supportApi = {
  thread() {
    return apiClient.get<SupportThread>('/support/thread');
  },
  send(content: string) {
    return apiClient.post<SupportSendResult>('/support/messages', { content });
  },
  deleteThread() {
    return apiClient.delete<{ deleted: boolean }>('/support/thread');
  },
  alerts(params: { status?: 'new' | 'acknowledged'; page?: number; limit?: number } = {}) {
    const search = new URLSearchParams();
    if (params.status) search.set('status', params.status);
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    const query = search.toString();
    return apiClient.getWithMeta<{ items: SupportAlert[] }>(
      `/support/alerts${query ? `?${query}` : ''}`,
    );
  },
  acknowledge(alertId: string) {
    return apiClient.patch<{ id: string; status: string }>(
      `/support/alerts/${alertId}/acknowledge`,
    );
  },
};

export type SupportAlertListResult = ApiResultWithMeta<{ items: SupportAlert[] }>;
