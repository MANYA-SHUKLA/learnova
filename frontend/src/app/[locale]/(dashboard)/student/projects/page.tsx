'use client';

import { APP_ROUTES, PERMISSIONS } from '@learnova/constants';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@learnova/ui';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { PermissionGate } from '@/components/shared/protected-route';
import { EmptyState, ErrorState } from '@/features/institution';
import {
  formatDueDate,
  formatProjectStatus,
  formatProjectType,
  STUDENT_MY_TEAM,
  useMyProjects,
  useStudentProjectDashboard,
} from '@/features/project';
import { Link } from '@/lib/i18n/routing';

export default function StudentProjectsPage() {
  const t = useTranslations('dashboard.student.projects');
  const [page, setPage] = useState(1);

  const params = useMemo(
    () => ({
      page,
      limit: 20,
      sortBy: 'dueDate',
      sortOrder: 'asc' as const,
    }),
    [page],
  );

  const listQuery = useMyProjects(params);
  const dashQuery = useStudentProjectDashboard();
  const rows = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const dash = dashQuery.data;

  return (
    <PermissionGate permission={PERMISSIONS.PROJECT_READ} enforce>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
            <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {t('title')}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">{t('description')}</p>
          </div>
          <Button asChild variant="outline">
            <Link href={STUDENT_MY_TEAM}>{t('myTeams')}</Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {[
            { label: t('stats.myProjects'), value: dash?.myProjects },
            { label: t('stats.currentTeam'), value: dash?.currentTeam?.teamName ?? '—' },
            { label: t('stats.milestones'), value: dash?.milestones?.length },
            { label: t('stats.upcomingDeadlines'), value: dash?.upcomingDeadlines?.length },
            { label: t('stats.submissionHistory'), value: dash?.submissionHistory?.length },
            { label: t('stats.reviewFeedback'), value: dash?.reviewFeedback?.length },
          ].map((stat) => (
            <Card key={stat.label} className="border-border/80 rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-2xl">
                  {dashQuery.isLoading ? <Skeleton className="h-8 w-10" /> : (stat.value ?? '—')}
                </CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">{t('listTitle')}</CardTitle>
            <CardDescription>{t('listDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {listQuery.isError ? (
              <ErrorState message={t('error')} />
            ) : listQuery.isLoading ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : rows.length === 0 ? (
              <EmptyState
                illustration="inbox"
                title={t('emptyTitle')}
                description={t('emptyDescription')}
              />
            ) : (
              <ul className="divide-border divide-y rounded-xl border">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{row.title}</p>
                        <Badge variant="secondary">{formatProjectStatus(row.status)}</Badge>
                        <Badge variant="outline">{formatProjectType(row.projectType)}</Badge>
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {t('due')}: {formatDueDate(row.dueDate)} · {row.totalMarks} {t('marks')}
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link href={`${APP_ROUTES.STUDENT_PROJECTS}/${row.id}`}>{t('open')}</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {meta && meta.totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!meta.hasPrevPage}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                  }}
                >
                  {t('previous')}
                </Button>
                <span className="text-muted-foreground text-sm">
                  {meta.page} / {meta.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!meta.hasNextPage}
                  onClick={() => {
                    setPage((p) => p + 1);
                  }}
                >
                  {t('next')}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </PermissionGate>
  );
}
