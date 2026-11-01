import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  academicYears,
  admissionApplications,
  classLevels,
  enrollments,
  parentStudents,
  parents,
  refreshSessions,
  schoolBranches,
  students,
  streams,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import { nextStudentAdmissionNo } from "../../shared/sequences.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";

const placementSubquery = sql`coalesce((
  select json_build_object(
    'enrollmentId', e.id,
    'streamId', s.id,
    'streamName', s.name,
    'classLevelId', cl.id,
    'className', cl.name,
    'academicYearId', ay.id,
    'academicYear', ay.name
  )
  from "enrollments" e
  inner join "streams" s on s.id = e.stream_id
  inner join "class_levels" cl on cl.id = s.class_level_id
  inner join "academic_years" ay on ay.id = e.academic_year_id
  where e.student_id = ${students.id} and e.status = 'ACTIVE'
  limit 1
), 'null'::json)`;

const guardiansSubquery = sql`coalesce((
  select json_agg(json_build_object(
    'id', p.id,
    'name', btrim(concat_ws(' ', p.first_name, p.middle_name, p.last_name)),
    'relation', p.relation,
    'phone', p.phone
  ) order by ps.is_primary_contact desc, p.last_name)
  from "student_parents" ps
  inner join "parents" p on p.id = ps.parent_id
  where ps.student_id = ${students.id}
), '[]'::json)`;

async function findStudent(database, schoolId, studentId, actor) {
  const [student] = await database
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);
  if (!student) throw new NotFoundError("Student not found");
  if (actor.role === "BRANCH_ADMIN" && student.branchId !== actor.branchId) {
    throw new ForbiddenError(
      "Branch administrators can only manage students in their assigned branch",
    );
  }
  return student;
}

async function validateStream(database, schoolId, streamId) {
  const [stream] = await database
    .select({ id: streams.id })
    .from(streams)
    .where(and(eq(streams.id, streamId), eq(streams.schoolId, schoolId)))
    .limit(1);
  if (!stream) throw new NotFoundError("Stream not found in this school");
  return stream;
}

async function validateAcademicYear(database, schoolId, academicYearId) {
  const [year] = await database
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(
      and(
        eq(academicYears.id, academicYearId),
        eq(academicYears.schoolId, schoolId),
      ),
    )
    .limit(1);
  if (!year) throw new NotFoundError("Academic year not found in this school");
  return year;
}

export class StudentService {
  static async list(schoolId, actor, { page, pageSize, isActive, search, streamId, classLevelId, branchId }) {
    const database = getDatabase();
    const filters = [eq(students.schoolId, schoolId)];
    if (actor.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    } else if (branchId) {
      filters.push(eq(students.branchId, branchId));
    }
    if (isActive && isActive !== "all") {
      filters.push(eq(students.isActive, isActive === "true"));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      const tokens = search.split(/\s+/).filter(Boolean);
      const nameMatch =
        tokens.length > 1
          ? and(...tokens.map((token) => ilike(fullName, `%${token}%`)))
          : ilike(fullName, term);
      filters.push(
        or(
          nameMatch,
          ilike(students.firstName, term),
          ilike(students.lastName, term),
          ilike(students.admissionNo, term),
          ilike(students.birthCertificateNumber, term),
        ),
      );
    }
    if (streamId) {
      filters.push(
        sql`exists (select 1 from "enrollments" e where e.student_id = ${students.id} and e.status = 'ACTIVE' and e.stream_id = ${streamId})`,
      );
    }
    if (classLevelId) {
      filters.push(
        sql`exists (select 1 from "enrollments" e inner join "streams" s on s.id = e.stream_id where e.student_id = ${students.id} and e.status = 'ACTIVE' and s.class_level_id = ${classLevelId})`,
      );
    }
    const where = and(...filters);
    const [totalRow] = await database
      .select({ total: count() })
      .from(students)
      .where(where);
    const rows = await database
      .select({
        student: students,
        branchName: schoolBranches.name,
        placement: placementSubquery,
        guardians: guardiansSubquery,
      })
      .from(students)
      .leftJoin(
        schoolBranches,
        and(
          eq(schoolBranches.id, students.branchId),
          eq(schoolBranches.schoolId, students.schoolId),
        ),
      )
      .where(where)
      .orderBy(asc(students.lastName), asc(students.firstName))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return {
      items: rows.map(({ student, branchName, placement, guardians }) => ({
        id: student.id,
        firstName: student.firstName,
        middleName: student.middleName,
        lastName: student.lastName,
        fullName: [student.firstName, student.middleName, student.lastName]
          .filter(Boolean)
          .join(" "),
        admissionNo: student.admissionNo,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        birthCertificateNumber: student.birthCertificateNumber,
        bloodGroup: student.bloodGroup,
        admissionDate: student.admissionDate,
        isActive: student.isActive,
        isSuspended: student.isSuspended,
        suspensionReason: student.suspensionReason,
        suspendedAt: student.suspendedAt,
        branchId: student.branchId,
        branchName: branchName || null,
        userId: student.userId,
        placement: placement || null,
        guardians: guardians || [],
      })),
      total: Number(totalRow?.total || 0),
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(Number(totalRow?.total || 0) / pageSize)),
    };
  }

  static async create(schoolId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const branchId =
      actor.role === "BRANCH_ADMIN" ? actor.branchId : input.branchId ?? null;
    if (branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch) throw new NotFoundError("Branch not found in this school");
    }
    let placement = null;
    if (input.placement) {
      await validateStream(database, schoolId, input.placement.streamId);
      await validateAcademicYear(
        database,
        schoolId,
        input.placement.academicYearId,
      );
      placement = input.placement;
    }
    if (input.guardianIds?.length) {
      const [guardianCount] = await database
        .select({ total: count() })
        .from(parents)
        .where(
          and(
            eq(parents.schoolId, schoolId),
            inArray(parents.id, input.guardianIds),
          ),
        );
      if (Number(guardianCount?.total || 0) !== input.guardianIds.length) {
        throw new NotFoundError("One or more guardians were not found in this school");
      }
    }
    const studentId = randomUUID();
    const student = await database.transaction(async (tx) => {
      let admissionNo = input.admissionNo;
      if (admissionNo) {
        const [duplicate] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.schoolId, schoolId),
              eq(students.admissionNo, admissionNo),
            ),
          )
          .limit(1);
        if (duplicate)
          throw new ConflictError(
            "That admission number is already used by another student",
          );
      } else {
        admissionNo = await nextStudentAdmissionNo(tx, schoolId);
      }
      const [created] = await tx
        .insert(students)
        .values({
          id: studentId,
          schoolId,
          branchId,
          firstName: input.firstName,
          middleName: input.middleName ?? null,
          lastName: input.lastName,
          gender: input.gender,
          dateOfBirth: input.dateOfBirth,
          nationalIdNumber: input.nationalIdNumber ?? null,
          passportNumber: input.passportNumber ?? null,
          birthCertificateNumber: input.birthCertificateNumber ?? null,
          bloodGroup: input.bloodGroup ?? null,
          admissionNo,
          admissionDate: input.admissionDate ?? new Date().toISOString().slice(0, 10),
        })
        .returning();
      if (placement) {
        await tx.insert(enrollments).values({
          id: randomUUID(),
          schoolId,
          studentId: created.id,
          streamId: placement.streamId,
          academicYearId: placement.academicYearId,
          status: "ACTIVE",
        });
      }
      for (const [index, parentId] of (input.guardianIds || []).entries()) {
        await tx.insert(parentStudents).values({
          parentId,
          studentId: created.id,
          isPrimaryContact: index === 0,
          isFinanciallyResponsible: index === 0,
          canPickUp: true,
        });
      }
      return created;
    });
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: student.id,
      metadata: { admissionNo: student.admissionNo, source: "students-directory" },
      ...auditContext,
    });
    return student;
  }

  static async details(schoolId, studentId, actor) {
    const database = getDatabase();
    const student = await findStudent(database, schoolId, studentId, actor);
    const [branch, placements, guardians, application] = await Promise.all([
      student.branchId
        ? database
            .select({ id: schoolBranches.id, name: schoolBranches.name })
            .from(schoolBranches)
            .where(
              and(
                eq(schoolBranches.id, student.branchId),
                eq(schoolBranches.schoolId, schoolId),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
      database
        .select({
          enrollmentId: enrollments.id,
          status: enrollments.status,
          enrolledAt: enrollments.enrolledAt,
          streamId: streams.id,
          streamName: streams.name,
          classLevelId: classLevels.id,
          className: classLevels.name,
          academicYearId: academicYears.id,
          academicYear: academicYears.name,
        })
        .from(enrollments)
        .innerJoin(streams, eq(enrollments.streamId, streams.id))
        .innerJoin(classLevels, eq(streams.classLevelId, classLevels.id))
        .innerJoin(academicYears, eq(enrollments.academicYearId, academicYears.id))
        .where(
          and(eq(enrollments.studentId, studentId), eq(enrollments.schoolId, schoolId)),
        )
        .orderBy(desc(enrollments.enrolledAt)),
      database
        .select({
          id: parents.id,
          firstName: parents.firstName,
          middleName: parents.middleName,
          lastName: parents.lastName,
          relation: parents.relation,
          phone: parents.phone,
          email: parents.email,
          isPrimaryContact: parentStudents.isPrimaryContact,
        })
        .from(parentStudents)
        .innerJoin(parents, eq(parentStudents.parentId, parents.id))
        .where(
          and(
            eq(parentStudents.studentId, studentId),
            eq(parents.schoolId, schoolId),
          ),
        )
        .orderBy(desc(parentStudents.isPrimaryContact), asc(parents.lastName)),
      database
        .select({
          id: admissionApplications.id,
          applicationNo: admissionApplications.applicationNo,
          status: admissionApplications.status,
          academicYear: academicYears.name,
        })
        .from(admissionApplications)
        .innerJoin(
          academicYears,
          and(
            eq(admissionApplications.academicYearId, academicYears.id),
            eq(admissionApplications.schoolId, academicYears.schoolId),
          ),
        )
        .where(
          and(
            eq(admissionApplications.convertedStudentId, studentId),
            eq(admissionApplications.schoolId, schoolId),
          ),
        )
        .limit(1),
    ]);
    return {
      ...student,
      fullName: [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(" "),
      branchName: branch[0]?.name || null,
      placements,
      guardians: guardians.map((guardian) => ({
        ...guardian,
        name: [guardian.firstName, guardian.middleName, guardian.lastName]
          .filter(Boolean)
          .join(" "),
      })),
      application: application[0] || null,
    };
  }

  static async update(schoolId, studentId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    if (input.branchId !== undefined && actor.role === "BRANCH_ADMIN") {
      throw new ForbiddenError(
        "Branch administrators cannot move students between branches",
      );
    }
    const updates = {};
    for (const field of [
      "firstName",
      "middleName",
      "lastName",
      "gender",
      "dateOfBirth",
      "nationalIdNumber",
      "passportNumber",
      "birthCertificateNumber",
      "bloodGroup",
      "branchId",
    ]) {
      if (input[field] !== undefined) updates[field] = input[field];
    }
    if (updates.branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, updates.branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch) throw new NotFoundError("Branch not found in this school");
    }
    const student = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(students)
        .set({ ...updates })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();
      if (!updated) throw new NotFoundError("Student not found");
      const namesChanged =
        updates.firstName !== undefined ||
        updates.lastName !== undefined ||
        updates.middleName !== undefined;
      if (namesChanged && updated.userId) {
        await tx
          .update(users)
          .set({
            fullName: [updated.firstName, updated.middleName, updated.lastName]
              .filter(Boolean)
              .join(" "),
          })
          .where(eq(users.id, updated.userId));
      }
      return updated;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: student.id,
      metadata: { fields: Object.keys(updates) },
      ...auditContext,
    });
    return student;
  }

  static async setPlacement(schoolId, studentId, actor, { streamId, academicYearId }, auditContext = {}) {
    const database = getDatabase();
    await findStudent(database, schoolId, studentId, actor);
    await validateStream(database, schoolId, streamId);
    await validateAcademicYear(database, schoolId, academicYearId);
    const enrollment = await database.transaction(async (tx) => {
      await tx
        .update(enrollments)
        .set({ status: "TRANSFERRED" })
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        );
      const [created] = await tx
        .insert(enrollments)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          streamId,
          academicYearId,
          status: "ACTIVE",
        })
        .returning();
      return created;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: { placement: true, enrollmentId: enrollment.id },
      ...auditContext,
    });
    return enrollment;
  }

  static async setActive(schoolId, studentId, actor, isActive, auditContext = {}) {
    const database = getDatabase();
    await findStudent(database, schoolId, studentId, actor);
    const [student] = await database
      .update(students)
      .set({ isActive })
      .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
      .returning();
    if (!student) throw new NotFoundError("Student not found");
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: { isActive },
      ...auditContext,
    });
    return student;
  }

  static async setSuspension(
    schoolId,
    studentId,
    actor,
    { isSuspended, reason },
    auditContext = {},
  ) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    const now = new Date();
    const student = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(students)
        .set(
          isSuspended
            ? {
                isSuspended: true,
                suspensionReason: reason,
                suspendedAt: now,
                suspendedBy: actor.id,
              }
            : {
                isSuspended: false,
                suspensionReason: null,
                suspendedAt: null,
                suspendedBy: null,
              },
        )
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();
      if (!updated) throw new NotFoundError("Student not found");

      if (isSuspended) {
        const linkedUsers = await tx
          .select({ id: users.id })
          .from(parentStudents)
          .innerJoin(parents, eq(parentStudents.parentId, parents.id))
          .innerJoin(
            users,
            and(eq(users.id, parents.userId), eq(users.role, "PARENT")),
          )
          .where(
            and(
              eq(parentStudents.studentId, studentId),
              eq(parents.schoolId, schoolId),
            ),
          );
        const userIds = [
          existing.userId,
          ...linkedUsers.map(({ id }) => id),
        ].filter(Boolean);

        if (userIds.length) {
          await tx
            .update(users)
            .set({ currentSessionId: null })
            .where(inArray(users.id, userIds));
          await tx
            .update(refreshSessions)
            .set({ revokedAt: now, updatedAt: now })
            .where(
              and(
                inArray(refreshSessions.userId, userIds),
                isNull(refreshSessions.revokedAt),
              ),
            );
        }
      }

      return updated;
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: {
        isSuspended,
        reason: isSuspended ? reason : null,
      },
      ...auditContext,
    });
    return student;
  }
}
