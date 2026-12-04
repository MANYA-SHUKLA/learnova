'use client';

import { Button, EmptyState, PageHeader, Skeleton, StatusBadge } from '@learnova/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErrorState } from '@/features/institution';
import { useAcknowledgeSupportAlert, useSupportAlerts } from '../hooks/use-support-queries';

type AlertFilter = 'all' | 'new' | 'acknowledged';

export function CareAlertsPage() {
  const t = useTranslations('dashboard.institution.care');
  const [filter, setFilter] = useState<AlertFilter>('new');
  const status = filter === 'all' ? undefined : filter;
  const alerts = useSupportAlerts(status);
  const acknowledge = useAcknowledgeSupportAlert();

  const items = alerts.data?.data.items ?? [];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      <div className="flex gap-2">
        {(['new', 'all', 'acknowledged'] as const).map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={filter === key ? 'default' : 'outline'}
            className="rounded-full"
            onClick={() => setFilter(key)}
          >
            {t(key === 'new' ? 'filterNew' : key === 'all' ? 'filterAll' : 'filterReviewed')}
          </Button>
        ))}
      </div>

      {alerts.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </div>
      ) : alerts.isError ? (
        <ErrorState message={t('loadFailed')} onRetry={() => void alerts.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <ul className="space-y-4">
          {items.map((alert) => {
            const year =
              alert.student.yearOfStudy != null
                ? t('year', { year: alert.student.yearOfStudy })
                : t('yearMissing');
            const roll = alert.student.rollNumber
              ? t('roll', { roll: alert.student.rollNumber })
              : t('rollMissing');
            return (
              <li
                key={alert.id}
                className="border-border/70 bg-card rounded-2xl border p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-semibold">{alert.student.fullName}</p>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {year} · {alert.student.semesterLabel} · {roll}
                    </p>
                    <p className="text-muted-foreground text-sm">{alert.student.email}</p>
                  </div>
                  <StatusBadge
                    status={alert.status === 'new' ? t('statusNew') : t('acknowledged')}
                    variant={alert.status === 'new' ? 'pending' : 'approved'}
                  />
                </div>

                <div className="mt-4 space-y-2">
                  {alert.excerpts.map((excerpt, index) => (
                    <blockquote
                      key={`${alert.id}-${index}`}
                      className="rounded-xl border border-rose-200/70 bg-rose-50/70 px-4 py-3 text-sm leading-relaxed text-rose-950 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-50"
                    >
                      {excerpt}
                    </blockquote>
                  ))}
                </div>

                <div className="text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p>
                      {alert.suggestedFaculty
                        ? t('suggested', { name: alert.suggestedFaculty.fullName })
                        : t('noTeacher')}
                    </p>
                    <p className="mt-1">
                      {new Date(alert.createdAt).toLocaleString()}
                      {alert.emailSentTo.length > 0
                        ? ` · ${t('emailed', { count: alert.emailSentTo.length })}`
                        : ''}
                    </p>
                  </div>
                  {alert.status === 'new' ? (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-full"
                      disabled={acknowledge.isPending}
                      onClick={() => acknowledge.mutate(alert.id)}
                    >
                      {t('acknowledge')}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
