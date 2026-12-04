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
  DataTable,
  Input,
  PageHeader,
  StatCard,
  StatGrid,
} from '@learnova/ui';
import {
  ArrowRight,
  Download,
  Plus,
  Search,
  Upload,
  UserMinus,
  UserRound,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { DashboardPage } from '@/components/dashboard';
import { PermissionGate } from '@/components/shared/protected-route';
import { ErrorState, useOrgLabels } from '@/features/institution';
import {
  formatStudentStatus,
  useArchiveStudentMutation,
  useBulkActivateStudentMutation,
  useBulkArchiveStudentMutation,
  useBulkSuspendStudentMutation,
  useRestoreStudentMutation,
  studentKeys,
  useStudentStats,
} from '@/features/student';
import { studentApi } from '@/features/student/services/student-api';
import { fetchAllListPages } from '@/lib/api/fetch-all-pages';
import type { StudentStatus } from '@/features/student';
import { Link } from '@/lib/i18n/routing';
import { env } from '@/config/env';
import { getAccessToken } from '@/lib/auth/jwt';
import { cn } from '@/lib/utils';

const TABLE_PAGE_SIZE = 50;

const STATUS_FILTERS: (StudentStatus | 'all')[] = [
  'all',
  'active',
  'inactive',
  'suspended',
  'graduated',
  'dropped',
  'archived',
];

export default function StudentListPage() {
  const t = useTranslations('dashboard.institution.students');
  const tCommon = useTranslations('common');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StudentStatus | 'all'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  const listFilters = useMemo(
    () => ({
      q: search || undefined,
      status: status === 'all' ? undefined : status,
      ...(status === 'archived' ? { includeDeleted: true as const } : {}),
      sortBy: 'createdAt',
      sortOrder: 'desc' as const,
    }),
    [search, status],
  );

  const labels = useOrgLabels();
  const listQuery = useQuery({
    queryKey: [...studentKeys.list(listFilters), 'directory'] as const,
    queryFn: () =>
      fetchAllListPages((p, limit) => studentApi.list({ ...listFilters, page: p, limit })),
    staleTime: 30_000,
    refetchOnMount: 'always',
  });
  const statsQuery = useStudentStats();
  const archiveMutation = useArchiveStudentMutation();
  const restoreMutation = useRestoreStudentMutation();
  const bulkArchive = useBulkArchiveStudentMutation();
  const bulkActivate = useBulkActivateStudentMutation();
  const bulkSuspend = useBulkSuspendStudentMutation();

  const rows = listQuery.data?.items ?? [];
  const directoryTotal = listQuery.data?.total ?? statsQuery.data?.total ?? 0;
  const tableTotalPages = Math.max(1, Math.ceil(rows.length / TABLE_PAGE_SIZE));
  const tablePage = Math.min(page, tableTotalPages);
  const pagedRows = useMemo(() => {
    const start = (tablePage - 1) * TABLE_PAGE_SIZE;
    return rows.slice(start, start + TABLE_PAGE_SIZE);
  }, [rows, tablePage]);

  const archiveSelected = () => {
    if (!selected.length) return;
    if (!window.confirm(t('archiveConfirm', { count: selected.length }))) return;
    void bulkArchive.mutateAsync(selected).then(() => {
      setSelected([]);
    });
  };

  const downloadExport = async (format: 'csv' | 'excel' | 'pdf') => {
    const token = getAccessToken();
    const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/students/export?format=${format}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students-export.${format === 'excel' ? 'xls' : format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PermissionGate permission={PERMISSIONS.STUDENT_READ} enforce>
      <DashboardPage>
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          actions={
            <>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href={APP_ROUTES.INSTITUTION_STUDENTS_IMPORT}>
                  <Upload className="size-4" />
                  {tCommon('import')}
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href={APP_ROUTES.INSTITUTION_STUDENTS_EXPORT}>
                  <Download className="size-4" />
                  {tCommon('export')}
                </Link>
              </Button>
              <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE}>
                <Button asChild className="rounded-xl">
                  <Link href={APP_ROUTES.INSTITUTION_STUDENTS_CREATE}>
                    <Plus className="size-4" />
                    {t('addStudent')}
                  </Link>
                </Button>
              </PermissionGate>
            </>
          }
        />

        <StatGrid className="sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {statsQuery.isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <StatCard key={i} label="…" value="—" loading />
              ))
            : [
                { label: t('stats.total'), value: statsQuery.data?.total ?? 0 },
                { label: t('stats.active'), value: statsQuery.data?.active ?? 0 },
                { label: t('stats.graduated'), value: statsQuery.data?.graduated ?? 0 },
                { label: t('stats.dropped'), value: statsQuery.data?.dropped ?? 0 },
                { label: t('stats.departments'), value: statsQuery.data?.departments ?? 0 },
                { label: t('stats.newThisMonth'), value: statsQuery.data?.newThisMonth ?? 0 },
              ].map((card) => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value.toLocaleString()}
                  accent="primary"
                />
              ))}
        </StatGrid>

        <Card directory>
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-card-title">{t('directory')}</CardTitle>
              <CardDescription>
                {listQuery.isSuccess && directoryTotal > 0
                  ? t('showingAll', { count: directoryTotal })
                  : t('directoryDescription')}
              </CardDescription>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE}>
                <Button
                  type="button"
                  variant="outline"
                  className="border-danger/40 text-danger hover:bg-danger/10 rounded-xl"
                  disabled={!selected.length || bulkArchive.isPending}
                  onClick={archiveSelected}
                >
                  <UserMinus className="size-4" />
                  {t('archiveSelected')}
                  {selected.length > 0 ? ` (${selected.length})` : ''}
                </Button>
              </PermissionGate>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {listQuery.isError ? (
              <ErrorState
                message={
                  listQuery.error instanceof Error
                    ? listQuery.error.message
                    : 'Failed to load students.'
                }
                onRetry={() => void listQuery.refetch()}
              />
            ) : (
              <DataTable
                caption={t('directory')}
                loading={listQuery.isLoading}
                data={pagedRows}
                rowKey={(row) => row.id}
                selectable
                selectedIds={selected}
                onSelectionChange={setSelected}
                bulkActions={
                  <>
                    <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl"
                        disabled={bulkActivate.isPending}
                        onClick={() =>
                          void bulkActivate.mutateAsync(selected).then(() => {
                            setSelected([]);
                          })
                        }
                      >
                        Activate
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl"
                        disabled={bulkSuspend.isPending}
                        onClick={() =>
                          void bulkSuspend.mutateAsync(selected).then(() => {
                            setSelected([]);
                          })
                        }
                      >
                        Suspend
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        className="rounded-xl"
                        disabled={bulkArchive.isPending}
                        onClick={archiveSelected}
                      >
                        {t('archiveSelected')}
                      </Button>
                    </PermissionGate>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-xl"
                      onClick={() => void downloadExport('csv')}
                    >
                      Export CSV
                    </Button>
                  </>
                }
                filters={
                  <div className="flex flex-wrap gap-2">
                    {STATUS_FILTERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setStatus(s);
                          setPage(1);
                          setSelected([]);
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                          status === s
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground hover:bg-muted/60',
                        )}
                      >
                        {s === 'all' ? 'All' : formatStudentStatus(s)}
                      </button>
                    ))}
                  </div>
                }
                toolbar={
                  <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
                    <div className="relative min-w-0 flex-1 sm:w-64">
                      <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                      <Input
                        className="rounded-xl pl-9"
                        placeholder={t('searchPlaceholder')}
                        value={q}
                        onChange={(e) => {
                          setQ(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setSearch(q.trim());
                            setPage(1);
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-xl"
                      onClick={() => {
                        setSearch(q.trim());
                        setPage(1);
                      }}
                    >
                      Search
                    </Button>
                  </div>
                }
                pagination={
                  rows.length > 0
                    ? {
                        page: tablePage,
                        totalPages: tableTotalPages,
                        total: rows.length,
                        hasNextPage: tablePage < tableTotalPages,
                        hasPrevPage: tablePage > 1,
                        onPageChange: setPage,
                      }
                    : undefined
                }
                emptyTitle={t('emptyTitle')}
                emptyDescription={t('emptyDescription')}
                emptyAction={
                  <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE}>
                    <Button asChild className="rounded-xl">
                      <Link href={APP_ROUTES.INSTITUTION_STUDENTS_CREATE}>{t('addStudent')}</Link>
                    </Button>
                  </PermissionGate>
                }
                columns={[
                  {
                    id: 'student',
                    header: 'Student',
                    sortable: true,
                    sortValue: (row) => row.fullName,
                    cell: (row) => (
                      <Link
                        href={`${APP_ROUTES.INSTITUTION_STUDENTS}/${row.id}`}
                        className="hover:text-primary flex items-center gap-3 font-medium"
                      >
                        <span className="bg-primary/10 text-primary inline-flex size-9 items-center justify-center rounded-xl">
                          {row.profilePhoto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.profilePhoto}
                              alt=""
                              className="size-9 rounded-xl object-cover"
                            />
                          ) : (
                            <UserRound className="size-4" />
                          )}
                        </span>
                        <span>
                          <span className="block">{row.fullName}</span>
                          <span className="text-muted-foreground block text-xs font-normal">
                            {row.email}
                          </span>
                        </span>
                      </Link>
                    ),
                  },
                  {
                    id: 'studentId',
                    header: 'Student ID',
                    sortable: true,
                    sortValue: (row) => row.studentId,
                    cell: (row) => <span className="tabular-nums">{row.studentId}</span>,
                  },
                  {
                    id: 'roll',
                    header: 'Roll number',
                    cell: (row) => row.rollNumber ?? '—',
                  },
                  {
                    id: 'guardian',
                    header: 'Guardian',
                    cell: (row) => (
                      <span className="text-muted-foreground text-sm">
                        {row.guardianName ?? row.guardianPhone ?? '—'}
                      </span>
                    ),
                  },
                  {
                    id: 'branch',
                    header: t('columns.branch'),
                    cell: (row) => (
                      <span className="text-muted-foreground text-sm">
                        {row.programId ? labels.program(row.programId) : t('columns.unassigned')}
                      </span>
                    ),
                  },
                  {
                    id: 'yearOfStudy',
                    header: t('columns.yearOfStudy'),
                    cell: (row) =>
                      row.yearOfStudy != null ? (
                        <span className="tabular-nums">{row.yearOfStudy}</span>
                      ) : (
                        t('columns.unassigned')
                      ),
                  },
                  {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => (
                      <Badge variant="secondary">{formatStudentStatus(row.status)}</Badge>
                    ),
                  },
                ]}
                rowActions={(row) => (
                  <>
                    <Button asChild size="sm" variant="ghost" className="rounded-lg">
                      <Link href={`${APP_ROUTES.INSTITUTION_STUDENTS}/${row.id}`}>View</Link>
                    </Button>
                    <PermissionGate permission={PERMISSIONS.STUDENT_MANAGE}>
                      {row.deletedAt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg"
                          disabled={restoreMutation.isPending}
                          onClick={() => void restoreMutation.mutateAsync(row.id)}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg"
                          disabled={archiveMutation.isPending}
                          onClick={() => void archiveMutation.mutateAsync(row.id)}
                        >
                          {t('archiveSelected')}
                        </Button>
                      )}
                    </PermissionGate>
                  </>
                )}
                mobileRow={(row) => (
                  <Card className="rounded-xl">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium">{row.fullName}</p>
                          <p className="text-muted-foreground text-xs">{row.email}</p>
                        </div>
                        <Badge variant="secondary">{formatStudentStatus(row.status)}</Badge>
                      </div>
                      <p className="text-muted-foreground text-sm">
                        {row.studentId} · {row.rollNumber ?? 'No roll'}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {row.programId ? labels.program(row.programId) : ''}
                        {row.yearOfStudy != null ? ` · Year ${row.yearOfStudy}` : ''}
                      </p>
                      <Button asChild size="sm" variant="outline" className="w-full rounded-xl">
                        <Link href={`${APP_ROUTES.INSTITUTION_STUDENTS}/${row.id}`}>
                          Open profile
                          <ArrowRight className="size-4" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                )}
              />
            )}
          </CardContent>
        </Card>

        {statsQuery.data &&
        (statsQuery.data.byDepartment.length > 0 || statsQuery.data.byProgram.length > 0) ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="text-primary size-4" />
                  Department distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {statsQuery.data.byDepartment.map((d) => (
                  <div
                    key={d.departmentId ?? 'none'}
                    className="border-border/70 flex items-center justify-between rounded-xl border px-3 py-2 text-sm"
                  >
                    <span>{d.label}</span>
                    <span className="font-medium tabular-nums">{d.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="text-base">Program distribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {statsQuery.data.byProgram.map((d) => (
                  <div
                    key={d.programId ?? 'none'}
                    className="border-border/70 flex items-center justify-between rounded-xl border px-3 py-2 text-sm"
                  >
                    <span>{d.label}</span>
                    <span className="font-medium tabular-nums">{d.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {statsQuery.data?.recentAdmissions && statsQuery.data.recentAdmissions.length > 0 ? (
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">Recent admissions</CardTitle>
              <CardDescription>Newest students by admission date.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {statsQuery.data.recentAdmissions.map((row) => (
                <Link
                  key={row.id}
                  href={`${APP_ROUTES.INSTITUTION_STUDENTS}/${row.id}`}
                  className="border-border/70 hover:bg-muted/40 flex items-center justify-between rounded-xl border px-3 py-2 text-sm transition-colors"
                >
                  <span>
                    <span className="font-medium">{row.fullName}</span>
                    <span className="text-muted-foreground ml-2">{row.studentId}</span>
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {row.admissionDate?.slice(0, 10) ?? '—'}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </DashboardPage>
    </PermissionGate>
  );
}
