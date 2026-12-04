'use client';

import { useTranslations } from 'next-intl';
import { StudentForm } from '@/features/student/components/student-form';

export default function CreateStudentPage() {
  const t = useTranslations('dashboard.institution.students.create');
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
        <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight">{t('title')}</h1>
      </div>
      <StudentForm mode="create" />
    </div>
  );
}
