'use client';

import { PERMISSIONS } from '@learnova/constants';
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
import { BarChart3, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { PermissionGate } from '@/components/shared/protected-route';
import { CourseSelect } from '@/components/shared/entity-selects';
import { displayName, EmptyState, ErrorState } from '@/features/institution';
import { useStudentList } from '@/features/student';
import { useCourseList } from '@/features/course';
import { ProgressStatCards, formatPercent, useFacultyProgressDashboard } from '@/features/progress';

export default function FacultyProgressPage() {
  const t = useTranslations('dashboard.faculty.progress');
  const [courseId, setCourseId] = useState('');

  const coursesQuery = useCourseList({ page: 1, limit: 50, sortBy: 'title', sortOrder: 'asc' });
  const studentsQuery = useStudentList({ page: 1, limit: 100 });
  const studentLabel = (id: string) =>
    displayName(studentsQuery.data?.items, id, (student) => student.fullName) ?? 'Student';
  const courses = coursesQuery.data?.items ?? [];

  useEffect(() => {
    if (!courseId && courses.length > 0) {
      setCourseId(courses[0]!.id);
    }
  }, [courseId, courses]);

  const dashboardQuery = useFacultyProgressDashboard(courseId, Boolean(courseId));
  const data = dashboardQuery.data;

  const stats = data
    ? [
        {
          id: 'average',
          label: t('stats.averageProgress'),
          value: formatPercent(data.averageProgress),
          icon: BarChart3,
        },
        {
          id: 'started',
          label: t('stats.started'),
          value: data.studentsStarted,
          icon: Users,
        },
        {
          id: 'inProgress',
          label: t('stats.inProgress'),
          value: data.studentsInProgress,
        },
        {
          id: 'completed',
          label: t('stats.completed'),
          value: data.studentsCompleted,
        },
      ]
    : [];

  return (
    <PermissionGate permission={PERMISSIONS.PROGRESS_READ} enforce>
      <div className="space-y-8">
        <div>
          <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {t('title')}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">{t('description')}</p>
        </div>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('selectTitle')}</CardTitle>
            <CardDescription>{t('selectDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <CourseSelect
              className="sm:max-w-md sm:flex-1"
              value={courseId}
              disabled={coursesQuery.isLoading || courses.length === 0}
              onChange={setCourseId}
            />
            <Button
              variant="outline"
              className="sm:mb-0.5"
              disabled={!courseId || dashboardQuery.isFetching}
              onClick={() => void dashboardQuery.refetch()}
            >
              {t('load')}
            </Button>
          </CardContent>
        </Card>

        {!courseId ? (
          <EmptyState
            illustration="inbox"
            title={t('emptyTitle')}
            description={t('emptyDescription')}
          />
        ) : dashboardQuery.isError ? (
          <ErrorState
            message={
              dashboardQuery.error instanceof Error ? dashboardQuery.error.message : t('loadError')
            }
            onRetry={() => void dashboardQuery.refetch()}
          />
        ) : (
          <>
            <ProgressStatCards items={stats} loading={dashboardQuery.isLoading} />

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/80 rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{t('topLearners')}</CardTitle>
                  <CardDescription>{t('topLearnersDescription')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dashboardQuery.isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-xl" />
                    ))
                  ) : (data?.topLearners.length ?? 0) === 0 ? (
                    <p className="text-muted-foreground text-sm">{t('noLearners')}</p>
                  ) : (
                    data?.topLearners.map((learner) => (
                      <div
                        key={learner.studentId}
                        className="border-border/70 flex items-center justify-between rounded-xl border px-3 py-2.5"
                      >
                        <p className="truncate text-sm font-medium">
                          {studentLabel(learner.studentId)}
                        </p>
                        <Badge variant="secondary">
                          {formatPercent(learner.progressPercentage)}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/80 rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{t('leastActive')}</CardTitle>
                  <CardDescription>{t('leastActiveDescription')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dashboardQuery.isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-xl" />
                    ))
                  ) : (data?.leastActive.length ?? 0) === 0 ? (
                    <p className="text-muted-foreground text-sm">{t('noLearners')}</p>
                  ) : (
                    data?.leastActive.map((learner) => (
                      <div
                        key={learner.studentId}
                        className="border-border/70 flex items-center justify-between rounded-xl border px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {studentLabel(learner.studentId)}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {learner.lastAccessedAt
                              ? learner.lastAccessedAt.slice(0, 10)
                              : t('neverAccessed')}
                          </p>
                        </div>
                        <Badge variant="outline">{formatPercent(learner.progressPercentage)}</Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </PermissionGate>
  );
}
