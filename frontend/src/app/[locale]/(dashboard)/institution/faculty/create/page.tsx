'use client';

import { useTranslations } from 'next-intl';
import { FacultyForm } from '@/features/faculty/components/faculty-form';

export default function CreateFacultyPage() {
  const t = useTranslations('dashboard.institution.faculty.create');
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
        <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight">{t('title')}</h1>
      </div>
      <FacultyForm mode="create" />
    </div>
  );
}
