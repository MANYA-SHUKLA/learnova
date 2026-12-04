'use client';

import { PERMISSIONS } from '@learnova/constants';
import { Card, CardDescription, CardHeader, CardTitle, Skeleton } from '@learnova/ui';
import { useTranslations } from 'next-intl';
import { PermissionGate } from '@/components/shared/protected-route';
import { EmptyState } from '@/features/institution';
import { useQuestionBanks, useQuestionList } from '@/features/quiz';

export default function FacultyQuestionBankPage() {
  const t = useTranslations('dashboard.faculty.questionBank');
  const banksQuery = useQuestionBanks();
  const questionsQuery = useQuestionList({ page: 1, limit: 15 });
  const banks = banksQuery.data?.items ?? [];
  const questions = questionsQuery.data?.items ?? [];

  return (
    <PermissionGate permission={PERMISSIONS.QUIZ_READ} enforce>
      <div className="space-y-8">
        <div>
          <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {t('title')}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">{t('description')}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="border-border/80 rounded-2xl">
            <CardHeader>
              <CardDescription>{t('banks')}</CardDescription>
              <CardTitle className="text-2xl">
                {banksQuery.isLoading ? <Skeleton className="h-8 w-10" /> : banks.length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/80 rounded-2xl">
            <CardHeader>
              <CardDescription>{t('questions')}</CardDescription>
              <CardTitle className="text-2xl">
                {questionsQuery.isLoading ? (
                  <Skeleton className="h-8 w-10" />
                ) : (
                  (questionsQuery.data?.meta.total ?? questions.length)
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {questions.length === 0 && !questionsQuery.isLoading ? (
          <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
        ) : (
          <div className="space-y-3">
            {questions.map((q) => (
              <Card key={q.id} className="border-border/80 rounded-2xl p-4">
                <p className="line-clamp-2 font-medium">{q.question}</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  {q.questionType} · {q.difficulty} · {q.marks} {t('marks')}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PermissionGate>
  );
}
