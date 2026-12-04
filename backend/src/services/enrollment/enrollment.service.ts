import { Types } from 'mongoose';
import { EVENTS } from '@learnova/events';
import type {
  CreateEnrollmentInput,
  EnrollmentBulkEnrollInput,
  EnrollmentBulkIdsInput,
  EnrollmentBulkAssignFacultyInput,
  EnrollmentListQuery,
  EnrollmentExportQuery,
  EnrollmentImportConfirmInput,
  UpdateEnrollmentInput,
  EnrollmentSelfEnrollInput,
} from '@learnova/validation';
import { eventBus } from '../../events/index.js';
import { CourseModel } from '../../models/course.model.js';
import { StudentModel } from '../../models/student.model.js';
import { FacultyModel } from '../../models/faculty.model.js';
import { logger } from '../../utils/logger/index.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors/index.js';
import { enrollmentRepository } from '../../repositories/enrollment/index.js';
import {
  buildFacultyEnrollmentCourseFilter,
  scopeStudentEnrollmentFilter,
} from '../access/faculty-scope.js';
import { pruneSoeLearningCatalog } from '../institution/prune-soe-enrollments.js';

function shouldPruneSoeCatalog(actor: ActorContext): boolean {
  return actor.role !== 'student' && actor.role !== 'faculty';
}

export interface ActorContext {
  userId: string;
  email: string;
  institutionId: string | null;
  role: string;
}

function requireTenant(actor: ActorContext): string {
  if (!actor.institutionId) {
    throw new ForbiddenError('Institution context required');
  }
  return actor.institutionId;
}

function toDto(doc: {
  _id: Types.ObjectId;
  toObject?: () => Record<string, unknown>;
}): Record<string, unknown> {
  const raw =
    typeof doc.toObject === 'function'
      ? doc.toObject()
      : (doc as unknown as Record<string, unknown>);
  const { _id, __v, ...rest } = raw as Record<string, unknown> & {
    _id: Types.ObjectId;
    __v?: number;
  };

  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (value instanceof Types.ObjectId) {
      normalized[key] = String(value);
    } else if (value instanceof Date) {
      normalized[key] = value.toISOString();
    } else if (Array.isArray(value)) {
      normalized[key] = value.map((item) => (item instanceof Types.ObjectId ? String(item) : item));
    } else {
      normalized[key] = value;
    }
  }

  return {
    id: String(_id),
    ...normalized,
    deletedAt:
      rest.deletedAt instanceof Date ? rest.deletedAt.toISOString() : (rest.deletedAt ?? null),
  };
}

function pageMeta(total: number, page: number, limit: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

const CSV_HEADERS = [
  'enrollmentNumber',
  'studentId',
  'courseId',
  'status',
  'enrollmentMethod',
  'enrollmentDate',
  'approvalStatus',
  'completionStatus',
  'facultyId',
  'withdrawReason',
  'notes',
] as const;

function generateEnrollmentNumber(): string {
  return `ENR-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeCsv(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function rowsToCsv(rows: Record<string, unknown>[]): string {
  const lines = [CSV_HEADERS.join(',')];
  for (const row of rows) {
    lines.push(CSV_HEADERS.map((h) => escapeCsv(row[h])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

async function applyEnrollmentListScope(
  filter: Record<string, unknown>,
  actor: ActorContext,
  institutionId: string,
): Promise<Record<string, unknown>> {
  filter = await buildFacultyEnrollmentCourseFilter(filter, actor, institutionId);
  filter = await scopeStudentEnrollmentFilter(filter, actor, institutionId);
  return filter;
}

export class EnrollmentService {
  private async audit(
    event: Parameters<typeof enrollmentRepository.logAudit>[0]['event'],
    actor: ActorContext,
    institutionId: string,
    enrollmentId?: string | null,
    studentId?: string | null,
    courseId?: string | null,
    metadata?: Record<string, unknown>,
  ) {
    await enrollmentRepository.logAudit({
      event,
      institutionId,
      enrollmentId,
      studentId,
      courseId,
      userId: actor.userId,
      email: actor.email,
      metadata,
    });
  }

  async create(input: CreateEnrollmentInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);

    const existing = await enrollmentRepository.findActiveByStudentCourse(
      institutionId,
      input.studentId,
      input.courseId,
    );
    if (existing) {
      throw new ConflictError('Student is already enrolled in this course');
    }

    const student = await StudentModel.findOne({
      _id: input.studentId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const course = await CourseModel.findOne({
      _id: input.courseId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!course) {
      throw new NotFoundError('Course not found');
    }

    const doc = await enrollmentRepository.create({
      ...input,
      institutionId: new Types.ObjectId(institutionId),
      studentId: new Types.ObjectId(input.studentId),
      courseId: new Types.ObjectId(input.courseId),
      departmentId: input.departmentId
        ? new Types.ObjectId(input.departmentId)
        : student.departmentId,
      programId: input.programId ? new Types.ObjectId(input.programId) : student.programId,
      academicYearId: input.academicYearId
        ? new Types.ObjectId(input.academicYearId)
        : (student.academicYearId ?? null),
      semesterId: input.semesterId ? new Types.ObjectId(input.semesterId) : student.semesterId,
      sectionId: input.sectionId ? new Types.ObjectId(input.sectionId) : student.sectionId,
      facultyId: input.facultyId ? new Types.ObjectId(input.facultyId) : null,
      enrollmentNumber: generateEnrollmentNumber(),
      enrollmentDate: input.enrollmentDate ?? new Date(),
      enrollmentMethod: input.enrollmentMethod ?? 'manual',
      createdBy: new Types.ObjectId(actor.userId),
    });

    await this.audit(
      'enrollment_created',
      actor,
      institutionId,
      String(doc._id),
      input.studentId,
      input.courseId,
    );

    eventBus.emit(EVENTS.ENROLLMENT_CREATED, {
      enrollmentId: String(doc._id),
      studentId: input.studentId,
      courseId: input.courseId,
      institutionId,
    });

    if (doc.status === 'active' || doc.status === 'approved') {
      eventBus.emit(EVENTS.COURSE_ENROLLED, {
        enrollmentId: String(doc._id),
        studentId: input.studentId,
        courseId: input.courseId,
        institutionId,
      });
    }

    return toDto(doc);
  }

  async list(query: EnrollmentListQuery, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    if (shouldPruneSoeCatalog(actor)) {
      await pruneSoeLearningCatalog(institutionId);
    }
    let filter = enrollmentRepository.buildFilter(institutionId, query);

    filter = await applyEnrollmentListScope(filter, actor, institutionId);

    const result = await enrollmentRepository.listByFilter(
      filter,
      query.page,
      query.limit,
      query.sortBy,
      query.sortOrder,
    );
    return {
      items: result.items.map(toDto),
      meta: pageMeta(result.total, result.page, result.limit),
    };
  }

  async search(q: string, page: number, limit: number, actor: ActorContext) {
    requireTenant(actor);
    const query = { q, page, limit, sortBy: 'createdAt', sortOrder: 'desc' } as EnrollmentListQuery;
    return this.list(query, actor);
  }

  async get(id: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const doc = await enrollmentRepository.findById(institutionId, id);
    if (!doc) throw new NotFoundError('Enrollment not found');

    if (actor.role === 'student') {
      const studentRecord = await StudentModel.findOne({
        institutionId: new Types.ObjectId(institutionId),
        email: actor.email.toLowerCase(),
        deletedAt: null,
      }).exec();
      if (!studentRecord || String(doc.studentId) !== String(studentRecord._id)) {
        throw new ForbiddenError('Access denied');
      }
    } else if (actor.role === 'faculty') {
      const facultyRecord = await FacultyModel.findOne({
        institutionId: new Types.ObjectId(institutionId),
        email: actor.email.toLowerCase(),
        deletedAt: null,
      }).exec();
      if (!facultyRecord) throw new ForbiddenError('Faculty record not found');

      const course = await CourseModel.findOne({
        _id: doc.courseId,
        institutionId: new Types.ObjectId(institutionId),
        deletedAt: null,
        $or: [{ facultyIds: facultyRecord._id }, { coordinatorId: facultyRecord._id }],
      }).exec();
      if (!course) throw new ForbiddenError('Access denied');
    }

    return toDto(doc);
  }

  async update(id: string, input: UpdateEnrollmentInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const existing = await enrollmentRepository.findById(institutionId, id);
    if (!existing) throw new NotFoundError('Enrollment not found');

    const updates: Record<string, unknown> = {
      ...input,
      updatedBy: new Types.ObjectId(actor.userId),
    };

    if (input.facultyId !== undefined) {
      updates.facultyId = input.facultyId ? new Types.ObjectId(input.facultyId) : null;
    }

    const doc = await enrollmentRepository.updateById(institutionId, id, updates);
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_updated',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
    );

    eventBus.emit(EVENTS.ENROLLMENT_UPDATED, {
      enrollmentId: id,
      institutionId,
    });

    return toDto(doc);
  }

  async archive(id: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const doc = await enrollmentRepository.softDelete(institutionId, id);
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_deleted',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
    );

    eventBus.emit(EVENTS.ENROLLMENT_DELETED, {
      enrollmentId: id,
      institutionId,
    });

    return toDto(doc);
  }

  async restore(id: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const doc = await enrollmentRepository.restore(institutionId, id);
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_restored',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
    );

    return toDto(doc);
  }

  async approve(id: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const existing = await enrollmentRepository.findById(institutionId, id);
    if (!existing) throw new NotFoundError('Enrollment not found');

    const doc = await enrollmentRepository.updateById(institutionId, id, {
      status: 'approved',
      approvalStatus: 'approved',
      approvedBy: new Types.ObjectId(actor.userId),
      updatedBy: new Types.ObjectId(actor.userId),
    });
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_approved',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
    );

    eventBus.emit(EVENTS.ENROLLMENT_APPROVED, {
      enrollmentId: id,
      institutionId,
    });

    eventBus.emit(EVENTS.COURSE_ENROLLED, {
      enrollmentId: id,
      studentId: String(doc.studentId),
      courseId: String(doc.courseId),
      institutionId,
    });

    return toDto(doc);
  }

  async reject(id: string, reason: string | null, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const existing = await enrollmentRepository.findById(institutionId, id);
    if (!existing) throw new NotFoundError('Enrollment not found');

    const rejectionNote = reason?.trim() ? reason.trim() : null;
    const notes = rejectionNote
      ? existing.notes
        ? `${existing.notes}\nRejection: ${rejectionNote}`
        : rejectionNote
      : (existing.notes ?? null);

    const doc = await enrollmentRepository.updateById(institutionId, id, {
      status: 'rejected',
      approvalStatus: 'rejected',
      approvedBy: new Types.ObjectId(actor.userId),
      notes,
      updatedBy: new Types.ObjectId(actor.userId),
    });
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_rejected',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
      { reason },
    );

    eventBus.emit(EVENTS.ENROLLMENT_REJECTED, {
      enrollmentId: id,
      institutionId,
    });

    return toDto(doc);
  }

  async withdraw(id: string, reason: string | null, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const existing = await enrollmentRepository.findById(institutionId, id);
    if (!existing) throw new NotFoundError('Enrollment not found');

    if (actor.role === 'student') {
      const studentRecord = await StudentModel.findOne({
        institutionId: new Types.ObjectId(institutionId),
        email: actor.email.toLowerCase(),
        deletedAt: null,
      }).exec();
      if (!studentRecord || String(existing.studentId) !== String(studentRecord._id)) {
        throw new ForbiddenError('Can only withdraw own enrollments');
      }

      const course = await CourseModel.findOne({
        _id: existing.courseId,
        institutionId: new Types.ObjectId(institutionId),
        deletedAt: null,
      }).exec();
      if (course?.enrollmentDeadline && new Date() > course.enrollmentDeadline) {
        throw new ForbiddenError('Enrollment deadline has passed');
      }
    }

    const doc = await enrollmentRepository.updateById(institutionId, id, {
      status: 'withdrawn',
      withdrawReason: reason ?? null,
      updatedBy: new Types.ObjectId(actor.userId),
    });
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_withdrawn',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
      { reason },
    );

    eventBus.emit(EVENTS.ENROLLMENT_WITHDRAWN, {
      enrollmentId: id,
      institutionId,
    });

    await this.autoPromoteFromWaitlist(String(doc.courseId), actor);

    return toDto(doc);
  }

  async complete(id: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const existing = await enrollmentRepository.findById(institutionId, id);
    if (!existing) throw new NotFoundError('Enrollment not found');

    const doc = await enrollmentRepository.updateById(institutionId, id, {
      status: 'completed',
      completionStatus: 'completed',
      completionDate: new Date(),
      updatedBy: new Types.ObjectId(actor.userId),
    });
    if (!doc) throw new NotFoundError('Enrollment not found');

    await this.audit(
      'enrollment_completed',
      actor,
      institutionId,
      id,
      String(doc.studentId),
      String(doc.courseId),
    );

    eventBus.emit(EVENTS.ENROLLMENT_COMPLETED, {
      enrollmentId: id,
      institutionId,
    });

    return toDto(doc);
  }

  async selfEnroll(input: EnrollmentSelfEnrollInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    if (actor.role !== 'student') {
      throw new ForbiddenError('Only students can self-enroll');
    }

    const studentRecord = await StudentModel.findOne({
      institutionId: new Types.ObjectId(institutionId),
      email: actor.email.toLowerCase(),
      deletedAt: null,
    }).exec();
    if (!studentRecord) {
      throw new NotFoundError('Student record not found');
    }

    const course = await CourseModel.findOne({
      _id: input.courseId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!course) {
      throw new NotFoundError('Course not found');
    }

    if (course.enrollmentDeadline && new Date() > course.enrollmentDeadline) {
      throw new ForbiddenError('Enrollment deadline has passed');
    }

    if (course.enrollmentMode === 'closed') {
      throw new ForbiddenError('Course enrollment is closed');
    }

    if (course.enrollmentMode === 'invite') {
      throw new ForbiddenError('Course requires invitation');
    }

    const existing = await enrollmentRepository.findActiveByStudentCourse(
      institutionId,
      String(studentRecord._id),
      input.courseId,
    );
    if (existing) {
      throw new ConflictError('Already enrolled in this course');
    }

    if (course.maxStudents) {
      const activeCount = await enrollmentRepository.countActiveEnrollments(
        institutionId,
        input.courseId,
      );
      if (activeCount >= course.maxStudents) {
        if (course.waitlistEnabled) {
          const waitlistEntry = await enrollmentRepository.waitlistJoin(
            institutionId,
            String(studentRecord._id),
            input.courseId,
          );
          await this.audit(
            'waitlist_joined',
            actor,
            institutionId,
            null,
            String(studentRecord._id),
            input.courseId,
          );
          return { waitlisted: true, position: waitlistEntry.position };
        }
        throw new ForbiddenError('Course is full');
      }
    }

    const status = course.enrollmentMode === 'approval' ? 'pending' : 'active';
    const approvalStatus = course.enrollmentMode === 'approval' ? 'pending' : 'approved';

    const doc = await enrollmentRepository.create({
      institutionId: new Types.ObjectId(institutionId),
      studentId: studentRecord._id,
      courseId: new Types.ObjectId(input.courseId),
      departmentId: studentRecord.departmentId,
      programId: studentRecord.programId,
      academicYearId: studentRecord.academicYearId ?? null,
      semesterId: studentRecord.semesterId,
      sectionId: studentRecord.sectionId,
      status,
      approvalStatus,
      enrollmentNumber: generateEnrollmentNumber(),
      enrollmentMethod: 'self_enrollment',
      enrollmentDate: new Date(),
      notes: input.notes ?? null,
      createdBy: new Types.ObjectId(actor.userId),
    });

    await this.audit(
      'enrollment_created',
      actor,
      institutionId,
      String(doc._id),
      String(studentRecord._id),
      input.courseId,
    );

    eventBus.emit(EVENTS.ENROLLMENT_CREATED, {
      enrollmentId: String(doc._id),
      studentId: String(studentRecord._id),
      courseId: input.courseId,
      institutionId,
    });

    if (status === 'active') {
      eventBus.emit(EVENTS.COURSE_ENROLLED, {
        enrollmentId: String(doc._id),
        studentId: String(studentRecord._id),
        courseId: input.courseId,
        institutionId,
      });
    }

    return toDto(doc);
  }

  async joinWaitlist(courseId: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    if (actor.role !== 'student') {
      throw new ForbiddenError('Only students can join waitlist');
    }

    const studentRecord = await StudentModel.findOne({
      institutionId: new Types.ObjectId(institutionId),
      email: actor.email.toLowerCase(),
      deletedAt: null,
    }).exec();
    if (!studentRecord) {
      throw new NotFoundError('Student record not found');
    }

    const course = await CourseModel.findOne({
      _id: courseId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!course) {
      throw new NotFoundError('Course not found');
    }

    if (!course.waitlistEnabled) {
      throw new ForbiddenError('Waitlist is not enabled for this course');
    }

    const entry = await enrollmentRepository.waitlistJoin(
      institutionId,
      String(studentRecord._id),
      courseId,
    );

    await this.audit(
      'waitlist_joined',
      actor,
      institutionId,
      null,
      String(studentRecord._id),
      courseId,
    );

    return { position: entry.position, status: entry.status };
  }

  async leaveWaitlist(courseId: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    if (actor.role !== 'student') {
      throw new ForbiddenError('Only students can leave waitlist');
    }

    const studentRecord = await StudentModel.findOne({
      institutionId: new Types.ObjectId(institutionId),
      email: actor.email.toLowerCase(),
      deletedAt: null,
    }).exec();
    if (!studentRecord) {
      throw new NotFoundError('Student record not found');
    }

    const success = await enrollmentRepository.waitlistLeave(
      institutionId,
      String(studentRecord._id),
      courseId,
    );
    if (!success) {
      throw new NotFoundError('Waitlist entry not found');
    }

    await this.audit(
      'waitlist_left',
      actor,
      institutionId,
      null,
      String(studentRecord._id),
      courseId,
    );

    return { success: true };
  }

  async getWaitlist(courseId: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const entries = await enrollmentRepository.waitlistList(institutionId, courseId);
    return entries.map((e) => ({
      id: String(e._id),
      studentId: String(e.studentId),
      courseId: String(e.courseId),
      position: e.position,
      status: e.status,
      joinedAt: e.joinedAt.toISOString(),
    }));
  }

  private async autoPromoteFromWaitlist(courseId: string, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const next = await enrollmentRepository.waitlistPromoteNext(institutionId, courseId);
    if (!next) return;

    const course = await CourseModel.findOne({
      _id: courseId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!course) return;

    const student = await StudentModel.findOne({
      _id: next.studentId,
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!student) return;

    const status = course.enrollmentMode === 'approval' ? 'pending' : 'active';
    const approvalStatus = course.enrollmentMode === 'approval' ? 'pending' : 'approved';

    const doc = await enrollmentRepository.create({
      institutionId: new Types.ObjectId(institutionId),
      studentId: next.studentId,
      courseId: new Types.ObjectId(courseId),
      departmentId: student.departmentId,
      programId: student.programId,
      academicYearId: student.academicYearId ?? null,
      semesterId: student.semesterId,
      sectionId: student.sectionId,
      status,
      approvalStatus,
      enrollmentNumber: generateEnrollmentNumber(),
      enrollmentMethod: 'invite',
      enrollmentDate: new Date(),
      createdBy: new Types.ObjectId(actor.userId),
    });

    await this.audit(
      'waitlist_promoted',
      actor,
      institutionId,
      String(doc._id),
      String(next.studentId),
      courseId,
    );
    await this.audit(
      'enrollment_created',
      actor,
      institutionId,
      String(doc._id),
      String(next.studentId),
      courseId,
    );

    eventBus.emit(EVENTS.ENROLLMENT_CREATED, {
      enrollmentId: String(doc._id),
      studentId: String(next.studentId),
      courseId,
      institutionId,
    });
  }

  async bulkEnroll(input: EnrollmentBulkEnrollInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const results: {
      studentId: string;
      courseId: string;
      success: boolean;
      error?: string;
    }[] = [];

    for (const studentId of input.studentIds) {
      try {
        await this.create(
          {
            studentId,
            courseId: input.courseId,
            departmentId: input.departmentId,
            programId: input.programId,
            academicYearId: input.academicYearId,
            semesterId: input.semesterId,
            sectionId: input.sectionId,
            facultyId: input.facultyId,
            enrollmentMethod: 'bulk_import',
            completionStatus: 'not_started',
            notes: input.notes,
          },
          actor,
        );
        results.push({ studentId, courseId: input.courseId, success: true });
      } catch (error) {
        results.push({
          studentId,
          courseId: input.courseId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    await this.audit('enrollment_bulk_created', actor, institutionId, null, null, null, {
      count: results.filter((r) => r.success).length,
    });

    return { results };
  }

  async bulkApprove(input: EnrollmentBulkIdsInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    let count = 0;

    for (const id of input.ids) {
      try {
        await this.approve(id, actor);
        count++;
      } catch (error) {
        logger.warn({ error, enrollmentId: id }, 'Failed to approve enrollment');
      }
    }

    await this.audit('enrollment_bulk_approved', actor, institutionId, null, null, null, { count });

    return { count };
  }

  async bulkReject(input: EnrollmentBulkIdsInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    let count = 0;

    for (const id of input.ids) {
      try {
        await this.reject(id, null, actor);
        count++;
      } catch (error) {
        logger.warn({ error, enrollmentId: id }, 'Failed to reject enrollment');
      }
    }

    await this.audit('enrollment_bulk_rejected', actor, institutionId, null, null, null, { count });

    return { count };
  }

  async bulkDelete(input: EnrollmentBulkIdsInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const count = await enrollmentRepository.bulkArchive(institutionId, input.ids);

    await this.audit('enrollment_bulk_deleted', actor, institutionId, null, null, null, { count });

    eventBus.emit(EVENTS.ENROLLMENT_DELETED, { institutionId });

    return { count };
  }

  async bulkAssignFaculty(input: EnrollmentBulkAssignFacultyInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const count = await enrollmentRepository.bulkAssignFaculty(
      institutionId,
      input.ids,
      input.facultyId ?? null,
    );

    await this.audit('enrollment_bulk_faculty_assigned', actor, institutionId, null, null, null, {
      count,
      facultyId: input.facultyId,
    });

    return { count };
  }

  async getStats(actor: ActorContext) {
    const institutionId = requireTenant(actor);
    if (shouldPruneSoeCatalog(actor)) {
      await pruneSoeLearningCatalog(institutionId);
    }
    return enrollmentRepository.getStats(institutionId);
  }

  async previewImport(input: EnrollmentImportConfirmInput, actor: ActorContext) {
    requireTenant(actor);
    return {
      total: input.rows.length,
      preview: input.rows.slice(0, 10),
      dryRun: true,
    };
  }

  async import(input: EnrollmentImportConfirmInput, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const results: { row: number; success: boolean; error?: string }[] = [];
    const created: string[] = [];

    if (input.dryRun) {
      for (let i = 0; i < input.rows.length; i++) {
        const row = input.rows[i];
        if (!row?.studentId || !row?.courseId) {
          results.push({
            row: i + 1,
            success: false,
            error: 'studentId and courseId are required',
          });
        } else {
          results.push({ row: i + 1, success: true });
        }
      }
      return { results, dryRun: true };
    }

    for (let i = 0; i < input.rows.length; i++) {
      const row = input.rows[i];
      try {
        if (!row?.studentId || !row?.courseId) {
          throw new ValidationError('studentId and courseId are required');
        }
        const student = await StudentModel.findOne({
          _id: row.studentId,
          institutionId: new Types.ObjectId(institutionId),
          deletedAt: null,
        }).exec();
        if (!student) {
          throw new NotFoundError(`Student not found: ${row.studentId}`);
        }

        const doc = await enrollmentRepository.create({
          institutionId: new Types.ObjectId(institutionId),
          studentId: new Types.ObjectId(row.studentId),
          courseId: new Types.ObjectId(row.courseId),
          departmentId: student.departmentId,
          programId: student.programId,
          academicYearId: student.academicYearId ?? null,
          semesterId: student.semesterId,
          sectionId: student.sectionId,
          enrollmentNumber: generateEnrollmentNumber(),
          status: row.status ?? 'active',
          enrollmentMethod: 'bulk_import',
          enrollmentDate: row.enrollmentDate ? new Date(row.enrollmentDate) : new Date(),
          createdBy: new Types.ObjectId(actor.userId),
        });
        created.push(String(doc._id));
        results.push({ row: i + 1, success: true });
      } catch (error) {
        for (const id of created) {
          await enrollmentRepository.hardDelete(institutionId, id);
        }
        throw new ValidationError(
          `Import failed at row ${i + 1}, rolled back: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
        );
      }
    }

    await this.audit('enrollment_imported', actor, institutionId, null, null, null, {
      total: input.rows.length,
      success: results.filter((r) => r.success).length,
    });

    eventBus.emit(EVENTS.ENROLLMENT_IMPORTED, {
      institutionId,
      count: results.filter((r) => r.success).length,
    });

    return { results, dryRun: false };
  }

  async export(query: EnrollmentExportQuery, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const listQuery = { ...query, page: 1, limit: 10000 } as EnrollmentListQuery;
    const result = await this.list(listQuery, actor);

    const format = query.format ?? 'csv';
    if (format === 'csv') {
      const csv = rowsToCsv(result.items);
      await this.audit('enrollment_exported', actor, institutionId, null, null, null, {
        format,
        count: result.items.length,
      });
      eventBus.emit(EVENTS.ENROLLMENT_EXPORTED, { institutionId });
      return { data: csv, format: 'csv' };
    }

    throw new ValidationError('Unsupported export format');
  }

  async listAudit(enrollmentId: string | undefined, actor: ActorContext) {
    const institutionId = requireTenant(actor);
    const logs = await enrollmentRepository.listAudit(institutionId, enrollmentId);
    return logs.map((log) => ({
      id: String(log._id),
      event: log.event,
      institutionId: String(log.institutionId),
      enrollmentId: log.enrollmentId ? String(log.enrollmentId) : null,
      studentId: log.studentId ? String(log.studentId) : null,
      courseId: log.courseId ? String(log.courseId) : null,
      userId: log.userId ? String(log.userId) : null,
      email: log.email,
      metadata: log.metadata,
      createdAt: log.createdAt.toISOString(),
    }));
  }

  /**
   * Ensures the logged-in student is enrolled in every published course for their
   * current program + semester (e.g. B.Tech CSE Sem I). Idempotent — safe on every /me load.
   */
  async ensureStudentSemesterCatalogEnrollments(
    institutionId: string,
    studentId: string,
    createdByUserId: string,
  ) {
    const student = await StudentModel.findOne({
      _id: new Types.ObjectId(studentId),
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
    }).exec();
    if (!student?.programId || !student.semesterId) return;

    const courses = await CourseModel.find({
      institutionId: new Types.ObjectId(institutionId),
      deletedAt: null,
      status: 'published',
      programIds: student.programId,
      semesterIds: student.semesterId,
    })
      .select('_id')
      .lean()
      .exec();

    if (courses.length === 0) return;

    let created = 0;
    let synced = 0;
    for (const course of courses) {
      const courseId = String(course._id);
      const existing = await enrollmentRepository.findActiveByStudentCourse(
        institutionId,
        String(student._id),
        courseId,
      );
      if (existing) {
        const patch: Record<string, unknown> = {};
        if (
          student.semesterId &&
          (!existing.semesterId || String(existing.semesterId) !== String(student.semesterId))
        ) {
          patch.semesterId = student.semesterId;
        }
        if (
          student.programId &&
          (!existing.programId || String(existing.programId) !== String(student.programId))
        ) {
          patch.programId = student.programId;
        }
        if (
          student.sectionId &&
          (!existing.sectionId || String(existing.sectionId) !== String(student.sectionId))
        ) {
          patch.sectionId = student.sectionId;
        }
        if (
          student.academicYearId &&
          (!existing.academicYearId ||
            String(existing.academicYearId) !== String(student.academicYearId))
        ) {
          patch.academicYearId = student.academicYearId;
        }
        if (
          student.departmentId &&
          (!existing.departmentId || String(existing.departmentId) !== String(student.departmentId))
        ) {
          patch.departmentId = student.departmentId;
        }
        if (Object.keys(patch).length > 0) {
          await enrollmentRepository.updateById(institutionId, String(existing._id), patch);
          synced += 1;
        }
        continue;
      }

      await enrollmentRepository.create({
        institutionId: new Types.ObjectId(institutionId),
        studentId: student._id,
        courseId: course._id,
        departmentId: student.departmentId,
        programId: student.programId,
        academicYearId: student.academicYearId ?? null,
        semesterId: student.semesterId,
        sectionId: student.sectionId,
        status: 'active',
        approvalStatus: 'approved',
        completionStatus: 'not_started',
        enrollmentNumber: generateEnrollmentNumber(),
        enrollmentMethod: 'manual',
        enrollmentDate: new Date(),
        createdBy: new Types.ObjectId(createdByUserId),
      });
      created += 1;
    }

    if (created > 0 || synced > 0) {
      logger.info(
        {
          studentId: String(student._id),
          created,
          synced,
          semesterId: String(student.semesterId),
        },
        'Synced student semester catalog enrollments',
      );
    }
  }

  async getOwnEnrollments(query: EnrollmentListQuery, actor: ActorContext) {
    requireTenant(actor);
    if (actor.role !== 'student') {
      throw new ForbiddenError('Only students can view own enrollments');
    }

    const institutionId = requireTenant(actor);
    const student = await StudentModel.findOne({
      institutionId: new Types.ObjectId(institutionId),
      email: actor.email.toLowerCase(),
      deletedAt: null,
    })
      .select('_id')
      .lean()
      .exec();
    if (student) {
      await this.ensureStudentSemesterCatalogEnrollments(
        institutionId,
        String(student._id),
        actor.userId,
      );
    }

    const resolved: EnrollmentListQuery = {
      page: query.page ?? 1,
      limit: query.limit ?? 200,
      sortBy: query.sortBy ?? 'enrollmentDate',
      sortOrder: query.sortOrder ?? 'desc',
      q: query.q,
      status: query.status,
      approvalStatus: query.approvalStatus,
      completionStatus: query.completionStatus,
      courseId: query.courseId,
      academicYearId: query.academicYearId,
      semesterId: query.semesterId,
      sectionId: query.sectionId,
    };
    return this.list(resolved, actor);
  }
}

export const enrollmentService = new EnrollmentService();
