'use client';

import { APP_ROUTES, PERMISSIONS } from '@learnova/constants';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
} from '@learnova/ui';
import { useState, type ChangeEvent } from 'react';
import { FormDraftStatus, FormStepper, FormStepperNav } from '@/components/shared/form-stepper';
import { PermissionGate } from '@/components/shared/protected-route';
import { useFormDraft } from '@/hooks/use-form-draft';
import {
  CampusSelect,
  DepartmentSelect,
  FacultyMultiSelect,
  FacultySelect,
  ProgramMultiSelect,
  SchoolSelect,
  SemesterMultiSelect,
} from '@/components/shared/entity-selects';
import {
  COURSE_CATEGORY_LABELS,
  COURSE_DIFFICULTY_LABELS,
  COURSE_ENROLLMENT_MODE_LABELS,
  COURSE_STATUS_LABELS,
  COURSE_VISIBILITY_LABELS,
  useCreateCourseMutation,
  useUpdateCourseMutation,
  type Course,
  type CourseCreateBody,
} from '@/features/course';
import { ApiClientError } from '@/lib/api/client';
import { useRouter } from '@/lib/i18n/routing';

const CATEGORIES = Object.keys(COURSE_CATEGORY_LABELS) as (keyof typeof COURSE_CATEGORY_LABELS)[];
const DIFFICULTIES = Object.keys(
  COURSE_DIFFICULTY_LABELS,
) as (keyof typeof COURSE_DIFFICULTY_LABELS)[];
const STATUSES = Object.keys(COURSE_STATUS_LABELS) as (keyof typeof COURSE_STATUS_LABELS)[];
const VISIBILITIES = Object.keys(
  COURSE_VISIBILITY_LABELS,
) as (keyof typeof COURSE_VISIBILITY_LABELS)[];
const ENROLLMENT_MODES = Object.keys(
  COURSE_ENROLLMENT_MODE_LABELS,
) as (keyof typeof COURSE_ENROLLMENT_MODE_LABELS)[];

const COURSE_FORM_STEPS = [
  { id: 'basics', label: 'Basics' },
  { id: 'academic', label: 'Academic' },
  { id: 'content', label: 'Content' },
  { id: 'publish', label: 'Publish' },
] as const;

interface CourseFormProps {
  mode: 'create' | 'edit';
  initial?: Course;
}

export function CourseForm({ mode, initial }: CourseFormProps) {
  const router = useRouter();
  const createMutation = useCreateCourseMutation();
  const updateMutation = useUpdateCourseMutation();
  const pending = createMutation.isPending || updateMutation.isPending;

  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const {
    data: draft,
    setData: setDraft,
    clearDraft,
    lastSavedAt,
    hasDraft,
  } = useFormDraft(
    {
      form: {
        courseCode: initial?.courseCode ?? '',
        slug: initial?.slug ?? '',
        title: initial?.title ?? '',
        subtitle: initial?.subtitle ?? '',
        description: initial?.description ?? '',
        shortDescription: initial?.shortDescription ?? '',
        campusId: initial?.campusId ?? '',
        schoolId: initial?.schoolId ?? '',
        departmentId: initial?.departmentId ?? '',
        coordinatorId: initial?.coordinatorId ?? '',
        category: initial?.category ?? 'programming',
        difficulty: initial?.difficulty ?? 'beginner',
        language: initial?.language ?? 'en',
        credits: String(initial?.credits ?? 3),
        estimatedHours: String(initial?.estimatedHours ?? 0),
        duration: initial?.duration ?? '',
        status: initial?.status ?? 'draft',
        visibility: initial?.visibility ?? 'institution',
        tags: (initial?.tags ?? []).join(', '),
        learningObjectives: (initial?.learningObjectives ?? []).join(', '),
        prerequisites: (initial?.prerequisites ?? []).join(', '),
        requirements: (initial?.requirements ?? []).join(', '),
        outcomes: (initial?.outcomes ?? []).join(', '),
        skills: (initial?.skills ?? []).join(', '),
        certificateEnabled: String(initial?.certificateEnabled ?? false),
        discussionEnabled: String(initial?.discussionEnabled ?? true),
        allowDownloads: String(initial?.allowDownloads ?? false),
        allowPreview: String(initial?.allowPreview ?? true),
        maxStudents: String(initial?.maxStudents ?? 0),
        enrollmentMode: initial?.enrollmentMode ?? 'open',
        enrollmentDeadline: initial?.enrollmentDeadline?.slice(0, 10) ?? '',
        waitlistEnabled: String(initial?.waitlistEnabled ?? false),
        publishDate: initial?.publishDate?.slice(0, 10) ?? '',
        archiveDate: initial?.archiveDate?.slice(0, 10) ?? '',
        seoTitle: initial?.seoTitle ?? '',
        seoDescription: initial?.seoDescription ?? '',
        seoKeywords: (initial?.seoKeywords ?? []).join(', '),
      },
      selectedProgramIds: initial?.programIds ?? [],
      selectedSemesterIds: initial?.semesterIds ?? [],
      selectedFacultyIds: initial?.facultyIds ?? [],
    },
    {
      key: mode === 'create' ? 'course-create' : `course-edit-${initial?.id ?? 'unknown'}`,
      enabled: mode === 'create',
    },
  );

  const { form, selectedProgramIds, selectedSemesterIds, selectedFacultyIds } = draft;

  const set = (key: keyof typeof form, value: string) => {
    setDraft((prev) => ({ ...prev, form: { ...prev.form, [key]: value } }));
  };

  const setSelectedProgramIds = (ids: string[]) => {
    setDraft((prev) => ({ ...prev, selectedProgramIds: ids }));
  };

  const setSelectedSemesterIds = (ids: string[]) => {
    setDraft((prev) => ({ ...prev, selectedSemesterIds: ids }));
  };

  const setSelectedFacultyIds = (ids: string[]) => {
    setDraft((prev) => ({ ...prev, selectedFacultyIds: ids }));
  };

  const canProceed = currentStep !== 0 || form.title.trim().length > 0;

  const onSubmit = async () => {
    setError(null);
    const body: CourseCreateBody = {
      ...(mode === 'edit' && {
        courseCode: form.courseCode.trim(),
        slug: form.slug.trim(),
      }),
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
      shortDescription: form.shortDescription.trim() || null,
      campusId: form.campusId.trim() || null,
      schoolId: form.schoolId.trim() || null,
      departmentId: form.departmentId.trim() || null,
      programIds: selectedProgramIds,
      semesterIds: selectedSemesterIds,
      facultyIds: selectedFacultyIds,
      coordinatorId: form.coordinatorId.trim() || null,
      category: form.category,
      difficulty: form.difficulty,
      language: form.language.trim(),
      credits: Number(form.credits) || 0,
      estimatedHours: Number(form.estimatedHours) || null,
      duration: form.duration.trim() || null,
      status: form.status,
      visibility: form.visibility,
      tags: form.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      learningObjectives: form.learningObjectives
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      prerequisites: form.prerequisites
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      requirements: form.requirements
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      outcomes: form.outcomes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      skills: form.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      certificateEnabled: form.certificateEnabled === 'true',
      discussionEnabled: form.discussionEnabled === 'true',
      allowDownloads: form.allowDownloads === 'true',
      allowPreview: form.allowPreview === 'true',
      maxStudents: Number(form.maxStudents) || null,
      enrollmentMode: form.enrollmentMode,
      enrollmentDeadline: form.enrollmentDeadline || null,
      waitlistEnabled: form.waitlistEnabled === 'true',
      publishDate: form.publishDate || null,
      archiveDate: form.archiveDate || null,
      seoTitle: form.seoTitle.trim() || null,
      seoDescription: form.seoDescription.trim() || null,
      seoKeywords: form.seoKeywords
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (mode === 'create') {
        const created = await createMutation.mutateAsync(body);
        clearDraft();
        router.push(`${APP_ROUTES.INSTITUTION_COURSES}/${created.id}`);
      } else if (initial) {
        await updateMutation.mutateAsync({ id: initial.id, body });
        clearDraft();
        router.push(`${APP_ROUTES.INSTITUTION_COURSES}/${initial.id}`);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save course.');
    }
  };

  const field = (
    key: keyof typeof form,
    label: string,
    opts?: { type?: string; rows?: number; autoComplete?: string; readOnly?: boolean },
  ) => (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" htmlFor={key}>
        {label}
      </label>
      {opts?.rows ? (
        <textarea
          id={key}
          rows={opts.rows}
          className="border-input bg-background min-h-28 w-full rounded-lg border px-3 py-2 text-sm"
          value={form[key]}
          disabled={pending}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
            set(key, e.target.value);
          }}
        />
      ) : (
        <Input
          id={key}
          type={opts?.type ?? 'text'}
          value={form[key]}
          disabled={pending || opts?.readOnly}
          readOnly={opts?.readOnly}
          autoComplete={opts?.autoComplete}
          onChange={(e) => {
            set(key, e.target.value);
          }}
        />
      )}
    </div>
  );

  const selectField = <T extends string>(
    key: keyof typeof form,
    label: string,
    options: readonly T[],
    labels: Record<T, string>,
  ) => (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" htmlFor={key}>
        {label}
      </label>
      <select
        id={key}
        value={form[key]}
        disabled={pending}
        onChange={(e) => {
          set(key, e.target.value);
        }}
        className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {labels[opt]}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <PermissionGate permission={PERMISSIONS.COURSE_MANAGE} enforce>
      <Card className="border-border/80 shadow-soft-md mx-auto w-full max-w-4xl rounded-2xl">
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>{mode === 'create' ? 'Create course' : 'Edit course'}</CardTitle>
              <CardDescription>
                Define course metadata, academic mappings, learning objectives, and SEO settings.
              </CardDescription>
            </div>
            <FormDraftStatus lastSavedAt={lastSavedAt} visible={mode === 'create' && hasDraft} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <FormStepper
            steps={[...COURSE_FORM_STEPS]}
            currentStep={currentStep}
            onStepChange={setCurrentStep}
          />

          {error ? (
            <p className="border-danger/30 bg-danger/10 text-danger rounded-lg border px-3 py-2 text-sm">
              {error}
            </p>
          ) : null}

          {currentStep === 0 ? (
            <div className="space-y-3">
              <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                Basic information
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {mode === 'edit' ? (
                  <>
                    {field('courseCode', 'Course code', { autoComplete: 'off', readOnly: true })}
                    {field('slug', 'Slug', { autoComplete: 'off', readOnly: true })}
                  </>
                ) : (
                  <p className="text-muted-foreground col-span-full text-sm">
                    Course code and URL slug will be assigned automatically from the title when you
                    save.
                  </p>
                )}
                {field('title', 'Title')}
                {field('subtitle', 'Subtitle')}
              </div>
              {field('shortDescription', 'Short description', { rows: 2 })}
              {field('description', 'Description', { rows: 4 })}
            </div>
          ) : null}

          {currentStep === 1 ? (
            <>
              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Academic mapping
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <CampusSelect
                    id="campusId"
                    value={form.campusId}
                    disabled={pending}
                    onChange={(value) => {
                      set('campusId', value);
                    }}
                  />
                  <SchoolSelect
                    id="schoolId"
                    value={form.schoolId}
                    disabled={pending}
                    onChange={(value) => {
                      set('schoolId', value);
                    }}
                  />
                  <DepartmentSelect
                    id="departmentId"
                    value={form.departmentId}
                    disabled={pending}
                    onChange={(value) => {
                      set('departmentId', value);
                    }}
                  />
                  <ProgramMultiSelect
                    label="Programs"
                    values={selectedProgramIds}
                    disabled={pending}
                    onChange={setSelectedProgramIds}
                  />
                  <SemesterMultiSelect
                    label="Semesters"
                    values={selectedSemesterIds}
                    disabled={pending}
                    onChange={setSelectedSemesterIds}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Faculty
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FacultyMultiSelect
                    label="Assigned faculty"
                    values={selectedFacultyIds}
                    disabled={pending}
                    onChange={setSelectedFacultyIds}
                  />
                  <FacultySelect
                    id="coordinatorId"
                    label="Coordinator"
                    value={form.coordinatorId}
                    disabled={pending}
                    allowEmpty
                    emptyLabel="No coordinator"
                    onChange={(value) => {
                      set('coordinatorId', value);
                    }}
                  />
                </div>
              </div>
            </>
          ) : null}

          {currentStep === 2 ? (
            <>
              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Course settings
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectField('category', 'Category', CATEGORIES, COURSE_CATEGORY_LABELS)}
                  {selectField('difficulty', 'Difficulty', DIFFICULTIES, COURSE_DIFFICULTY_LABELS)}
                  {field('language', 'Language')}
                  {field('credits', 'Credits', { type: 'number' })}
                  {field('estimatedHours', 'Estimated hours', { type: 'number' })}
                  {field('duration', 'Duration')}
                  {selectField('status', 'Status', STATUSES, COURSE_STATUS_LABELS)}
                  {selectField('visibility', 'Visibility', VISIBILITIES, COURSE_VISIBILITY_LABELS)}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Learning objectives & prerequisites
                </h3>
                {field('learningObjectives', 'Learning objectives (comma-separated)', { rows: 2 })}
                {field('prerequisites', 'Prerequisites (comma-separated)', { rows: 2 })}
                {field('requirements', 'Requirements (comma-separated)', { rows: 2 })}
                {field('outcomes', 'Outcomes (comma-separated)', { rows: 2 })}
                {field('skills', 'Skills (comma-separated)', { rows: 2 })}
              </div>
            </>
          ) : null}

          {currentStep === 3 ? (
            <>
              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Enrollment & flags
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectField(
                    'enrollmentMode',
                    'Enrollment mode',
                    ENROLLMENT_MODES,
                    COURSE_ENROLLMENT_MODE_LABELS,
                  )}
                  {field('maxStudents', 'Max students', { type: 'number' })}
                  {field('enrollmentDeadline', 'Enrollment deadline', { type: 'date' })}
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="waitlistEnabled">
                      Waitlist enabled
                    </label>
                    <select
                      id="waitlistEnabled"
                      value={form.waitlistEnabled}
                      disabled={pending}
                      onChange={(e) => {
                        set('waitlistEnabled', e.target.value);
                      }}
                      className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="certificateEnabled">
                      Certificate enabled
                    </label>
                    <select
                      id="certificateEnabled"
                      value={form.certificateEnabled}
                      disabled={pending}
                      onChange={(e) => {
                        set('certificateEnabled', e.target.value);
                      }}
                      className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="discussionEnabled">
                      Discussion enabled
                    </label>
                    <select
                      id="discussionEnabled"
                      value={form.discussionEnabled}
                      disabled={pending}
                      onChange={(e) => {
                        set('discussionEnabled', e.target.value);
                      }}
                      className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="allowDownloads">
                      Allow downloads
                    </label>
                    <select
                      id="allowDownloads"
                      value={form.allowDownloads}
                      disabled={pending}
                      onChange={(e) => {
                        set('allowDownloads', e.target.value);
                      }}
                      className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="allowPreview">
                      Allow preview
                    </label>
                    <select
                      id="allowPreview"
                      value={form.allowPreview}
                      disabled={pending}
                      onChange={(e) => {
                        set('allowPreview', e.target.value);
                      }}
                      className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  Tags & dates
                </h3>
                {field('tags', 'Tags (comma-separated)', { rows: 2 })}
                <div className="grid gap-4 sm:grid-cols-2">
                  {field('publishDate', 'Publish date', { type: 'date' })}
                  {field('archiveDate', 'Archive date', { type: 'date' })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
                  SEO
                </h3>
                {field('seoTitle', 'SEO title')}
                {field('seoDescription', 'SEO description', { rows: 3 })}
                {field('seoKeywords', 'SEO keywords (comma-separated)', { rows: 2 })}
              </div>
            </>
          ) : null}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3">
          <FormStepperNav
            currentStep={currentStep}
            totalSteps={COURSE_FORM_STEPS.length}
            onPrevious={() => {
              setCurrentStep((s) => Math.max(0, s - 1));
            }}
            onNext={() => {
              setCurrentStep((s) => Math.min(COURSE_FORM_STEPS.length - 1, s + 1));
            }}
            onSubmit={() => void onSubmit()}
            isSubmitting={pending}
            canProceed={canProceed}
            submitLabel={mode === 'create' ? 'Create course' : 'Update course'}
            extra={
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={pending}
                onClick={() => {
                  router.push(APP_ROUTES.INSTITUTION_COURSES);
                }}
              >
                Cancel
              </Button>
            }
          />
        </CardFooter>
      </Card>
    </PermissionGate>
  );
}
