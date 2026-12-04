'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Skeleton,
  Spinner,
} from '@learnova/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarClock,
  Inbox,
  LogIn,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { SuccessPopup } from '@/components/shared/success-popup';
import { SuperAdminConsoleShell } from '@/components/superadmin/super-admin-console-shell';
import { useSuccessPopup } from '@/hooks/use-success-popup';
import {
  SuperAdminConsoleSidebar,
  type SuperAdminConsoleTab,
} from '@/components/superadmin/super-admin-console-sidebar';
import {
  superadminApi,
  type CampusListItem,
  type DemoRequestRow,
} from '@/features/superadmin/services/superadmin-api';
import { Link } from '@/lib/i18n/routing';
import { cn } from '@/lib/utils';

const TAB_CONFIG: { id: SuperAdminConsoleTab; icon: typeof Inbox }[] = [
  { id: 'requests', icon: Inbox },
  { id: 'campuses', icon: Building2 },
  { id: 'adminLogins', icon: LogIn },
];

const EMPTY_PROVISION = {
  institutionName: '',
  contactEmail: '',
  adminFirstName: '',
  adminLastName: '',
  adminEmail: '',
  initialPassword: '',
  demoRequestId: '',
} as const;

function statusVariant(
  status: DemoRequestRow['status'],
): 'default' | 'secondary' | 'danger' | 'outline' {
  switch (status) {
    case 'pending':
      return 'secondary';
    case 'confirmed':
      return 'default';
    case 'declined':
      return 'danger';
    default:
      return 'outline';
  }
}

export function SuperAdminConsolePage() {
  const t = useTranslations('superadmin.console');
  const tCommon = useTranslations('common');
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<SuperAdminConsoleTab>('requests');
  const { open, message, showSuccess, closeSuccess } = useSuccessPopup(t('emailSentSuccess'));

  const demoQuery = useQuery({
    queryKey: ['superadmin', 'demo-requests'],
    queryFn: () => superadminApi.listDemoRequests({ page: 1 }),
  });

  const campusesQuery = useQuery({
    queryKey: ['superadmin', 'campuses'],
    queryFn: () => superadminApi.listInstitutions(),
  });

  const adminLoginsQuery = useQuery({
    queryKey: ['superadmin', 'institution-admin-logins'],
    queryFn: () => superadminApi.listInstitutionAdminLogins({ page: 1, limit: 50 }),
    enabled: tab === 'adminLogins',
  });

  const clearAdminLoginsMutation = useMutation({
    mutationFn: () => superadminApi.clearInstitutionAdminLogins(),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin', 'institution-admin-logins'] });
      showSuccess(t('adminLoginsCleared', { count: data.deleted }));
    },
  });

  const [provision, setProvision] = useState({ ...EMPTY_PROVISION });

  const provisionMutation = useMutation({
    mutationFn: () => {
      const { demoRequestId, ...body } = provision;
      return superadminApi.provisionCampus({
        ...body,
        ...(demoRequestId.trim() ? { demoRequestId: demoRequestId.trim() } : {}),
      });
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin'] });
      const slug = data.institutionSlug;
      const code = data.institutionCode;
      showSuccess(
        data.credentialsEmailSent
          ? slug
            ? `${t('emailSentSuccess')} ${t('provisionSuccessWithIds', { slug, code: code ?? '' })}`
            : t('emailSentSuccess')
          : slug
            ? t('provisionSuccessWithIds', { slug, code: code ?? '' })
            : t('provisionSuccess'),
      );
      if (data.credentialsEmailSent) {
        setProvision({ ...EMPTY_PROVISION });
      }
    },
    onError: (err: Error) => {
      alert(err.message || t('provisionError'));
    },
  });

  const confirmMutation = useMutation({
    mutationFn: ({
      id,
      meetingAt,
      meetingNotes,
    }: {
      id: string;
      meetingAt: string;
      meetingNotes?: string;
    }) => superadminApi.confirmDemoRequest(id, { meetingAt, meetingNotes }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin', 'demo-requests'] });
      showSuccess(t('emailSentMeetingConfirmed'));
    },
  });

  const declineMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      superadminApi.declineDemoRequest(id, reason ? { reason } : undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin', 'demo-requests'] });
      showSuccess(t('emailSentDeclined'));
    },
  });

  const pendingCount = useMemo(
    () => (demoQuery.data?.items ?? []).filter((r) => r.status === 'pending').length,
    [demoQuery.data?.items],
  );

  const campusItems = campusesQuery.data?.items ?? [];

  const campusCount = useMemo(() => campusItems.length, [campusItems.length]);

  const suspendMutation = useMutation({
    mutationFn: (id: string) => superadminApi.suspendCampus(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin', 'campuses'] });
      showSuccess(t('suspendSuccess'));
    },
    onError: (err: Error) => alert(err.message || t('campusActionError')),
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: string) => superadminApi.reactivateCampus(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin', 'campuses'] });
      showSuccess(t('reactivateSuccess'));
    },
    onError: (err: Error) => alert(err.message || t('campusActionError')),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, confirmName }: { id: string; confirmName: string }) =>
      superadminApi.permanentlyDeleteCampus(id, { confirmName }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['superadmin'] });
      showSuccess(t('deleteSuccess'));
    },
    onError: (err: Error) => alert(err.message || t('campusActionError')),
  });

  const navItems = useMemo(
    () =>
      TAB_CONFIG.map((item) => ({
        ...item,
        badge:
          item.id === 'requests' ? pendingCount : item.id === 'campuses' ? campusCount : undefined,
      })),
    [pendingCount, campusCount],
  );

  const requestItems = demoQuery.data?.items ?? [];
  const requestsEmpty = !demoQuery.isLoading && !demoQuery.isError && requestItems.length === 0;

  const tabDescription =
    tab === 'requests'
      ? t('descriptionRequests')
      : tab === 'campuses'
        ? t('descriptionCampuses')
        : t('descriptionAdminLogins');

  const loginItems = adminLoginsQuery.data?.items ?? [];
  const loginsEmpty =
    tab === 'adminLogins' &&
    !adminLoginsQuery.isLoading &&
    !adminLoginsQuery.isError &&
    loginItems.length === 0;

  return (
    <>
      <SuccessPopup
        open={open}
        message={message}
        onClose={closeSuccess}
        placement="top-right"
        dismissLabel={tCommon('dismissNotification')}
      />
      <SuperAdminConsoleShell
        sidebar={
          <SuperAdminConsoleSidebar
            activeTab={tab}
            onTabChange={setTab}
            navItems={navItems}
            pendingCount={pendingCount}
            campusCount={campusCount}
          />
        }
      >
        <PageHeader
          title={t(`tabs.${tab}`)}
          description={tabDescription}
          meta={
            pendingCount > 0 && tab === 'requests' ? (
              <Badge variant="secondary">{t('pendingBadge', { count: pendingCount })}</Badge>
            ) : null
          }
          actions={
            tab === 'requests' || tab === 'adminLogins' ? (
              <div className="flex flex-wrap gap-2">
                {tab === 'adminLogins' && loginItems.length > 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-danger/40 text-danger hover:bg-danger/10"
                    disabled={clearAdminLoginsMutation.isPending}
                    onClick={() => {
                      if (!window.confirm(t('adminLoginsClearConfirm'))) return;
                      void clearAdminLoginsMutation.mutateAsync();
                    }}
                  >
                    {clearAdminLoginsMutation.isPending ? (
                      <Spinner size="sm" className="mr-1.5" />
                    ) : (
                      <Trash2 className="mr-1.5 size-4" />
                    )}
                    {t('adminLoginsClear')}
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={tab === 'requests' ? demoQuery.isFetching : adminLoginsQuery.isFetching}
                  onClick={() =>
                    void (tab === 'requests' ? demoQuery.refetch() : adminLoginsQuery.refetch())
                  }
                >
                  <RefreshCw
                    className={cn(
                      'mr-1.5 size-4',
                      (tab === 'requests' ? demoQuery.isFetching : adminLoginsQuery.isFetching) &&
                        'animate-spin',
                    )}
                  />
                  {t('refresh')}
                </Button>
              </div>
            ) : null
          }
        />

        {tab === 'requests' ? (
          <section className="mt-8 space-y-4" aria-labelledby="demo-requests-heading">
            <h2 id="demo-requests-heading" className="sr-only">
              {t('requestsHeading')}
            </h2>

            {demoQuery.isLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : null}

            {demoQuery.isError ? (
              <Card className="rounded-2xl border-dashed">
                <CardContent className="text-muted-foreground py-10 text-center text-sm">
                  {t('requestsError')}
                </CardContent>
              </Card>
            ) : null}

            {requestsEmpty ? (
              <Card className="bg-background shadow-soft-sm rounded-2xl border-dashed">
                <CardContent className="flex min-h-[280px] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                  <Inbox className="text-muted-foreground/50 size-12" aria-hidden />
                  <p className="text-foreground text-lg font-medium">{t('requestsEmptyTitle')}</p>
                  <p className="text-muted-foreground max-w-md text-sm">{t('requestsEmptyBody')}</p>
                </CardContent>
              </Card>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              {requestItems.map((row) => (
                <DemoRequestCard
                  key={row.id}
                  row={row}
                  onConfirm={(meetingAt, notes) =>
                    confirmMutation.mutate({ id: row.id, meetingAt, meetingNotes: notes })
                  }
                  onAllocate={() => {
                    setProvision((p) => ({
                      ...p,
                      institutionName: row.institutionName,
                      contactEmail: row.contactEmail,
                      adminEmail: row.contactEmail,
                      demoRequestId: row.id,
                    }));
                    setTab('campuses');
                  }}
                  onDecline={(reason) => declineMutation.mutate({ id: row.id, reason })}
                  busy={confirmMutation.isPending || declineMutation.isPending}
                />
              ))}
            </div>
          </section>
        ) : null}

        {tab === 'adminLogins' ? (
          <section className="mt-8" aria-labelledby="admin-logins-heading">
            <h2 id="admin-logins-heading" className="sr-only">
              {t('adminLoginsTitle')}
            </h2>
            <Card className="shadow-soft-sm rounded-2xl">
              <CardContent className="p-0">
                {adminLoginsQuery.isLoading ? (
                  <div className="space-y-2 p-6">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : null}
                {adminLoginsQuery.isError ? (
                  <p className="text-muted-foreground px-6 py-10 text-center text-sm">
                    {t('adminLoginsError')}
                  </p>
                ) : null}
                {loginsEmpty ? (
                  <p className="text-muted-foreground px-6 py-12 text-center text-sm">
                    {t('adminLoginsEmpty')}
                  </p>
                ) : null}
                {!adminLoginsQuery.isLoading && loginItems.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr className="border-border/60 text-muted-foreground border-b text-xs uppercase tracking-wide">
                          <th className="px-4 py-3 font-medium">
                            {t('adminLoginsColInstitution')}
                          </th>
                          <th className="px-4 py-3 font-medium">{t('adminLoginsColAdmin')}</th>
                          <th className="px-4 py-3 font-medium">{t('adminLoginsColTime')}</th>
                          <th className="px-4 py-3 font-medium">{t('adminLoginsColIp')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-border/60 divide-y">
                        {loginItems.map((row) => (
                          <tr key={row.id} className="hover:bg-muted/30">
                            <td className="text-foreground px-4 py-3 font-medium">
                              {row.institutionName ?? '—'}
                            </td>
                            <td className="text-foreground px-4 py-3">{row.email}</td>
                            <td className="text-muted-foreground px-4 py-3 tabular-nums">
                              {row.loggedInAt ? new Date(row.loggedInAt).toLocaleString() : '—'}
                            </td>
                            <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                              {row.ipAddress ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </section>
        ) : null}

        {tab === 'campuses' ? (
          <section className="mt-8 grid gap-6 xl:grid-cols-2 xl:gap-8">
            <Card className="shadow-soft-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg">{t('allocateTitle')}</CardTitle>
                <CardDescription>{t('allocateDescription')}</CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void provisionMutation.mutateAsync();
                  }}
                >
                  <p className="text-muted-foreground text-xs">{t('allocateSlugHint')}</p>
                  {(
                    [
                      ['institutionName', t('fields.institutionName')],
                      ['contactEmail', t('fields.contactEmail')],
                      ['adminFirstName', t('fields.adminFirstName')],
                      ['adminLastName', t('fields.adminLastName')],
                      ['adminEmail', t('fields.adminEmail')],
                      ['initialPassword', t('fields.initialPassword')],
                    ] as const
                  ).map(([key, label]) => (
                    <Input
                      key={key}
                      aria-label={label}
                      placeholder={label}
                      value={provision[key]}
                      onChange={(e) => setProvision((p) => ({ ...p, [key]: e.target.value }))}
                      required
                    />
                  ))}
                  <Button
                    type="submit"
                    className="w-full sm:w-auto"
                    disabled={provisionMutation.isPending}
                  >
                    {provisionMutation.isPending ? <Spinner size="sm" className="mr-2" /> : null}
                    {t('allocateSubmit')}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="shadow-soft-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg">{t('campusesTitle')}</CardTitle>
                <CardDescription>{t('campusesDescription')}</CardDescription>
              </CardHeader>
              <CardContent>
                {campusesQuery.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : null}
                <ul className="divide-border/60 divide-y">
                  {campusItems.map((inst) => (
                    <CampusListRow
                      key={inst.id}
                      inst={inst}
                      onResend={() =>
                        void superadminApi
                          .resendCredentials(inst.id, { rotatePassword: true })
                          .then(() => showSuccess(t('emailSentSuccess')))
                          .catch((err: Error) => alert(err.message || t('provisionError')))
                      }
                      onSuspend={() => {
                        if (window.confirm(t('suspendConfirm'))) {
                          suspendMutation.mutate(inst.id);
                        }
                      }}
                      onReactivate={() => reactivateMutation.mutate(inst.id)}
                      onDelete={(confirmName) =>
                        deleteMutation.mutate({ id: inst.id, confirmName })
                      }
                      busy={
                        suspendMutation.isPending ||
                        reactivateMutation.isPending ||
                        deleteMutation.isPending
                      }
                    />
                  ))}
                </ul>
                {!campusesQuery.isLoading && !campusItems.length ? (
                  <p className="text-muted-foreground py-6 text-center text-sm">
                    {t('campusesEmpty')}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </section>
        ) : null}
      </SuperAdminConsoleShell>
    </>
  );
}

function campusStatusLabel(
  status: string | undefined,
  t: ReturnType<typeof useTranslations<'superadmin.console'>>,
): string {
  if (status === 'inactive') return t('statusSuspended');
  if (status === 'archived') return t('statusArchived');
  return t('statusActive');
}

function campusStatusVariant(
  status: string | undefined,
): 'default' | 'secondary' | 'danger' | 'outline' {
  if (status === 'inactive') return 'secondary';
  if (status === 'archived') return 'outline';
  return 'default';
}

function CampusListRow({
  inst,
  onResend,
  onSuspend,
  onReactivate,
  onDelete,
  busy,
}: {
  inst: CampusListItem;
  onResend: () => void;
  onSuspend: () => void;
  onReactivate: () => void;
  onDelete: (confirmName: string) => void;
  busy: boolean;
}) {
  const t = useTranslations('superadmin.console');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const suspended = inst.status === 'inactive';
  const portalDisabled = inst.status !== 'active';

  return (
    <li className="py-4 first:pt-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-foreground font-medium">{inst.name}</p>
            <Badge variant={campusStatusVariant(inst.status)} className="text-[10px] uppercase">
              {campusStatusLabel(inst.status, t)}
            </Badge>
          </div>
          {portalDisabled ? (
            <p className="text-muted-foreground text-sm">/{inst.slug}</p>
          ) : (
            <Link href="/login" className="text-primary text-sm hover:underline">
              /login
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={onResend}>
            {t('resendCreds')}
          </Button>
          {suspended ? (
            <Button size="sm" variant="secondary" disabled={busy} onClick={onReactivate}>
              <PlayCircle className="mr-1 size-3.5" aria-hidden />
              {t('reactivateCampus')}
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={onSuspend}>
              <PauseCircle className="mr-1 size-3.5" aria-hidden />
              {t('suspendCampus')}
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => {
              setConfirmName('');
              setDeleteOpen((v) => !v);
            }}
          >
            <Trash2 className="mr-1 size-3.5" aria-hidden />
            {t('deleteCampus')}
          </Button>
        </div>
      </div>
      {deleteOpen ? (
        <div className="border-destructive/30 bg-destructive/5 mt-3 rounded-xl border p-3">
          <p className="text-muted-foreground text-xs">{t('deleteConfirmHint')}</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label={t('deleteConfirmPlaceholder')}
              placeholder={t('deleteConfirmPlaceholder')}
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              className="sm:flex-1"
            />
            <Button
              size="sm"
              variant="danger"
              disabled={busy || confirmName.trim() !== inst.name.trim()}
              onClick={() => {
                onDelete(confirmName.trim());
                setDeleteOpen(false);
                setConfirmName('');
              }}
            >
              {t('deleteCampus')}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function DemoRequestCard({
  row,
  onConfirm,
  onAllocate,
  onDecline,
  busy,
}: {
  row: DemoRequestRow;
  onConfirm: (meetingAt: string, notes?: string) => void;
  onAllocate: () => void;
  onDecline: (reason?: string) => void;
  busy: boolean;
}) {
  const t = useTranslations('superadmin.console');
  const [when, setWhen] = useState('');
  const [notes, setNotes] = useState('');
  const [declineReason, setDeclineReason] = useState('');

  return (
    <Card className="shadow-soft-sm rounded-2xl">
      <CardContent className="pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-foreground font-semibold">{row.institutionName}</h3>
              <Badge variant={statusVariant(row.status)} className="uppercase tracking-wide">
                {row.status}
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              {row.contactName} · {row.contactEmail}
              {row.phone ? ` · ${row.phone}` : ''}
            </p>
            {row.message ? (
              <p className="bg-muted/50 text-foreground rounded-lg px-3 py-2 text-sm">
                {row.message}
              </p>
            ) : null}
            {row.createdAt ? (
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <CalendarClock className="size-3.5" aria-hidden />
                {new Date(row.createdAt).toLocaleString()}
              </p>
            ) : null}
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 lg:w-72">
            {row.status === 'pending' ? (
              <>
                <Input
                  type="datetime-local"
                  aria-label={t('meetingWhen')}
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
                <Input
                  placeholder={t('meetingNotes')}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!when || busy}
                  onClick={() => onConfirm(new Date(when).toISOString(), notes || undefined)}
                >
                  {t('confirmMeet')}
                </Button>
                <Input
                  placeholder={t('declineReason')}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onDecline(declineReason || undefined)}
                >
                  {t('decline')}
                </Button>
              </>
            ) : null}
            {row.status === 'confirmed' ? (
              <Button size="sm" variant="secondary" onClick={onAllocate}>
                {t('prefillAllocate')}
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
