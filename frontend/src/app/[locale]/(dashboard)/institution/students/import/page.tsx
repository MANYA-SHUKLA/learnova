'use client';

import { APP_ROUTES, PERMISSIONS } from '@learnova/constants';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Spinner,
} from '@learnova/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { PermissionGate } from '@/components/shared/protected-route';
import { studentApi, useStudentImportMutation } from '@/features/student';
import { ApiClientError } from '@/lib/api/client';
import { Link, useRouter } from '@/lib/i18n/routing';
import type { StudentImportPreview } from '@learnova/types';

function parseCsv(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return row;
  });
}

export default function StudentImportPage() {
  const t = useTranslations('dashboard.institution.students.import');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const importMutation = useStudentImportMutation();
  const [preview, setPreview] = useState<StudentImportPreview | null>(null);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [importMode, setImportMode] = useState<'create_only' | 'upsert'>('upsert');
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runPreview = async (parsed: Record<string, string>[], mode: 'create_only' | 'upsert') => {
    try {
      const result = await studentApi.previewImport(parsed, mode);
      setPreview(result);
    } catch (err) {
      setPreview(null);
      setError(err instanceof ApiClientError ? err.message : t('previewFailed'));
    }
  };

  const onFile = async (file: File | null) => {
    setFileName(file?.name ?? null);
    if (!file) return;
    setError(null);
    const text = await file.text();
    const parsed = parseCsv(text);
    setRows(parsed);
    await runPreview(parsed, importMode);
  };

  const onModeChange = (mode: 'create_only' | 'upsert') => {
    setImportMode(mode);
    if (rows.length > 0) {
      setError(null);
      void runPreview(rows, mode);
    }
  };

  const onImport = async () => {
    setError(null);
    try {
      await importMutation.mutateAsync({ rows, mode: importMode });
      router.push(APP_ROUTES.INSTITUTION_STUDENTS);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t('importFailed'));
    }
  };

  return (
    <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE} enforce>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="text-primary text-sm font-medium">{t('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{t('description')}</p>
        </div>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">{t('uploadTitle')}</CardTitle>
            <CardDescription>{t('uploadDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t('modeLabel')}</legend>
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'upsert'}
                    onChange={() => onModeChange('upsert')}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium">{t('modeUpsertTitle')}</span>
                    <span className="text-muted-foreground mt-0.5 block">
                      {t('modeUpsertHint')}
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'create_only'}
                    onChange={() => onModeChange('create_only')}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium">{t('modeCreateTitle')}</span>
                    <span className="text-muted-foreground mt-0.5 block">
                      {t('modeCreateHint')}
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                {t('chooseFile')}
              </Button>
              <span className="text-muted-foreground text-sm">
                {fileName ?? t('noFileChosen')}
              </span>
            </div>
            {error ? <p className="text-danger text-sm">{error}</p> : null}
            {preview ? (
              <div className="border-border bg-muted/20 space-y-2 rounded-xl border p-4 text-sm">
                <p>{t('totalRows', { count: preview.totalRows })}</p>
                <p>{t('valid', { count: preview.validRows })}</p>
                {importMode === 'upsert' && preview.createRows != null ? (
                  <p>{t('toCreate', { count: preview.createRows })}</p>
                ) : null}
                {importMode === 'upsert' && preview.updateRows != null ? (
                  <p>{t('toUpdate', { count: preview.updateRows })}</p>
                ) : null}
                <p>{t('invalid', { count: preview.invalidRows })}</p>
                <p>{t('duplicates', { count: preview.duplicates })}</p>
                {preview.errors.slice(0, 8).map((err) => (
                  <p key={`${err.row}-${err.message}`} className="text-danger">
                    {t('rowError', {
                      row: err.row,
                      field: err.field ? ` · ${err.field}` : '',
                      message: err.message,
                    })}
                  </p>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={
                  !preview ||
                  preview.invalidRows > 0 ||
                  importMutation.isPending ||
                  rows.length === 0
                }
                onClick={() => void onImport()}
              >
                {importMutation.isPending ? (
                  <>
                    <Spinner size="sm" />
                    {t('importing')}
                  </>
                ) : (
                  t('confirmImport')
                )}
              </Button>
              <Button asChild variant="outline">
                <Link href={APP_ROUTES.INSTITUTION_STUDENTS}>{tCommon('cancel')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </PermissionGate>
  );
}
