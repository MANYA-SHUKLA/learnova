'use client';

import { PERMISSIONS } from '@learnova/constants';
import { Card, CardDescription, CardHeader, CardTitle, Skeleton } from '@learnova/ui';
import { GraduationCap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PermissionGate } from '@/components/shared/protected-route';
import { displayName, EmptyState, ErrorState, useSemesters } from '@/features/institution';
import { useStudentGradebookDashboard } from '@/features/gradebook';
import { gradebookApi } from '@/features/gradebook/services/gradebook-api';
import { useQuery } from '@tanstack/react-query';

export default function StudentSemesterPage() {
  const t = useTranslations('dashboard.student.gradebook');
  const dashQuery = useStudentGradebookDashboard();
  const semestersCatalog = useSemesters({ limit: 50 });
  const semesterQuery = useQuery({
    queryKey: ['gradebook', 'semester'],
    queryFn: () => gradebookApi.semesterGrades(),
    staleTime: 60_000,
  });

  const dash = dashQuery.data;
  const semesters = semesterQuery.data?.items ?? [];

  return (
    <PermissionGate permission={PERMISSIONS.GRADEBOOK_READ} enforce>
      <div className="space-y-8">
        <div>
          <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Semester Results
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Aggregated semester GPA and credit totals from published course grades.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              label: 'Semester GPA',
              value: dash?.semesterGpa != null ? dash.semesterGpa.toFixed(2) : '—',
            },
            { label: 'CGPA', value: dash?.cgpa != null ? dash.cgpa.toFixed(2) : '—' },
            { label: 'Published courses', value: dash?.publishedCourses },
          ].map((stat) => (
            <Card key={stat.label} className="border-border/80 rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-2xl">
                  {dashQuery.isLoading ? <Skeleton className="h-8 w-12" /> : (stat.value ?? '—')}
                </CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Semester breakdown</CardTitle>
            <CardDescription>Credit-weighted GPA per academic semester</CardDescription>
          </CardHeader>
          {semesterQuery.isError ? (
            <div className="p-6">
              <ErrorState message={t('error')} onRetry={() => semesterQuery.refetch()} />
            </div>
          ) : semesterQuery.isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : semesters.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={GraduationCap}
                title="No semester grades"
                description="Semester GPA is computed after course grades are published."
              />
            </div>
          ) : (
            <div className="divide-border/60 divide-y">
              {semesters.map((row) => (
                <div key={row.id} className="flex items-center justify-between p-4 text-sm">
                  <span>
                    {displayName(
                      semestersCatalog.data?.items,
                      row.semesterId,
                      (semester) => semester.name,
                    ) ?? 'Semester'}
                  </span>
                  <span>
                    GPA {row.semesterGpa != null ? row.semesterGpa.toFixed(2) : '—'} ·{' '}
                    {row.earnedCredits}/{row.totalCredits} credits
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PermissionGate>
  );
}
