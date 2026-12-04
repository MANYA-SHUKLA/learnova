'use client';

import { Button, Card, Input, Skeleton } from '@learnova/ui';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/features/notification';

export default function NotificationsPage() {
  const t = useTranslations('dashboard.notifications');
  const [search, setSearch] = useState('');
  const listQuery = useNotificationsQuery({ q: search || undefined });
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();
  const deleteMutation = useDeleteNotificationMutation();
  const items = listQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{t('description')}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={markAllMutation.isPending}
          onClick={() => {
            void markAllMutation.mutateAsync();
          }}
        >
          {t('markAllRead')}
        </Button>
      </div>

      <Input
        placeholder={t('search')}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
        }}
      />

      {listQuery.isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : items.length === 0 ? (
        <Card className="border-border/80 text-muted-foreground rounded-2xl p-6 text-sm">
          {t('empty')}
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className={`border-border/80 rounded-2xl p-4 ${item.read ? '' : 'border-primary/30 bg-primary/5'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-muted-foreground mt-1 text-sm">{item.body}</p>
                  <p className="text-muted-foreground mt-2 text-xs uppercase tracking-wide">
                    {item.type.replaceAll('_', ' ')}
                  </p>
                </div>
                <div className="flex gap-1">
                  {!item.read ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void markReadMutation.mutateAsync(item.id);
                      }}
                    >
                      {t('markRead')}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t('delete')}
                    onClick={() => {
                      void deleteMutation.mutateAsync(item.id);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
