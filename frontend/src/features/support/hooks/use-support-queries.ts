'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supportApi } from '../services/support-api';

export const supportKeys = {
  all: ['support'] as const,
  thread: () => [...supportKeys.all, 'thread'] as const,
  alerts: (status?: string) => [...supportKeys.all, 'alerts', status ?? 'all'] as const,
};

export function useSupportThread(enabled = true) {
  return useQuery({
    queryKey: supportKeys.thread(),
    queryFn: () => supportApi.thread(),
    enabled,
  });
}

export function useSendSupportMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => supportApi.send(content),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: supportKeys.thread() });
    },
  });
}

export function useDeleteSupportThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => supportApi.deleteThread(),
    onSuccess: async () => {
      queryClient.setQueryData(supportKeys.thread(), { threadId: null, messages: [] });
    },
  });
}

export function useSupportAlerts(status?: 'new' | 'acknowledged') {
  return useQuery({
    queryKey: supportKeys.alerts(status),
    queryFn: () => supportApi.alerts({ status, limit: 50 }),
  });
}

export function useAcknowledgeSupportAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alertId: string) => supportApi.acknowledge(alertId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: supportKeys.all });
    },
  });
}
