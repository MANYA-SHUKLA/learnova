'use client';

import type {
  GenerateTimetableResult,
  Timetable,
  TimetableDayOfWeek,
  TimetableSlot,
} from '@learnova/types';
import { APP_ROUTES, PERMISSIONS } from '@learnova/constants';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@learnova/ui';
import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/routing';
import { useQueries } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { PermissionGate } from '@/components/shared/protected-route';
import { useMyFacultyProfile } from '@/features/faculty';
import { useMyStudentProfile } from '@/features/student';
import { useAuth } from '@/providers/auth-provider';
import { useCourseList } from '@/features/course';
import { useFacultyList } from '@/features/faculty';
import {
  EmptyState,
  ErrorState,
  ExportMenu,
  PageHeader,
  PaginationControls,
  ResourceFormDialog,
  ResourceTable,
  type FormField,
  type ResourceColumn,
  useAcademicYears,
  useOrgLabels,
  useSemesters,
  useSections,
} from '@/features/institution';
import { getApiErrorMessage } from '@/lib/api/client';
import {
  timetableKeys,
  useCreateTimetableMutation,
  useCreateTimetableSlotMutation,
  useDeleteTimetableSlotMutation,
  useGenerateTimetableMutation,
  usePublishTimetableMutation,
  useTimetableSlots,
  useTimetables,
  useUpdateTimetableSlotMutation,
} from '../hooks/use-timetable-queries';
import { timetableApi } from '../services/timetable-api';
import { WeeklyTimetableGrid } from './weekly-timetable-grid';

const DAY_VALUES: TimetableDayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** Faculty semester filter: merge published timetables where mySlotCount > 0. */
const FACULTY_ALL_TEACHING_SEMESTERS = '__all_teaching__';

function facultyDefaultSemesterKey(items: Timetable[]): string {
  const teaching = items.filter((row) => (row.mySlotCount ?? 0) > 0);
  if (teaching.length === 0) return items[0]?.semesterId ?? '';
  if (teaching.length === 1) return teaching[0]!.semesterId;
  return FACULTY_ALL_TEACHING_SEMESTERS;
}
const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const CALENDAR_TIME_ZONE = 'Asia/Kolkata';

function calendarDateKey(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CALENDAR_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function semesterIsInSession(semester: {
  startDate: string | null;
  endDate: string | null;
}): boolean {
  if (!semester.startDate || !semester.endDate) return false;
  const today = calendarDateKey(new Date());
  return calendarDateKey(semester.startDate) <= today && today <= calendarDateKey(semester.endDate);
}

function normalizeTime(value: string): string {
  const match = value.trim().match(TIME_PATTERN);
  if (!match?.[1] || !match[2]) return value.trim();
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function filterSlotsBySearch(slots: TimetableSlot[], search: string): TimetableSlot[] {
  if (!search.trim()) return slots;
  const q = search.toLowerCase();
  return slots.filter(
    (row) =>
      row.courseTitle.toLowerCase().includes(q) ||
      row.sectionName.toLowerCase().includes(q) ||
      row.facultyName.toLowerCase().includes(q) ||
      row.room.toLowerCase().includes(q),
  );
}

export interface TimetablePageProps {
  mode: 'admin' | 'read';
}

function TimetableStatusBadge({ status }: { status: Timetable['status'] }) {
  const variant = status === 'published' ? 'success' : status === 'draft' ? 'warning' : 'secondary';
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

export function TimetablePage({ mode }: TimetablePageProps) {
  const isAdmin = mode === 'admin';
  const { user } = useAuth();
  const isFacultyReader = !isAdmin && user?.role === 'faculty';
  const isStudentReader = !isAdmin && user?.role === 'student';
  const facultyProfileQuery = useMyFacultyProfile(isFacultyReader);
  const studentProfileQuery = useMyStudentProfile(isStudentReader);
  const orgLabels = useOrgLabels();
  const t = useTranslations('dashboard.timetable');
  const tDays = useTranslations('dashboard.timetable.days');
  const tCommon = useTranslations('common');

  const [semesterId, setSemesterId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [dayFilter, setDayFilter] = useState<TimetableDayOfWeek | ''>('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TimetableSlot | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [generateResult, setGenerateResult] = useState<GenerateTimetableResult | null>(null);

  const studentAcademicYearId = studentProfileQuery.data?.academicYearId ?? '';

  const { data: yearsData } = useAcademicYears(
    { limit: 100, status: 'active' },
    isAdmin || isStudentReader,
  );
  const selectedYearId = useMemo(() => {
    if (isStudentReader && studentAcademicYearId) return studentAcademicYearId;
    if (academicYearId) return academicYearId;
    const years = yearsData?.items ?? [];
    return years.find((year) => year.isActive)?.id || years[0]?.id || '';
  }, [academicYearId, isStudentReader, studentAcademicYearId, yearsData?.items]);

  const { data: semestersData } = useSemesters(
    { limit: 100, status: 'active', academicYearId: selectedYearId || undefined },
    isAdmin || isStudentReader,
  );

  const publishedTimetablesQuery = useTimetables(
    { status: 'published', limit: 50 },
    isFacultyReader,
  );

  const publishedTimetableItems = publishedTimetablesQuery.data?.items ?? [];

  const facultyTeachingTimetables = useMemo(
    () =>
      isFacultyReader ? publishedTimetableItems.filter((row) => (row.mySlotCount ?? 0) > 0) : [],
    [isFacultyReader, publishedTimetableItems],
  );

  const facultyAllTeaching = isFacultyReader && semesterId === FACULTY_ALL_TEACHING_SEMESTERS;

  useEffect(() => {
    if (!isFacultyReader || semesterId) return;
    if (!publishedTimetablesQuery.isSuccess || publishedTimetableItems.length === 0) return;
    setSemesterId(facultyDefaultSemesterKey(publishedTimetableItems));
  }, [isFacultyReader, semesterId, publishedTimetablesQuery.isSuccess, publishedTimetableItems]);

  const readerSemesterId = studentProfileQuery.data?.semesterId ?? '';
  const readerSectionId = studentProfileQuery.data?.sectionId ?? '';

  useEffect(() => {
    if (!isStudentReader || !readerSemesterId) return;
    setSemesterId(readerSemesterId);
  }, [isStudentReader, readerSemesterId]);

  useEffect(() => {
    if (!isStudentReader || !studentAcademicYearId) return;
    setAcademicYearId(studentAcademicYearId);
  }, [isStudentReader, studentAcademicYearId]);

  useEffect(() => {
    if (!isStudentReader) return;
    if (readerSectionId) setSectionFilter(readerSectionId);
  }, [isStudentReader, readerSectionId]);

  const selectedSemesterId = useMemo(() => {
    if (!isAdmin) {
      if (isStudentReader) {
        return readerSemesterId || semesterId || '';
      }
      if (isFacultyReader) {
        if (semesterId === FACULTY_ALL_TEACHING_SEMESTERS) {
          return facultyTeachingTimetables[0]?.semesterId ?? '';
        }
        if (semesterId) return semesterId;
        if (publishedTimetableItems.length > 0) {
          return facultyDefaultSemesterKey(publishedTimetableItems);
        }
        return '';
      }
      if (semesterId) return semesterId;
      if (readerSemesterId) return readerSemesterId;
      if (publishedTimetableItems.length > 0) {
        return publishedTimetableItems[0]?.semesterId ?? '';
      }
      return '';
    }
    const items = semestersData?.items ?? [];
    if (semesterId && items.some((row) => row.id === semesterId)) return semesterId;
    const inSession = items
      .filter((row) => semesterIsInSession(row))
      .sort((a, b) => a.number - b.number);
    if (inSession[0]) return inSession[0].id;
    return [...items].sort((a, b) => a.number - b.number)[0]?.id || '';
  }, [
    semesterId,
    isAdmin,
    isStudentReader,
    readerSemesterId,
    isFacultyReader,
    facultyTeachingTimetables,
    publishedTimetableItems,
    semestersData?.items,
  ]);

  const readerFacultyId = facultyProfileQuery.data?.id ?? '';

  const timetablesQuery = useTimetables(
    {
      semesterId: selectedSemesterId || undefined,
      limit: 1,
      ...(!isAdmin ? { status: 'published' as const } : {}),
    },
    Boolean(selectedSemesterId) &&
      (isAdmin || isStudentReader || !publishedTimetablesQuery.isLoading || Boolean(semesterId)),
  );
  const timetable = timetablesQuery.data?.items[0] ?? null;

  useEffect(() => {
    setGenerateResult(null);
  }, [selectedSemesterId, timetable?.id]);

  const draftTimetablesQuery = useTimetables(
    {
      semesterId: selectedSemesterId || undefined,
      status: 'draft',
      limit: 1,
    },
    !isAdmin && Boolean(selectedSemesterId) && !timetable && !timetablesQuery.isLoading,
  );
  const draftTimetable = draftTimetablesQuery.data?.items[0] ?? null;

  const slotsQuery = useTimetableSlots(
    timetable?.id ?? '',
    {
      page,
      limit: 50,
      dayOfWeek: dayFilter || undefined,
      sectionId: sectionFilter || undefined,
      sortBy: 'dayOfWeek',
      sortOrder: 'asc',
    },
    Boolean(timetable?.id) && isAdmin,
  );

  const facultyMergedSlotsQuery = useQueries({
    queries: facultyTeachingTimetables.map((tt) => ({
      queryKey: timetableKeys.slots(tt.id, { limit: 500, sortBy: 'startTime', sortOrder: 'asc' }),
      queryFn: () =>
        timetableApi.listSlots(tt.id, { limit: 500, sortBy: 'startTime', sortOrder: 'asc' }),
      enabled:
        facultyAllTeaching &&
        Boolean(tt.id) &&
        (!isFacultyReader || Boolean(readerFacultyId) || facultyProfileQuery.isError),
    })),
  });

  const gridSlotsQuery = useTimetableSlots(
    timetable?.id ?? '',
    {
      limit: 500,
      sortBy: 'startTime',
      sortOrder: 'asc',
      facultyId: isFacultyReader && readerFacultyId ? readerFacultyId : undefined,
      sectionId:
        isStudentReader && studentProfileQuery.data?.sectionId
          ? studentProfileQuery.data.sectionId
          : undefined,
    },
    Boolean(timetable?.id) &&
      !facultyAllTeaching &&
      (!isFacultyReader || Boolean(readerFacultyId) || facultyProfileQuery.isError) &&
      (!isStudentReader ||
        Boolean(studentProfileQuery.data?.sectionId) ||
        studentProfileQuery.isError),
  );

  const { data: sectionsData } = useSections({ limit: 100, status: 'active' }, isAdmin);
  const { data: coursesData } = useCourseList({ limit: 100, status: 'published' });
  const { data: facultyData } = useFacultyList({ limit: 100, status: 'active' });

  const createTimetableMutation = useCreateTimetableMutation();
  const generateMutation = useGenerateTimetableMutation();
  const publishMutation = usePublishTimetableMutation();
  const createSlotMutation = useCreateTimetableSlotMutation(timetable?.id ?? '');
  const updateSlotMutation = useUpdateTimetableSlotMutation(timetable?.id ?? '');
  const deleteSlotMutation = useDeleteTimetableSlotMutation(timetable?.id ?? '');

  const dayOptions = DAY_VALUES.map((d) => ({ value: d, label: tDays(d) }));

  const filteredRows = useMemo(() => {
    let rows = slotsQuery.data?.items ?? [];
    if (isAdmin && !sectionFilter) {
      rows = rows.filter((row) => row.sectionName.startsWith('B.Tech'));
    }
    return filterSlotsBySearch(rows, search);
  }, [isAdmin, sectionFilter, slotsQuery.data?.items, search]);

  const gridSlots = useMemo(() => {
    let items = facultyAllTeaching
      ? facultyMergedSlotsQuery.flatMap((query) => query.data?.items ?? [])
      : (gridSlotsQuery.data?.items ?? []);
    if (isFacultyReader && readerFacultyId) {
      items = items.filter((slot) => slot.facultyId === readerFacultyId);
    }
    if (isStudentReader && studentProfileQuery.data?.sectionId) {
      items = items.filter((slot) => slot.sectionId === studentProfileQuery.data.sectionId);
    } else if (sectionFilter) {
      items = items.filter((slot) => slot.sectionId === sectionFilter);
    } else if (isAdmin) {
      items = items.filter((slot) => slot.sectionName.startsWith('B.Tech'));
    }
    if (dayFilter) {
      items = items.filter((slot) => slot.dayOfWeek === dayFilter);
    }
    return filterSlotsBySearch(items, search);
  }, [
    facultyAllTeaching,
    facultyMergedSlotsQuery,
    gridSlotsQuery.data?.items,
    sectionFilter,
    dayFilter,
    search,
    isFacultyReader,
    readerFacultyId,
    isStudentReader,
    studentProfileQuery.data?.sectionId,
    isAdmin,
  ]);

  const readSectionOptions = useMemo(() => {
    const items = gridSlotsQuery.data?.items ?? [];
    const bySection = new Map<string, string>();
    for (const slot of items) {
      bySection.set(slot.sectionId, slot.sectionName);
    }
    return [...bySection.entries()].map(([id, name]) => ({ id, name }));
  }, [gridSlotsQuery.data?.items]);

  const sectionOptions = isAdmin
    ? (sectionsData?.items ?? []).filter(
        (section) =>
          section.name.startsWith('B.Tech') &&
          (!selectedSemesterId || section.semesterId === selectedSemesterId),
      )
    : readSectionOptions;

  const dayLabels = useMemo(
    () =>
      Object.fromEntries(DAY_VALUES.map((day) => [day, tDays(day)])) as Record<
        TimetableDayOfWeek,
        string
      >,
    [tDays],
  );

  const columns: ResourceColumn<TimetableSlot>[] = [
    {
      id: 'day',
      header: t('columns.day'),
      cell: (r) => tDays(r.dayOfWeek),
      exportValue: (r) => tDays(r.dayOfWeek),
    },
    {
      id: 'time',
      header: t('columns.time'),
      cell: (r) => `${r.startTime} – ${r.endTime}`,
      exportValue: (r) => `${r.startTime}-${r.endTime}`,
    },
    {
      id: 'course',
      header: t('columns.course'),
      cell: (r) => r.courseTitle,
      exportValue: (r) => r.courseTitle,
    },
    {
      id: 'section',
      header: t('columns.section'),
      cell: (r) => r.sectionName,
      exportValue: (r) => r.sectionName,
    },
    {
      id: 'faculty',
      header: t('columns.faculty'),
      cell: (r) => r.facultyName,
      exportValue: (r) => r.facultyName,
    },
    {
      id: 'room',
      header: t('columns.room'),
      cell: (r) => r.room,
      exportValue: (r) => r.room,
    },
  ];

  const formFields: FormField[] = useMemo(() => {
    const sectionOptions =
      sectionsData?.items
        .filter((section) => !selectedSemesterId || section.semesterId === selectedSemesterId)
        .map((s) => ({ value: s.id, label: s.name })) ?? [];
    const courseOptions = coursesData?.items.map((c) => ({ value: c.id, label: c.title })) ?? [];
    const facultyOptions =
      facultyData?.items.map((f) => ({
        value: f.id,
        label: f.fullName || `${f.firstName} ${f.lastName}`.trim(),
      })) ?? [];

    return [
      {
        name: 'dayOfWeek',
        label: t('columns.day'),
        type: 'select',
        required: true,
        options: dayOptions,
      },
      { name: 'startTime', label: t('fields.startTime'), type: 'time', required: true },
      { name: 'endTime', label: t('fields.endTime'), type: 'time', required: true },
      {
        name: 'courseId',
        label: t('columns.course'),
        type: 'select',
        required: true,
        options: courseOptions.length ? courseOptions : [{ value: '', label: t('noCourses') }],
      },
      {
        name: 'sectionId',
        label: t('columns.section'),
        type: 'select',
        required: true,
        options: sectionOptions.length ? sectionOptions : [{ value: '', label: t('noSections') }],
      },
      {
        name: 'facultyId',
        label: t('columns.faculty'),
        type: 'select',
        required: true,
        options: facultyOptions.length ? facultyOptions : [{ value: '', label: t('noFaculty') }],
      },
      { name: 'room', label: t('columns.room'), type: 'text', required: true },
    ];
  }, [sectionsData, coursesData, facultyData, dayOptions, selectedSemesterId, t]);

  const handleCreateTimetable = async () => {
    const semester = semestersData?.items.find((s) => s.id === selectedSemesterId);
    if (!semester) return;
    setFormError(null);
    try {
      await createTimetableMutation.mutateAsync({
        semesterId: semester.id,
        academicYearId: semester.academicYearId,
        name: `${semester.name} Timetable`,
      });
    } catch {
      setFormError(t('createFailed'));
    }
  };

  const handlePublish = async () => {
    if (!timetable) return;
    setFormError(null);
    try {
      await publishMutation.mutateAsync(timetable.id);
    } catch {
      setFormError(t('publishFailed'));
    }
  };

  const handleGenerate = async (values: { notes: string; replaceExisting: boolean }) => {
    if (!selectedSemesterId) return;
    setFormError(null);
    try {
      const result = await generateMutation.mutateAsync({
        semesterId: selectedSemesterId,
        academicYearId: selectedYearId || undefined,
        replaceExisting: values.replaceExisting,
        notes: values.notes || undefined,
      });
      setGenerateResult(result);
    } catch (err) {
      setFormError(getApiErrorMessage(err, t('loadOfficialGridFailed')));
    }
  };

  const handleSubmitSlot = async (values: Record<string, string | number | boolean | null>) => {
    if (!timetable) return;
    setFormError(null);

    const startTime = normalizeTime(String(values['startTime'] ?? ''));
    const endTime = normalizeTime(String(values['endTime'] ?? ''));
    const courseId = String(values['courseId'] ?? '').trim();
    const sectionId = String(values['sectionId'] ?? '').trim();
    const facultyId = String(values['facultyId'] ?? '').trim();
    const room = String(values['room'] ?? '').trim();

    if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
      setFormError(t('invalidTime'));
      return;
    }
    if (startTime >= endTime) {
      setFormError(t('endBeforeStart'));
      return;
    }
    if (!OBJECT_ID_PATTERN.test(courseId)) {
      setFormError(t('selectCourse'));
      return;
    }
    if (!OBJECT_ID_PATTERN.test(sectionId)) {
      setFormError(t('selectSection'));
      return;
    }
    if (!OBJECT_ID_PATTERN.test(facultyId)) {
      setFormError(t('selectFaculty'));
      return;
    }
    if (!room) {
      setFormError(t('roomRequired'));
      return;
    }

    const body = {
      dayOfWeek: String(values['dayOfWeek']) as TimetableDayOfWeek,
      startTime,
      endTime,
      courseId,
      sectionId,
      facultyId,
      room,
    };
    try {
      if (editing) {
        await updateSlotMutation.mutateAsync({ id: editing.id, body });
      } else {
        await createSlotMutation.mutateAsync(body);
      }
      setDialogOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(getApiErrorMessage(err, t('saveFailed')));
    }
  };

  const exportSourceRows = gridSlots;
  const exportHeaders = columns.map((c) => c.header);
  const exportRows = exportSourceRows.map((row) => columns.map((c) => c.exportValue?.(row) ?? ''));

  const readSemesterOptions = useMemo(() => {
    const items = publishedTimetableItems;
    const bySemester = new Map<string, string>();
    for (const tt of items) {
      if (!bySemester.has(tt.semesterId)) {
        const label = tt.name.replace(/\s+timetable$/i, '').trim() || tt.name;
        bySemester.set(tt.semesterId, label);
      }
    }
    const semesterRows = [...bySemester.entries()].map(([id, name]) => ({ id, name }));
    if (isFacultyReader && facultyTeachingTimetables.length > 1) {
      return [
        { id: FACULTY_ALL_TEACHING_SEMESTERS, name: t('facultyAllTeachingSemesters') },
        ...semesterRows,
      ];
    }
    return semesterRows;
  }, [facultyTeachingTimetables.length, isFacultyReader, publishedTimetableItems, t]);

  const semesterOptions = isAdmin
    ? [...(semestersData?.items ?? [])].sort((a, b) => a.number - b.number)
    : isStudentReader
      ? (semestersData?.items ?? [])
          .filter((row) => row.id === readerSemesterId)
          .map((row) => ({ id: row.id, name: row.name }))
      : readSemesterOptions;

  const selectedSemesterName = useMemo(() => {
    if (facultyAllTeaching) return t('facultyAllTeachingSemesters');
    const fromOptions = semesterOptions.find(
      (s) => s.id === semesterId || s.id === selectedSemesterId,
    )?.name;
    if (fromOptions) return fromOptions;
    if (timetable?.name) {
      return timetable.name.replace(/\s+timetable$/i, '').trim() || timetable.name;
    }
    return '';
  }, [facultyAllTeaching, semesterId, semesterOptions, selectedSemesterId, t, timetable?.name]);

  const selectedYearName = useMemo(() => {
    const years = yearsData?.items ?? [];
    return years.find((year) => year.id === selectedYearId)?.name || '';
  }, [yearsData?.items, selectedYearId]);

  const assignmentRows =
    generateResult && generateResult.timetable.semesterId === selectedSemesterId
      ? generateResult.assignments
      : [];
  const generateWarnings =
    generateResult && generateResult.timetable.semesterId === selectedSemesterId
      ? generateResult.warnings.filter(
          (line) =>
            !line.startsWith('--- JNU hard-constraint') &&
            !line.startsWith('Repaired overlap') &&
            !line.includes('local scheduler') &&
            !line.startsWith('PROVISIONAL:') &&
            !line.includes('AI suggested faculty'),
        )
      : [];

  return (
    <div className="space-y-6">
      <div className="timetable-no-print">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          actions={
            isAdmin ? (
              <PermissionGate permission={PERMISSIONS.TIMETABLE_MANAGE}>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={APP_ROUTES.INSTITUTION_COURSES_IMPORT}>
                      <Upload className="size-4" />
                      {t('importCourses')}
                    </Link>
                  </Button>
                  {!timetable ? (
                    <Button
                      type="button"
                      disabled={!selectedSemesterId || createTimetableMutation.isPending}
                      onClick={() => void handleCreateTimetable()}
                    >
                      {t('createTimetable')}
                    </Button>
                  ) : timetable.status !== 'published' ? (
                    <Button
                      type="button"
                      variant="default"
                      disabled={publishMutation.isPending}
                      onClick={() => void handlePublish()}
                    >
                      {t('publish')}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!selectedSemesterId || generateMutation.isPending}
                    onClick={() => {
                      void handleGenerate({ notes: '', replaceExisting: true });
                    }}
                  >
                    {generateMutation.isPending
                      ? t('loadOfficialGridLoading')
                      : t('loadOfficialGrid')}
                  </Button>
                  {timetable ? (
                    <Button
                      type="button"
                      disabled={createSlotMutation.isPending}
                      onClick={() => {
                        setEditing(null);
                        setFormError(null);
                        setDialogOpen(true);
                      }}
                    >
                      {t('addSlot')}
                    </Button>
                  ) : null}
                </div>
              </PermissionGate>
            ) : undefined
          }
        />
      </div>

      {gridSlots.length > 0 ? (
        <div className="timetable-print-only">
          <WeeklyTimetableGrid
            slots={gridSlots}
            dayLabels={dayLabels}
            timeColumnLabel={t('gridTimeColumn')}
            title={t('gridTitle')}
            subtitle={selectedSemesterName}
          />
        </div>
      ) : null}

      <Card className="timetable-no-print shadow-soft-md rounded-2xl">
        <CardHeader className="flex flex-row flex-nowrap items-center justify-between gap-4">
          <div className="min-w-0">
            <CardTitle>{t('gridTitle')}</CardTitle>
            <CardDescription>
              {isStudentReader
                ? t('studentClassViewHint', {
                    section: orgLabels.section(readerSectionId) || t('yourSection'),
                    year: selectedYearName || t('yourAcademicYear'),
                  })
                : isFacultyReader
                  ? t('facultyClassViewHint')
                  : `${t('tableDescription')} ${t('gridSchoolViewHint')}`}
            </CardDescription>
          </div>
          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            {timetable ? <TimetableStatusBadge status={timetable.status} /> : null}
            <ExportMenu
              filename={`timetable-${selectedSemesterId || 'export'}`}
              headers={exportHeaders}
              rows={exportRows}
              disabled={gridSlots.length === 0}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-nowrap items-center gap-3 overflow-x-auto">
            {isAdmin ? (
              <select
                aria-label={t('selectAcademicYear')}
                className="border-input bg-background flex h-10 w-40 shrink-0 rounded-lg border px-3 py-2 text-sm"
                value={selectedYearId}
                onChange={(e) => {
                  setAcademicYearId(e.target.value);
                  setSemesterId('');
                  setPage(1);
                  setGenerateResult(null);
                }}
              >
                {(yearsData?.items ?? []).length === 0 ? (
                  <option value="">{t('selectAcademicYear')}</option>
                ) : (
                  (yearsData?.items ?? []).map((year) => (
                    <option key={year.id} value={year.id}>
                      {year.name}
                    </option>
                  ))
                )}
              </select>
            ) : null}
            {isStudentReader ? (
              <>
                <div className="border-input bg-muted/30 flex h-10 min-w-[9rem] shrink-0 items-center rounded-lg border px-3 text-sm">
                  <span className="truncate">{selectedYearName || t('yourAcademicYear')}</span>
                </div>
                <div className="border-input bg-muted/30 flex h-10 min-w-[12rem] shrink-0 items-center rounded-lg border px-3 text-sm">
                  <span className="truncate font-medium">
                    {selectedSemesterName || t('selectSemester')}
                  </span>
                </div>
              </>
            ) : (
              <select
                aria-label={t('selectSemester')}
                className="border-input bg-background flex h-10 w-56 shrink-0 rounded-lg border px-3 py-2 text-sm"
                value={isFacultyReader && semesterId ? semesterId : selectedSemesterId}
                disabled={!isAdmin && publishedTimetablesQuery.isLoading}
                onChange={(e) => {
                  setSemesterId(e.target.value);
                  setPage(1);
                  setGenerateResult(null);
                }}
              >
                {semesterOptions.length === 0 ? (
                  <option value="">{t('selectSemester')}</option>
                ) : (
                  semesterOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            )}
            {isAdmin ? (
              <select
                aria-label={t('columns.day')}
                className="border-input bg-background flex h-10 w-36 shrink-0 rounded-lg border px-3 py-2 text-sm"
                value={dayFilter}
                onChange={(e) => {
                  setDayFilter(e.target.value as TimetableDayOfWeek | '');
                  setPage(1);
                }}
              >
                <option value="">{t('allDays')}</option>
                {dayOptions.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            ) : null}
            {isStudentReader ? (
              <div className="border-input bg-muted/30 flex h-10 min-w-[10rem] shrink-0 items-center rounded-lg border px-3 text-sm">
                <span className="truncate">
                  {orgLabels.section(readerSectionId) || t('yourSection')}
                </span>
              </div>
            ) : (
              <select
                aria-label={t('allSections')}
                className="border-input bg-background flex h-10 w-40 shrink-0 rounded-lg border px-3 py-2 text-sm"
                value={sectionFilter}
                onChange={(e) => {
                  setSectionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t('allSections')}</option>
                {sectionOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <Input
              className="h-10 w-72 shrink-0"
              placeholder={t('searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {formError ? <p className="text-destructive text-sm">{formError}</p> : null}

          {assignmentRows.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-foreground text-sm font-semibold">{t('assignmentsTitle')}</h3>
              <div className="flex flex-wrap gap-2">
                {assignmentRows.map((row) => (
                  <Badge key={`${row.courseId}-${row.facultyId}`} variant="secondary">
                    {row.facultyName} — {row.courseTitle}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          {generateWarnings.length > 0 ? (
            <div className="space-y-1">
              <h3 className="text-foreground text-sm font-semibold">{t('warningsTitle')}</h3>
              {generateWarnings.map((warning) => (
                <p key={warning} className="text-muted-foreground text-sm">
                  {warning}
                </p>
              ))}
            </div>
          ) : null}

          {isStudentReader &&
          !studentProfileQuery.isLoading &&
          (!readerSectionId || !readerSemesterId) ? (
            <EmptyState title={t('emptyTitle')} description={t('studentProfileIncomplete')} />
          ) : timetablesQuery.isLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : timetablesQuery.isError ? (
            <ErrorState message={t('loadFailed')} />
          ) : !timetable ? (
            <EmptyState
              title={draftTimetable ? t('notPublishedTitle') : t('emptyTitle')}
              description={
                draftTimetable
                  ? t('notPublishedDescription')
                  : isAdmin
                    ? t('emptyDescriptionAdmin')
                    : t('emptyDescriptionRead')
              }
            />
          ) : !isAdmin && timetable.status !== 'published' ? (
            <EmptyState title={t('notPublishedTitle')} description={t('notPublishedDescription')} />
          ) : gridSlotsQuery.isLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : gridSlotsQuery.isError ? (
            <ErrorState message={t('loadFailed')} />
          ) : (
            <div className="space-y-6">
              {gridSlots.length === 0 ? (
                <EmptyState
                  title={t('noSlotsTitle')}
                  description={isAdmin ? t('noSlotsDescriptionAdmin') : t('noSlotsDescriptionRead')}
                />
              ) : (
                <WeeklyTimetableGrid
                  slots={gridSlots}
                  dayLabels={dayLabels}
                  timeColumnLabel={t('gridTimeColumn')}
                  title={t('gridTitle')}
                  subtitle={selectedSemesterName}
                />
              )}
              {isAdmin ? (
                <div className="border-border space-y-4 border-t pt-6">
                  <div>
                    <h3 className="text-foreground text-base font-semibold">
                      {t('manageSlotsTitle')}
                    </h3>
                    <p className="text-muted-foreground text-sm">{t('tableDescription')}</p>
                  </div>
                  {slotsQuery.isLoading ? (
                    <Skeleton className="h-48 w-full rounded-xl" />
                  ) : slotsQuery.isError ? (
                    <ErrorState message={t('loadFailed')} />
                  ) : (
                    <>
                      <ResourceTable
                        columns={columns}
                        rows={filteredRows}
                        emptyTitle={t('noSlotsTitle')}
                        emptyDescription={t('noSlotsDescriptionAdmin')}
                        rowActions={(row) => (
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditing(row);
                                setFormError(null);
                                setDialogOpen(true);
                              }}
                            >
                              {tCommon('edit')}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              disabled={deleteSlotMutation.isPending}
                              onClick={() => void deleteSlotMutation.mutateAsync(row.id)}
                            >
                              {tCommon('delete')}
                            </Button>
                          </div>
                        )}
                      />
                      {slotsQuery.data?.meta ? (
                        <PaginationControls
                          page={slotsQuery.data.meta.page}
                          totalPages={slotsQuery.data.meta.totalPages}
                          hasNextPage={slotsQuery.data.meta.hasNextPage}
                          hasPrevPage={slotsQuery.data.meta.hasPrevPage}
                          total={slotsQuery.data.meta.total}
                          onPageChange={setPage}
                        />
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {isAdmin && timetable ? (
        <ResourceFormDialog
          open={dialogOpen}
          title={editing ? t('editSlot') : t('addSlot')}
          fields={formFields}
          initialValues={
            editing
              ? {
                  dayOfWeek: editing.dayOfWeek,
                  startTime: editing.startTime,
                  endTime: editing.endTime,
                  courseId: editing.courseId,
                  sectionId: editing.sectionId,
                  facultyId: editing.facultyId,
                  room: editing.room,
                }
              : {
                  dayOfWeek: 'mon',
                  startTime: '09:00',
                  endTime: '10:00',
                }
          }
          isSubmitting={createSlotMutation.isPending || updateSlotMutation.isPending}
          error={formError}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
            setFormError(null);
          }}
          onSubmit={handleSubmitSlot}
        />
      ) : null}
    </div>
  );
}
