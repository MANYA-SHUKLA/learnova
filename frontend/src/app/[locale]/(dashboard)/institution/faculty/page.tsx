'use client';

import { APP_ROUTES, PAGINATION, PERMISSIONS } from '@learnova/constants';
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
import { useCourseList } from '@/features/course';
import {
  formatDesignation,
  formatEmploymentType,
  formatFacultyStatus,
  useArchiveFacultyMutation,
  useBulkActivateFacultyMutation,
  useBulkArchiveFacultyMutation,
  useBulkSuspendFacultyMutation,
  facultyKeys,
  useFacultyStats,
  useRemoveFacultyMutation,
  useRestoreFacultyMutation,
} from '@/features/faculty';
import { facultyApi } from '@/features/faculty/services/faculty-api';
import { fetchAllListPages } from '@/lib/api/fetch-all-pages';
import type { FacultyStatus } from '@/features/faculty';
import { Link } from '@/lib/i18n/routing';
import { env } from '@/config/env';
import { getAccessToken } from '@/lib/auth/jwt';
import { cn } from '@/lib/utils';

const TABLE_PAGE_SIZE = 50;

const STATUS_FILTERS: (FacultyStatus | 'all')[] = [
  'all',
  'active',
  'on_leave',
  'suspended',
  'retired',
  'archived',
];

export default function FacultyListPage() {
  const t = useTranslations('dashboard.institution.faculty');
  const tCommon = useTranslations('common');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<FacultyStatus | 'all'>('all');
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
  const coursesQuery = useCourseList({ page: 1, limit: PAGINATION.MAX_LIMIT });
  const listQuery = useQuery({
    queryKey: [...facultyKeys.list(listFilters), 'directory'] as const,
    queryFn: () =>
      fetchAllListPages((p, limit) => facultyApi.list({ ...listFilters, page: p, limit })),
    staleTime: 30_000,
    refetchOnMount: 'always',
  });
  const statsQuery = useFacultyStats();

  const courseLabel = (courseId: string) => {
    const course = coursesQuery.data?.items.find((row) => row.id === courseId);
    return course ? `${course.courseCode} — ${course.title}` : null;
  };
  const archiveMutation = useArchiveFacultyMutation();
  const restoreMutation = useRestoreFacultyMutation();
  const removeMutation = useRemoveFacultyMutation();
  const bulkArchive = useBulkArchiveFacultyMutation();
  const bulkActivate = useBulkActivateFacultyMutation();
  const bulkSuspend = useBulkSuspendFacultyMutation();

  const rows = listQuery.data?.items ?? [];
  const directoryTotal = listQuery.data?.total ?? statsQuery.data?.total ?? 0;
  const tableTotalPages = Math.max(1, Math.ceil(rows.length / TABLE_PAGE_SIZE));
  const tablePage = Math.min(page, tableTotalPages);
  const pagedRows = useMemo(() => {
    const start = (tablePage - 1) * TABLE_PAGE_SIZE;
    return rows.slice(start, start + TABLE_PAGE_SIZE);
  }, [rows, tablePage]);

  const deleteFaculty = (row: { id: string; fullName: string }) => {
    const confirmed = window.confirm(
      `Delete ${row.fullName}? Their timetable slots will be removed, and they will leave this directory.`,
    );
    if (!confirmed) return;
    void removeMutation.mutateAsync(row.id).catch((err: unknown) => {
      window.alert(err instanceof Error ? err.message : 'Could not delete this faculty member.');
    });
  };

  const archiveSelected = () => {
    if (!selected.length) return;
    if (!window.confirm(t('archiveConfirm', { count: selected.length }))) return;
    void bulkArchive.mutateAsync(selected).then(() => {
      setSelected([]);
    });
  };

  const downloadExport = async (format: 'csv' | 'excel' | 'pdf') => {
    const token = getAccessToken();
    const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/faculty/export?format=${format}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faculty-export.${format === 'excel' ? 'xls' : format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PermissionGate permission={PERMISSIONS.FACULTY_READ} enforce>
      <DashboardPage>
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          actions={
            <>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href={APP_ROUTES.INSTITUTION_FACULTY_IMPORT}>
                  <Upload className="size-4" />
                  {tCommon('import')}
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href={APP_ROUTES.INSTITUTION_FACULTY_EXPORT}>
                  <Download className="size-4" />
                  {tCommon('export')}
                </Link>
              </Button>
              <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
                <Button asChild className="rounded-xl">
                  <Link href={APP_ROUTES.INSTITUTION_FACULTY_CREATE}>
                    <Plus className="size-4" />
                    {t('addFaculty')}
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
                {
                  label: t('stats.total'),
                  value: listQuery.isSuccess ? directoryTotal : (statsQuery.data?.total ?? 0),
                },
                { label: t('stats.active'), value: statsQuery.data?.active ?? 0 },
                { label: t('stats.inactive'), value: statsQuery.data?.inactive ?? 0 },
                { label: t('stats.onLeave'), value: statsQuery.data?.onLeave ?? 0 },
                { label: t('stats.departments'), value: statsQuery.data?.departments ?? 0 },
                { label: t('stats.newThisMonth'), value: statsQuery.data?.newThisMonth ?? 0 },
              ].map((card) => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value.toLocaleString()}
                  accent="accent"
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
              <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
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
                    : 'Failed to load faculty.'
                }
                onRetry={() => void listQuery.refetch()}
              />
            ) : (
              <DataTable
                caption={t('directory')}
                expand
                loading={listQuery.isLoading}
                data={pagedRows}
                rowKey={(row) => row.id}
                selectable
                selectedIds={selected}
                onSelectionChange={setSelected}
                bulkActions={
                  <>
                    <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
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
                        {s === 'all' ? 'All' : formatFacultyStatus(s)}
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
                  <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
                    <Button asChild className="rounded-xl">
                      <Link href={APP_ROUTES.INSTITUTION_FACULTY_CREATE}>{t('addFaculty')}</Link>
                    </Button>
                  </PermissionGate>
                }
                columns={[
                  {
                    id: 'faculty',
                    header: 'Faculty',
                    sortable: true,
                    sortValue: (row) => row.fullName,
                    cell: (row) => (
                      <Link
                        href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}`}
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
                    id: 'employeeId',
                    header: 'Employee ID',
                    sortable: true,
                    sortValue: (row) => row.employeeId,
                    cell: (row) => <span className="tabular-nums">{row.employeeId}</span>,
                  },
                  {
                    id: 'department',
                    header: t('columns.department'),
                    sortable: true,
                    sortValue: (row) => labels.department(row.departmentId) ?? '',
                    cell: (row) => (
                      <span className="text-sm">{labels.department(row.departmentId)}</span>
                    ),
                  },
                  {
                    id: 'branches',
                    header: t('columns.branches'),
                    cell: (row) => (
                      <span className="text-muted-foreground text-sm">
                        {row.programIds?.length
                          ? labels.programs(row.programIds)
                          : t('columns.unassigned')}
                      </span>
                    ),
                  },
                  {
                    id: 'courses',
                    header: t('columns.courses'),
                    cell: (row) => {
                      const names =
                        row.courseIds
                          ?.map((id) => courseLabel(id))
                          .filter(Boolean)
                          .join(', ') || t('columns.unassigned');
                      return (
                        <span className="text-muted-foreground line-clamp-2 max-w-[14rem] text-sm">
                          {names}
                        </span>
                      );
                    },
                  },
                  {
                    id: 'designation',
                    header: 'Designation',
                    cell: (row) => formatDesignation(row.designation, row.customDesignation),
                  },
                  {
                    id: 'employment',
                    header: 'Employment',
                    cell: (row) => formatEmploymentType(row.employmentType),
                  },
                  {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => (
                      <Badge variant="secondary">{formatFacultyStatus(row.status)}</Badge>
                    ),
                  },
                ]}
                rowActions={(row) => (
                  <>
                    <Button asChild size="sm" variant="ghost" className="rounded-lg">
                      <Link href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}`}>View</Link>
                    </Button>
                    <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
                      <Button asChild size="sm" variant="outline" className="rounded-lg">
                        <Link href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}/edit`}>Edit</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        className="rounded-lg"
                        disabled={removeMutation.isPending}
                        onClick={() => deleteFaculty(row)}
                      >
                        Delete
                      </Button>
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
                          Archive
                        </Button>
                      )}
                    </PermissionGate>
                  </>
                )}
                mobileRow={(row) => (
                  <div className="border-border bg-card shadow-soft-sm space-y-3 rounded-xl border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{row.fullName}</p>
                        <p className="text-muted-foreground text-xs">{row.email}</p>
                      </div>
                      <Badge variant="secondary">{formatFacultyStatus(row.status)}</Badge>
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {row.employeeId} · {formatDesignation(row.designation, row.customDesignation)}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {labels.department(row.departmentId)}
                      {row.programIds?.length ? ` · ${labels.programs(row.programIds)}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                          <Link href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}/edit`}>
                            Edit
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          className="rounded-xl"
                          disabled={removeMutation.isPending}
                          onClick={() => deleteFaculty(row)}
                        >
                          Delete
                        </Button>
                      </PermissionGate>
                      <Button asChild size="sm" variant="outline" className="rounded-xl">
                        <Link href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}`}>
                          Open profile
                          <ArrowRight className="size-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                )}
              />
            )}
          </CardContent>
        </Card>

        {statsQuery.data &&
        (statsQuery.data.byDepartment.length > 0 || statsQuery.data.byEmploymentType.length > 0) ? (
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
                <CardTitle className="text-base">Employment types</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {statsQuery.data.byEmploymentType.map((d) => (
                  <div
                    key={d.employmentType}
                    className="border-border/70 flex items-center justify-between rounded-xl border px-3 py-2 text-sm"
                  >
                    <span>
                      {formatEmploymentType(
                        d.employmentType as Parameters<typeof formatEmploymentType>[0],
                      )}
                    </span>
                    <span className="font-medium tabular-nums">{d.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {listQuery.isSuccess && rows.length > 0 ? (
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">All faculty</CardTitle>
              <CardDescription>
                {rows.length} faculty records in this institution. The number matches the directory,
                including archived records that are still on file.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
                {[...rows]
                .sort((a, b) => a.fullName.localeCompare(b.fullName))
                .map((row) => (
                  <div
                    key={row.id}
                    className="border-border/70 flex flex-col gap-3 rounded-xl border px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <Link
                      href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}`}
                      className="hover:text-primary min-w-0"
                    >
                      <span className="font-medium">{row.fullName}</span>
                      <span className="text-muted-foreground ml-2">{row.employeeId}</span>
                      <span className="text-muted-foreground mt-0.5 block text-xs">
                        {formatFacultyStatus(row.status)} ·{' '}
                        {formatDesignation(row.designation, row.customDesignation)}
                      </span>
                    </Link>
                    <PermissionGate permission={PERMISSIONS.FACULTY_MANAGE}>
                      <div className="flex shrink-0 gap-2">
                        <Button asChild size="sm" variant="outline" className="rounded-lg">
                          <Link href={`${APP_ROUTES.INSTITUTION_FACULTY}/${row.id}/edit`}>
                            Edit
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          className="rounded-lg"
                          disabled={removeMutation.isPending}
                          onClick={() => deleteFaculty(row)}
                        >
                          Delete
                        </Button>
                      </div>
                    </PermissionGate>
                  </div>
                ))}
            </CardContent>
          </Card>
        ) : null}
      </DashboardPage>
    </PermissionGate>
  );
}
