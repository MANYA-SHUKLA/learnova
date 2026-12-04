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
  Skeleton,
} from '@learnova/ui';
import { ArrowLeft, BookOpen, Calendar, CheckCircle2, UserRound, XCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import { PermissionGate } from '@/components/shared/protected-route';
import { ErrorState, useOrgLabels } from '@/features/institution';
import { useCourse } from '@/features/course';
import { useFaculty } from '@/features/faculty';
import { useStudent } from '@/features/student';
import {
  formatEnrollmentApprovalStatus,
  formatEnrollmentCompletionStatus,
  formatEnrollmentMethod,
  formatEnrollmentStatus,
  useApproveEnrollmentMutation,
  useCompleteEnrollmentMutation,
  useEnrollment,
  useRejectEnrollmentMutation,
  useWithdrawEnrollmentMutation,
} from '@/features/enrollment';
import { Link } from '@/lib/i18n/routing';

export default function EnrollmentDetailPage() {
  const params = useParams();
  const id = typeof params['id'] === 'string' ? params['id'] : '';
  const query = useEnrollment(id);
  const enrollment = query.data;
  const labels = useOrgLabels();
  const studentQuery = useStudent(enrollment?.studentId ?? '', Boolean(enrollment?.studentId));
  const courseQuery = useCourse(enrollment?.courseId ?? '', Boolean(enrollment?.courseId));
  const facultyQuery = useFaculty(enrollment?.facultyId ?? '', Boolean(enrollment?.facultyId));

  const approveMutation = useApproveEnrollmentMutation();
  const rejectMutation = useRejectEnrollmentMutation();
  const withdrawMutation = useWithdrawEnrollmentMutation();
  const completeMutation = useCompleteEnrollmentMutation();

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <Skeleton className="h-8 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (query.isError || !enrollment) {
    return (
      <ErrorState
        message={
          query.error instanceof Error ? query.error.message : 'Failed to load enrollment details.'
        }
        onRetry={() => void query.refetch()}
      />
    );
  }

  const canApprove = enrollment.approvalStatus === 'pending';
  const canReject = enrollment.approvalStatus === 'pending';
  const canWithdraw = enrollment.status === 'active' || enrollment.status === 'approved';
  const canComplete = enrollment.status === 'active';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={APP_ROUTES.INSTITUTION_ENROLLMENTS}>
            <ArrowLeft className="size-4" />
            Back
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-primary text-sm font-medium">Enrollment Details</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {enrollment.enrollmentNumber}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Enrolled on {enrollment.enrollmentDate.slice(0, 10)}
          </p>
        </div>
        <Badge variant="secondary" className="text-base">
          {formatEnrollmentStatus(enrollment.status)}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Student information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow icon={UserRound} label="Student" value={studentQuery.data?.fullName ?? '—'} />
            {studentQuery.data?.studentId ? (
              <InfoRow label="Student ID" value={studentQuery.data.studentId} />
            ) : null}
            <InfoRow
              icon={Calendar}
              label="Enrollment date"
              value={enrollment.enrollmentDate.slice(0, 10)}
            />
            <InfoRow
              icon={Calendar}
              label="Method"
              value={formatEnrollmentMethod(enrollment.enrollmentMethod)}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Course information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow
              icon={BookOpen}
              label="Course"
              value={
                courseQuery.data
                  ? `${courseQuery.data.courseCode} — ${courseQuery.data.title}`
                  : '—'
              }
            />
            {enrollment.facultyId ? (
              <InfoRow
                icon={UserRound}
                label="Faculty"
                value={facultyQuery.data?.fullName ?? '—'}
              />
            ) : null}
            {enrollment.sectionId ? (
              <InfoRow label="Section" value={labels.section(enrollment.sectionId) ?? '—'} />
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Academic references</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {enrollment.departmentId ? (
              <InfoRow
                label="Department"
                value={labels.department(enrollment.departmentId) ?? '—'}
              />
            ) : null}
            {enrollment.programId ? (
              <InfoRow label="Program" value={labels.program(enrollment.programId) ?? '—'} />
            ) : null}
            {enrollment.academicYearId ? (
              <InfoRow
                label="Academic year"
                value={labels.year(enrollment.academicYearId) ?? '—'}
              />
            ) : null}
            {enrollment.semesterId ? (
              <InfoRow label="Semester" value={labels.semester(enrollment.semesterId) ?? '—'} />
            ) : null}
            {!enrollment.departmentId &&
            !enrollment.programId &&
            !enrollment.academicYearId &&
            !enrollment.semesterId ? (
              <p className="text-muted-foreground text-sm">No references set</p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Status information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Status" value={formatEnrollmentStatus(enrollment.status)} />
            <InfoRow
              label="Approval"
              value={formatEnrollmentApprovalStatus(enrollment.approvalStatus)}
            />
            <InfoRow
              label="Completion"
              value={formatEnrollmentCompletionStatus(enrollment.completionStatus)}
            />
            {enrollment.completionDate ? (
              <InfoRow
                icon={Calendar}
                label="Completion date"
                value={enrollment.completionDate.slice(0, 10)}
              />
            ) : null}
          </CardContent>
        </Card>
      </div>

      {enrollment.notes ? (
        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-wrap text-sm">{enrollment.notes}</p>
          </CardContent>
        </Card>
      ) : null}

      {enrollment.withdrawReason ? (
        <Card className="border-danger/20 bg-danger/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-danger text-base">Withdraw reason</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-danger/90 whitespace-pre-wrap text-sm">
              {enrollment.withdrawReason}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <PermissionGate permission={PERMISSIONS.ENROLLMENT_MANAGE}>
        <Card className="border-border/80 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Actions</CardTitle>
            <CardDescription>Manage enrollment status and approval</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {canApprove ? (
                <Button
                  disabled={approveMutation.isPending}
                  onClick={() => void approveMutation.mutateAsync(id)}
                >
                  <CheckCircle2 className="size-4" />
                  Approve enrollment
                </Button>
              ) : null}
              {canReject ? (
                <Button
                  variant="outline"
                  disabled={rejectMutation.isPending}
                  onClick={() => {
                    const r = prompt('Rejection reason (optional):') ?? '';
                    void rejectMutation.mutateAsync({ id, reason: r });
                  }}
                >
                  <XCircle className="size-4" />
                  Reject enrollment
                </Button>
              ) : null}
              {canComplete ? (
                <Button
                  variant="outline"
                  disabled={completeMutation.isPending}
                  onClick={() => void completeMutation.mutateAsync(id)}
                >
                  Mark as completed
                </Button>
              ) : null}
              {canWithdraw ? (
                <Button
                  variant="danger"
                  disabled={withdrawMutation.isPending}
                  onClick={() => {
                    const r = prompt('Withdrawal reason (optional):') ?? '';
                    void withdrawMutation.mutateAsync({ id, reason: r });
                  }}
                >
                  Withdraw student
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </PermissionGate>

      <Card className="border-border/80 rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Metadata</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Created</span>
            <span className="tabular-nums">
              {enrollment.createdAt.slice(0, 19).replace('T', ' ')}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Updated</span>
            <span className="tabular-nums">
              {enrollment.updatedAt.slice(0, 19).replace('T', ' ')}
            </span>
          </div>
          {enrollment.deletedAt ? (
            <div className="flex justify-between">
              <span>Deleted</span>
              <span className="tabular-nums">
                {enrollment.deletedAt.slice(0, 19).replace('T', ' ')}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon?: typeof UserRound;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-muted-foreground flex items-center gap-2">
        {Icon ? <Icon className="size-4" /> : null}
        {label}
      </span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
