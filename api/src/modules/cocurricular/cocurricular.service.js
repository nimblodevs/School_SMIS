import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  academicYears,
  achievements,
  activities,
  activityEvents,
  activityMemberships,
  activitySessionAttendance,
  activitySessions,
  activityStaff,
  activityTerms,
  classLevels,
  enrollments,
  eventParticipants,
  parents,
  parentStudents,
  staff,
  streams,
  students,
  teachers,
  terms,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import { sendActivityEventNoticeEmail } from "../../shared/email.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  buildReportCardCocurricularSection,
  checkCapacity,
  detectMembershipClashes,
  detectSessionClashes,
  findStudentsWithoutActivity,
  isActiveEligibleStudent,
  normalizeTimeHHMM,
  summarizeAttendanceRecords,
} from "./cocurricular.logic.js";

const FULL_MANAGEMENT_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "BRANCH_ADMIN",
]);

function normalizeRole(role) {
  return role?.toUpperCase() === "SCHOOL_ADMIN" ? "ADMIN" : role;
}

function isCoordinatorActor(actor) {
  const role = normalizeRole(actor?.role);
  if (FULL_MANAGEMENT_ROLES.has(role)) return true;
  return (
    role === "STAFF" &&
    Array.isArray(actor?.modulePermissions) &&
    actor.modulePermissions.includes("COCURRICULAR")
  );
}

async function resolveActorEmployeeIds(database, schoolId, actor) {
  if (!actor?.id) return { teacherId: null, staffId: null };
  const [teacherRow, staffRow] = await Promise.all([
    database
      .select({ id: teachers.id })
      .from(teachers)
      .where(and(eq(teachers.schoolId, schoolId), eq(teachers.userId, actor.id)))
      .limit(1),
    database
      .select({ id: staff.id })
      .from(staff)
      .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, actor.id)))
      .limit(1),
  ]);
  return {
    teacherId: teacherRow[0]?.id || null,
    staffId: staffRow[0]?.id || null,
  };
}

async function isAssignedActivityPatron(database, schoolId, activityId, actor) {
  const { teacherId, staffId } = await resolveActorEmployeeIds(
    database,
    schoolId,
    actor,
  );
  if (!teacherId && !staffId) return false;

  const filters = [
    eq(activityStaff.schoolId, schoolId),
    eq(activityStaff.activityId, activityId),
  ];
  if (teacherId && staffId) {
    filters.push(
      or(
        eq(activityStaff.teacherId, teacherId),
        eq(activityStaff.staffId, staffId),
      ),
    );
  } else if (teacherId) {
    filters.push(eq(activityStaff.teacherId, teacherId));
  } else {
    filters.push(eq(activityStaff.staffId, staffId));
  }

  const [assignment] = await database
    .select({ id: activityStaff.id })
    .from(activityStaff)
    .where(and(...filters))
    .limit(1);
  return Boolean(assignment);
}

async function assertCanManageActivity(database, schoolId, activityId, actor) {
  const role = normalizeRole(actor?.role);
  if (role === "STUDENT" || role === "PARENT" || role === "BURSAR") {
    throw new ForbiddenError("You do not have permission to manage activities");
  }
  if (isCoordinatorActor(actor)) return true;

  if (role === "TEACHER") {
    const assigned = await isAssignedActivityPatron(
      database,
      schoolId,
      activityId,
      actor,
    );
    if (assigned) return true;
    throw new ForbiddenError(
      "Only assigned patrons or coaches can manage this activity",
    );
  }

  throw new ForbiddenError("You do not have permission to manage this activity");
}

async function findActivityOrThrow(database, schoolId, activityId) {
  const [activity] = await database
    .select()
    .from(activities)
    .where(
      and(eq(activities.id, activityId), eq(activities.schoolId, schoolId)),
    )
    .limit(1);
  if (!activity) throw new NotFoundError("Activity not found");
  return activity;
}

async function assertStudentAccess(database, schoolId, studentId, actor) {
  const [student] = await database
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);
  if (!student) throw new NotFoundError("Student not found");

  const role = normalizeRole(actor?.role);
  if (role === "BURSAR") {
    throw new ForbiddenError("Access denied to student co-curricular records");
  }
  if (role === "STUDENT") {
    if (student.userId !== actor.id) {
      throw new ForbiddenError(
        "Students can only view their own co-curricular records",
      );
    }
    return student;
  }
  if (role === "PARENT") {
    const [parent] = await database
      .select({ id: parents.id })
      .from(parents)
      .where(and(eq(parents.schoolId, schoolId), eq(parents.userId, actor.id)))
      .limit(1);
    if (!parent) {
      throw new ForbiddenError("Parent profile not found for this account");
    }
    const [link] = await database
      .select({ parentId: parentStudents.parentId })
      .from(parentStudents)
      .where(
        and(
          eq(parentStudents.parentId, parent.id),
          eq(parentStudents.studentId, studentId),
        ),
      )
      .limit(1);
    if (!link) {
      throw new ForbiddenError(
        "Parents can only view co-curricular records for linked children",
      );
    }
    return student;
  }
  if (role === "BRANCH_ADMIN" && actor.branchId && student.branchId !== actor.branchId) {
    throw new ForbiddenError(
      "Branch administrators can only view students in their assigned branch",
    );
  }
  return student;
}

function formatFullName(row) {
  return [row?.firstName, row?.middleName, row?.lastName]
    .filter(Boolean)
    .join(" ");
}

export class CocurricularService {
  static async getMetadata(schoolId) {
    const database = getDatabase();
    const [
      yearRows,
      termRows,
      classRows,
      streamRows,
      teacherRows,
      staffRows,
      studentRows,
    ] = await Promise.all([
      database
        .select()
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId))
        .orderBy(desc(academicYears.startDate)),
      database
        .select({
          id: terms.id,
          name: terms.name,
          academicYearId: terms.academicYearId,
          academicYearName: academicYears.name,
          startDate: terms.startDate,
          endDate: terms.endDate,
        })
        .from(terms)
        .leftJoin(
          academicYears,
          and(
            eq(academicYears.id, terms.academicYearId),
            eq(academicYears.schoolId, terms.schoolId),
          ),
        )
        .where(eq(terms.schoolId, schoolId))
        .orderBy(desc(terms.startDate), asc(terms.name)),
      database
        .select()
        .from(classLevels)
        .where(eq(classLevels.schoolId, schoolId))
        .orderBy(asc(classLevels.name)),
      database
        .select()
        .from(streams)
        .where(eq(streams.schoolId, schoolId))
        .orderBy(asc(streams.name)),
      database
        .select({
          id: teachers.id,
          userId: teachers.userId,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          email: users.email,
        })
        .from(teachers)
        .leftJoin(users, eq(users.id, teachers.userId))
        .where(eq(teachers.schoolId, schoolId))
        .orderBy(asc(teachers.lastName), asc(teachers.firstName)),
      database
        .select({
          id: staff.id,
          userId: staff.userId,
          firstName: staff.firstName,
          middleName: staff.middleName,
          lastName: staff.lastName,
          jobTitle: staff.jobTitle,
          department: staff.department,
          email: users.email,
        })
        .from(staff)
        .leftJoin(users, eq(users.id, staff.userId))
        .where(eq(staff.schoolId, schoolId))
        .orderBy(asc(staff.lastName), asc(staff.firstName)),
      database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          isActive: students.isActive,
          lifecycleStatus: students.lifecycleStatus,
          isSuspended: students.isSuspended,
          classLevelId: streams.classLevelId,
          className: classLevels.name,
          streamId: streams.id,
          streamName: streams.name,
        })
        .from(students)
        .leftJoin(
          enrollments,
          and(
            eq(enrollments.studentId, students.id),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.isActive, true),
            eq(students.lifecycleStatus, "ACTIVE"),
            eq(students.isSuspended, false),
          ),
        )
        .orderBy(asc(students.lastName), asc(students.firstName)),
    ]);

    const streamsByClass = new Map();
    for (const s of streamRows) {
      const list = streamsByClass.get(s.classLevelId) || [];
      list.push({ id: s.id, name: s.name, classLevelId: s.classLevelId });
      streamsByClass.set(s.classLevelId, list);
    }

    return {
      academicYears: yearRows,
      terms: termRows,
      classes: classRows.map((c) => ({
        ...c,
        streams: streamsByClass.get(c.id) || [],
      })),
      staffCandidates: [
        ...teacherRows.map((t) => ({
          id: t.id,
          kind: "TEACHER",
          teacherId: t.id,
          staffId: null,
          fullName: formatFullName(t),
          subtitle: "Teacher",
          email: t.email || null,
        })),
        ...staffRows.map((s) => ({
          id: s.id,
          kind: "STAFF",
          teacherId: null,
          staffId: s.id,
          fullName: formatFullName(s),
          subtitle: s.jobTitle || s.department || "Staff",
          email: s.email || null,
        })),
      ],
      students: studentRows.map((s) => ({
        id: s.id,
        fullName: formatFullName(s),
        admissionNo: s.admissionNo,
        classLevelId: s.classLevelId || null,
        className: s.className || null,
        streamId: s.streamId || null,
        streamName: s.streamName || null,
      })),
    };
  }

  static async listActivities(
    schoolId,
    actor,
    { type, termId, status, search, assignedToMe, page = 1, pageSize = 50 },
  ) {
    const database = getDatabase();
    const filters = [eq(activities.schoolId, schoolId)];
    if (type) filters.push(eq(activities.type, type));
    if (status) filters.push(eq(activities.status, status));
    if (search) {
      const q = `%${search}%`;
      filters.push(
        or(ilike(activities.name, q), ilike(activities.description, q)),
      );
    }
    if (termId) {
      filters.push(
        sql`exists (
          select 1 from "activity_terms" at
          where at.activity_id = ${activities.id}
            and at.school_id = ${schoolId}
            and at.term_id = ${termId}
        )`,
      );
    }

    if (assignedToMe) {
      const { teacherId, staffId } = await resolveActorEmployeeIds(
        database,
        schoolId,
        actor,
      );
      if (!teacherId && !staffId) {
        return { items: [], total: 0, page, pageSize, pageCount: 1 };
      }
      const staffFilter =
        teacherId && staffId
          ? sql`(ast.teacher_id = ${teacherId} or ast.staff_id = ${staffId})`
          : teacherId
            ? sql`ast.teacher_id = ${teacherId}`
            : sql`ast.staff_id = ${staffId}`;
      filters.push(
        sql`exists (
          select 1 from "activity_staff" ast
          where ast.activity_id = ${activities.id}
            and ast.school_id = ${schoolId}
            and ${staffFilter}
        )`,
      );
    }

    const rows = await database
      .select({
        activity: activities,
        minClassLevelName: classLevels.name,
      })
      .from(activities)
      .leftJoin(
        classLevels,
        and(
          eq(classLevels.id, activities.minClassLevelId),
          eq(classLevels.schoolId, activities.schoolId),
        ),
      )
      .where(and(...filters))
      .orderBy(asc(activities.name));

    const total = rows.length;
    const pagedRows = rows.slice((page - 1) * pageSize, page * pageSize);
    const activityIds = pagedRows.map((r) => r.activity.id);

    if (activityIds.length === 0) {
      return {
        items: [],
        total,
        page,
        pageSize,
        pageCount: Math.max(1, Math.ceil(total / pageSize)),
      };
    }

    const [termRows, staffRows, membershipRows, sessionRows, eventRows] =
      await Promise.all([
        database
          .select({
            activityId: activityTerms.activityId,
            termId: terms.id,
            termName: terms.name,
            academicYearId: academicYears.id,
            academicYearName: academicYears.name,
          })
          .from(activityTerms)
          .innerJoin(terms, eq(terms.id, activityTerms.termId))
          .innerJoin(
            academicYears,
            eq(academicYears.id, activityTerms.academicYearId),
          )
          .where(
            and(
              eq(activityTerms.schoolId, schoolId),
              inArray(activityTerms.activityId, activityIds),
            ),
          )
          .orderBy(desc(terms.startDate)),
        database
          .select({
            id: activityStaff.id,
            activityId: activityStaff.activityId,
            teacherId: activityStaff.teacherId,
            staffId: activityStaff.staffId,
            role: activityStaff.role,
            teacherFirstName: teachers.firstName,
            teacherMiddleName: teachers.middleName,
            teacherLastName: teachers.lastName,
            staffFirstName: staff.firstName,
            staffMiddleName: staff.middleName,
            staffLastName: staff.lastName,
          })
          .from(activityStaff)
          .leftJoin(teachers, eq(teachers.id, activityStaff.teacherId))
          .leftJoin(staff, eq(staff.id, activityStaff.staffId))
          .where(
            and(
              eq(activityStaff.schoolId, schoolId),
              inArray(activityStaff.activityId, activityIds),
            ),
          ),
        database
          .select({
            activityId: activityMemberships.activityId,
            termId: activityMemberships.termId,
            status: activityMemberships.status,
          })
          .from(activityMemberships)
          .where(
            and(
              eq(activityMemberships.schoolId, schoolId),
              inArray(activityMemberships.activityId, activityIds),
              eq(activityMemberships.status, "ACTIVE"),
              ...(termId ? [eq(activityMemberships.termId, termId)] : []),
            ),
          ),
        database
          .select({
            activityId: activitySessions.activityId,
            id: activitySessions.id,
            date: activitySessions.date,
          })
          .from(activitySessions)
          .where(
            and(
              eq(activitySessions.schoolId, schoolId),
              inArray(activitySessions.activityId, activityIds),
            ),
          ),
        database
          .select({
            activityId: activityEvents.activityId,
            id: activityEvents.id,
            date: activityEvents.date,
          })
          .from(activityEvents)
          .where(
            and(
              eq(activityEvents.schoolId, schoolId),
              inArray(activityEvents.activityId, activityIds),
            ),
          ),
      ]);

    const { teacherId: actorTeacherId, staffId: actorStaffId } =
      await resolveActorEmployeeIds(database, schoolId, actor);

    const termsByActivity = new Map();
    for (const r of termRows) {
      const list = termsByActivity.get(r.activityId) || [];
      list.push(r);
      termsByActivity.set(r.activityId, list);
    }

    const staffByActivity = new Map();
    for (const r of staffRows) {
      const list = staffByActivity.get(r.activityId) || [];
      list.push({
        id: r.id,
        teacherId: r.teacherId,
        staffId: r.staffId,
        role: r.role,
        fullName: r.teacherId
          ? [r.teacherFirstName, r.teacherMiddleName, r.teacherLastName]
              .filter(Boolean)
              .join(" ")
          : [r.staffFirstName, r.staffMiddleName, r.staffLastName]
              .filter(Boolean)
              .join(" "),
      });
      staffByActivity.set(r.activityId, list);
    }

    const memberCounts = new Map();
    for (const m of membershipRows) {
      memberCounts.set(m.activityId, (memberCounts.get(m.activityId) || 0) + 1);
    }

    const sessionCounts = new Map();
    for (const s of sessionRows) {
      sessionCounts.set(s.activityId, (sessionCounts.get(s.activityId) || 0) + 1);
    }

    const eventCounts = new Map();
    for (const e of eventRows) {
      eventCounts.set(e.activityId, (eventCounts.get(e.activityId) || 0) + 1);
    }

    const coordinator = isCoordinatorActor(actor);

    return {
      items: pagedRows.map(({ activity, minClassLevelName }) => {
        const assignedStaff = staffByActivity.get(activity.id) || [];
        const isAssigned = assignedStaff.some(
          (s) =>
            (actorTeacherId && s.teacherId === actorTeacherId) ||
            (actorStaffId && s.staffId === actorStaffId),
        );
        return {
          ...activity,
          minClassLevelName: minClassLevelName || null,
          terms: termsByActivity.get(activity.id) || [],
          staff: assignedStaff,
          activeMembersCount: memberCounts.get(activity.id) || 0,
          sessionsCount: sessionCounts.get(activity.id) || 0,
          eventsCount: eventCounts.get(activity.id) || 0,
          canManage: coordinator || isAssigned,
        };
      }),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async getActivityDetails(schoolId, activityId, actor) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);

    const [
      minClassRows,
      termRows,
      staffRows,
      membershipRows,
      sessionRows,
      eventRows,
      achievementRows,
    ] = await Promise.all([
      activity.minClassLevelId
        ? database
            .select({ id: classLevels.id, name: classLevels.name })
            .from(classLevels)
            .where(
              and(
                eq(classLevels.id, activity.minClassLevelId),
                eq(classLevels.schoolId, schoolId),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
      database
        .select({
          id: activityTerms.id,
          termId: terms.id,
          termName: terms.name,
          academicYearId: academicYears.id,
          academicYearName: academicYears.name,
          startDate: terms.startDate,
          endDate: terms.endDate,
        })
        .from(activityTerms)
        .innerJoin(terms, eq(terms.id, activityTerms.termId))
        .innerJoin(
          academicYears,
          eq(academicYears.id, activityTerms.academicYearId),
        )
        .where(
          and(
            eq(activityTerms.schoolId, schoolId),
            eq(activityTerms.activityId, activityId),
          ),
        )
        .orderBy(desc(terms.startDate)),
      database
        .select({
          id: activityStaff.id,
          teacherId: activityStaff.teacherId,
          staffId: activityStaff.staffId,
          role: activityStaff.role,
          createdAt: activityStaff.createdAt,
          teacherFirstName: teachers.firstName,
          teacherMiddleName: teachers.middleName,
          teacherLastName: teachers.lastName,
          staffFirstName: staff.firstName,
          staffMiddleName: staff.middleName,
          staffLastName: staff.lastName,
          staffJobTitle: staff.jobTitle,
        })
        .from(activityStaff)
        .leftJoin(teachers, eq(teachers.id, activityStaff.teacherId))
        .leftJoin(staff, eq(staff.id, activityStaff.staffId))
        .where(
          and(
            eq(activityStaff.schoolId, schoolId),
            eq(activityStaff.activityId, activityId),
          ),
        ),
      database
        .select({
          id: activityMemberships.id,
          studentId: activityMemberships.studentId,
          termId: activityMemberships.termId,
          termName: terms.name,
          role: activityMemberships.role,
          status: activityMemberships.status,
          joinedAt: activityMemberships.joinedAt,
          withdrawnAt: activityMemberships.withdrawnAt,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          className: classLevels.name,
          streamName: streams.name,
        })
        .from(activityMemberships)
        .innerJoin(students, eq(students.id, activityMemberships.studentId))
        .innerJoin(terms, eq(terms.id, activityMemberships.termId))
        .leftJoin(
          enrollments,
          and(
            eq(enrollments.studentId, students.id),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .where(
          and(
            eq(activityMemberships.schoolId, schoolId),
            eq(activityMemberships.activityId, activityId),
          ),
        )
        .orderBy(asc(students.lastName), asc(students.firstName)),
      database
        .select({
          id: activitySessions.id,
          activityId: activitySessions.activityId,
          termId: activitySessions.termId,
          termName: terms.name,
          date: activitySessions.date,
          startTime: activitySessions.startTime,
          endTime: activitySessions.endTime,
          venue: activitySessions.venue,
          notes: activitySessions.notes,
        })
        .from(activitySessions)
        .leftJoin(terms, eq(terms.id, activitySessions.termId))
        .where(
          and(
            eq(activitySessions.schoolId, schoolId),
            eq(activitySessions.activityId, activityId),
          ),
        )
        .orderBy(desc(activitySessions.date), asc(activitySessions.startTime)),
      database
        .select({
          id: activityEvents.id,
          activityId: activityEvents.activityId,
          termId: activityEvents.termId,
          termName: terms.name,
          title: activityEvents.title,
          type: activityEvents.type,
          date: activityEvents.date,
          venue: activityEvents.venue,
          opponentOrHost: activityEvents.opponentOrHost,
          level: activityEvents.level,
          result: activityEvents.result,
          notes: activityEvents.notes,
          notifiedAt: activityEvents.notifiedAt,
        })
        .from(activityEvents)
        .leftJoin(terms, eq(terms.id, activityEvents.termId))
        .where(
          and(
            eq(activityEvents.schoolId, schoolId),
            eq(activityEvents.activityId, activityId),
          ),
        )
        .orderBy(desc(activityEvents.date)),
      database
        .select({
          id: achievements.id,
          studentId: achievements.studentId,
          activityId: achievements.activityId,
          eventId: achievements.eventId,
          termId: achievements.termId,
          termName: terms.name,
          title: achievements.title,
          level: achievements.level,
          position: achievements.position,
          date: achievements.date,
          notes: achievements.notes,
          studentFirstName: students.firstName,
          studentMiddleName: students.middleName,
          studentLastName: students.lastName,
        })
        .from(achievements)
        .leftJoin(students, eq(students.id, achievements.studentId))
        .leftJoin(terms, eq(terms.id, achievements.termId))
        .where(
          and(
            eq(achievements.schoolId, schoolId),
            eq(achievements.activityId, activityId),
          ),
        )
        .orderBy(desc(achievements.date)),
    ]);

    const { teacherId: actorTeacherId, staffId: actorStaffId } =
      await resolveActorEmployeeIds(database, schoolId, actor);
    const assignedStaff = staffRows.map((r) => ({
      id: r.id,
      teacherId: r.teacherId,
      staffId: r.staffId,
      role: r.role,
      kind: r.teacherId ? "TEACHER" : "STAFF",
      jobTitle: r.teacherId ? "Teacher" : r.staffJobTitle || "Staff",
      fullName: r.teacherId
        ? [r.teacherFirstName, r.teacherMiddleName, r.teacherLastName]
            .filter(Boolean)
            .join(" ")
        : [r.staffFirstName, r.staffMiddleName, r.staffLastName]
            .filter(Boolean)
            .join(" "),
    }));

    const isAssigned = assignedStaff.some(
      (s) =>
        (actorTeacherId && s.teacherId === actorTeacherId) ||
        (actorStaffId && s.staffId === actorStaffId),
    );
    const canManage = isCoordinatorActor(actor) || isAssigned;

    const sessionIds = sessionRows.map((s) => s.id);
    const attendanceCountsBySession = new Map();
    if (sessionIds.length > 0) {
      const attRows = await database
        .select({
          sessionId: activitySessionAttendance.sessionId,
          status: activitySessionAttendance.status,
        })
        .from(activitySessionAttendance)
        .where(
          and(
            eq(activitySessionAttendance.schoolId, schoolId),
            inArray(activitySessionAttendance.sessionId, sessionIds),
          ),
        );
      for (const a of attRows) {
        const entry = attendanceCountsBySession.get(a.sessionId) || {
          present: 0,
          absent: 0,
          excused: 0,
          total: 0,
        };
        if (a.status === "PRESENT") entry.present += 1;
        else if (a.status === "ABSENT") entry.absent += 1;
        else if (a.status === "EXCUSED") entry.excused += 1;
        entry.total += 1;
        attendanceCountsBySession.set(a.sessionId, entry);
      }
    }

    const eventIds = eventRows.map((e) => e.id);
    const participantCountsByEvent = new Map();
    if (eventIds.length > 0) {
      const pRows = await database
        .select({
          eventId: eventParticipants.eventId,
          guardianConsent: eventParticipants.guardianConsent,
        })
        .from(eventParticipants)
        .where(
          and(
            eq(eventParticipants.schoolId, schoolId),
            inArray(eventParticipants.eventId, eventIds),
          ),
        );
      for (const p of pRows) {
        const entry = participantCountsByEvent.get(p.eventId) || {
          total: 0,
          consented: 0,
        };
        entry.total += 1;
        if (p.guardianConsent) entry.consented += 1;
        participantCountsByEvent.set(p.eventId, entry);
      }
    }

    return {
      ...activity,
      minClassLevelName: minClassRows[0]?.name || null,
      canManage,
      isCoordinator: isCoordinatorActor(actor),
      terms: termRows,
      staff: assignedStaff,
      members: membershipRows.map((m) => ({
        id: m.id,
        studentId: m.studentId,
        studentName: formatFullName(m),
        admissionNo: m.admissionNo,
        className: m.className || null,
        streamName: m.streamName || null,
        termId: m.termId,
        termName: m.termName,
        role: m.role,
        status: m.status,
        joinedAt: m.joinedAt,
        withdrawnAt: m.withdrawnAt,
      })),
      sessions: sessionRows.map((s) => ({
        ...s,
        startTime: normalizeTimeHHMM(s.startTime),
        endTime: normalizeTimeHHMM(s.endTime),
        attendanceSummary: attendanceCountsBySession.get(s.id) || {
          present: 0,
          absent: 0,
          excused: 0,
          total: 0,
        },
      })),
      events: eventRows.map((e) => ({
        ...e,
        participantSummary: participantCountsByEvent.get(e.id) || {
          total: 0,
          consented: 0,
        },
      })),
      achievements: achievementRows.map((a) => ({
        id: a.id,
        studentId: a.studentId,
        studentName: a.studentId
          ? [a.studentFirstName, a.studentMiddleName, a.studentLastName]
              .filter(Boolean)
              .join(" ")
          : null,
        activityId: a.activityId,
        eventId: a.eventId,
        termId: a.termId,
        termName: a.termName,
        title: a.title,
        level: a.level,
        position: a.position,
        date: a.date,
        notes: a.notes,
      })),
    };
  }

  static async createActivity(schoolId, actor, input, auditContext = {}) {
    if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only administrators, managers, or permitted coordinators can create activities",
      );
    }
    const database = getDatabase();

    const [duplicate] = await database
      .select({ id: activities.id })
      .from(activities)
      .where(
        and(eq(activities.schoolId, schoolId), eq(activities.name, input.name)),
      )
      .limit(1);
    if (duplicate) {
      throw new ConflictError("An activity with this name already exists");
    }

    if (input.minClassLevelId) {
      const [level] = await database
        .select({ id: classLevels.id })
        .from(classLevels)
        .where(
          and(
            eq(classLevels.id, input.minClassLevelId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!level) throw new NotFoundError("Minimum class level not found");
    }

    let termRows = [];
    if (input.termIds?.length) {
      termRows = await database
        .select({ id: terms.id, academicYearId: terms.academicYearId })
        .from(terms)
        .where(and(eq(terms.schoolId, schoolId), inArray(terms.id, input.termIds)));
      if (termRows.length !== new Set(input.termIds).size) {
        throw new NotFoundError("One or more selected terms were not found");
      }
    }

    const activityId = randomUUID();
    const created = await database.transaction(async (tx) => {
      const [row] = await tx
        .insert(activities)
        .values({
          id: activityId,
          schoolId,
          name: input.name,
          type: input.type,
          description: input.description ?? null,
          status: input.status ?? "ACTIVE",
          maxMembers: input.maxMembers ?? null,
          minClassLevelId: input.minClassLevelId ?? null,
          updatedAt: new Date(),
        })
        .returning();

      for (const term of termRows) {
        await tx.insert(activityTerms).values({
          id: randomUUID(),
          schoolId,
          activityId: row.id,
          academicYearId: term.academicYearId,
          termId: term.id,
        });
      }
      return row;
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_activity",
      entityId: created.id,
      metadata: { activityId: created.id, activityName: created.name, type: created.type },
      ...auditContext,
    });

    return created;
  }

  static async updateActivity(
    schoolId,
    activityId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const existing = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    if (input.name && input.name !== existing.name) {
      const [duplicate] = await database
        .select({ id: activities.id })
        .from(activities)
        .where(
          and(
            eq(activities.schoolId, schoolId),
            eq(activities.name, input.name),
            sql`${activities.id} <> ${activityId}`,
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ConflictError("An activity with this name already exists");
      }
    }

    if (input.minClassLevelId) {
      const [level] = await database
        .select({ id: classLevels.id })
        .from(classLevels)
        .where(
          and(
            eq(classLevels.id, input.minClassLevelId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!level) throw new NotFoundError("Minimum class level not found");
    }

    let termRows = null;
    if (input.termIds !== undefined) {
      if (input.termIds.length > 0) {
        termRows = await database
          .select({ id: terms.id, academicYearId: terms.academicYearId })
          .from(terms)
          .where(
            and(eq(terms.schoolId, schoolId), inArray(terms.id, input.termIds)),
          );
        if (termRows.length !== new Set(input.termIds).size) {
          throw new NotFoundError("One or more selected terms were not found");
        }
      } else {
        termRows = [];
      }
    }

    const updated = await database.transaction(async (tx) => {
      const updates = { updatedAt: new Date() };
      for (const field of [
        "name",
        "type",
        "description",
        "status",
        "maxMembers",
        "minClassLevelId",
      ]) {
        if (input[field] !== undefined) updates[field] = input[field];
      }

      const [row] = await tx
        .update(activities)
        .set(updates)
        .where(
          and(eq(activities.id, activityId), eq(activities.schoolId, schoolId)),
        )
        .returning();

      if (termRows !== null) {
        await tx
          .delete(activityTerms)
          .where(
            and(
              eq(activityTerms.schoolId, schoolId),
              eq(activityTerms.activityId, activityId),
            ),
          );
        for (const term of termRows) {
          await tx.insert(activityTerms).values({
            id: randomUUID(),
            schoolId,
            activityId,
            academicYearId: term.academicYearId,
            termId: term.id,
          });
        }
      }
      return row;
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_activity",
      entityId: updated.id,
      metadata: {
        activityId: updated.id,
        activityName: updated.name,
        fields: Object.keys(input),
      },
      ...auditContext,
    });

    return updated;
  }

  static async deleteActivity(schoolId, activityId, actor, auditContext = {}) {
    if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only administrators, managers, or permitted coordinators can delete activities",
      );
    }
    const database = getDatabase();
    const existing = await findActivityOrThrow(database, schoolId, activityId);

    await database
      .delete(activities)
      .where(
        and(eq(activities.id, activityId), eq(activities.schoolId, schoolId)),
      );

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_activity",
      entityId: activityId,
      metadata: { activityId, activityName: existing.name },
      ...auditContext,
    });

    return { deleted: true, id: activityId };
  }

  static async listStaff(schoolId, activityId) {
    const database = getDatabase();
    await findActivityOrThrow(database, schoolId, activityId);
    const rows = await database
      .select({
        id: activityStaff.id,
        activityId: activityStaff.activityId,
        teacherId: activityStaff.teacherId,
        staffId: activityStaff.staffId,
        role: activityStaff.role,
        createdAt: activityStaff.createdAt,
        teacherFirstName: teachers.firstName,
        teacherMiddleName: teachers.middleName,
        teacherLastName: teachers.lastName,
        staffFirstName: staff.firstName,
        staffMiddleName: staff.middleName,
        staffLastName: staff.lastName,
        staffJobTitle: staff.jobTitle,
      })
      .from(activityStaff)
      .leftJoin(teachers, eq(teachers.id, activityStaff.teacherId))
      .leftJoin(staff, eq(staff.id, activityStaff.staffId))
      .where(
        and(
          eq(activityStaff.schoolId, schoolId),
          eq(activityStaff.activityId, activityId),
        ),
      );
    return rows.map((r) => ({
      id: r.id,
      activityId: r.activityId,
      teacherId: r.teacherId,
      staffId: r.staffId,
      role: r.role,
      kind: r.teacherId ? "TEACHER" : "STAFF",
      jobTitle: r.teacherId ? "Teacher" : r.staffJobTitle || "Staff",
      fullName: r.teacherId
        ? [r.teacherFirstName, r.teacherMiddleName, r.teacherLastName]
            .filter(Boolean)
            .join(" ")
        : [r.staffFirstName, r.staffMiddleName, r.staffLastName]
            .filter(Boolean)
            .join(" "),
      createdAt: r.createdAt,
    }));
  }

  static async assignStaff(
    schoolId,
    activityId,
    actor,
    input,
    auditContext = {},
  ) {
    if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only administrators, managers, or permitted coordinators can assign patrons or coaches",
      );
    }
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);

    let employeeName = "";
    if (input.teacherId) {
      const [teacher] = await database
        .select({
          id: teachers.id,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
        })
        .from(teachers)
        .where(
          and(
            eq(teachers.id, input.teacherId),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!teacher) throw new NotFoundError("Teacher not found in this school");
      employeeName = formatFullName(teacher);
    } else if (input.staffId) {
      const [staffRow] = await database
        .select({
          id: staff.id,
          firstName: staff.firstName,
          middleName: staff.middleName,
          lastName: staff.lastName,
        })
        .from(staff)
        .where(and(eq(staff.id, input.staffId), eq(staff.schoolId, schoolId)))
        .limit(1);
      if (!staffRow) throw new NotFoundError("Staff member not found in this school");
      employeeName = formatFullName(staffRow);
    }

    const dupFilter = input.teacherId
      ? eq(activityStaff.teacherId, input.teacherId)
      : eq(activityStaff.staffId, input.staffId);
    const [existing] = await database
      .select({ id: activityStaff.id })
      .from(activityStaff)
      .where(
        and(
          eq(activityStaff.schoolId, schoolId),
          eq(activityStaff.activityId, activityId),
          dupFilter,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictError(
        "This staff member is already assigned to this activity",
      );
    }

    const [created] = await database
      .insert(activityStaff)
      .values({
        id: randomUUID(),
        schoolId,
        activityId,
        teacherId: input.teacherId ?? null,
        staffId: input.staffId ?? null,
        role: input.role,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_staff",
      entityId: created.id,
      metadata: {
        activityId,
        activityName: activity.name,
        staffName: employeeName,
        role: created.role,
      },
      ...auditContext,
    });

    return {
      ...created,
      fullName: employeeName,
      kind: created.teacherId ? "TEACHER" : "STAFF",
    };
  }

  static async removeStaff(
    schoolId,
    activityId,
    staffAssignmentId,
    actor,
    auditContext = {},
  ) {
    if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only administrators, managers, or permitted coordinators can remove patrons or coaches",
      );
    }
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);

    const [deleted] = await database
      .delete(activityStaff)
      .where(
        and(
          eq(activityStaff.id, staffAssignmentId),
          eq(activityStaff.activityId, activityId),
          eq(activityStaff.schoolId, schoolId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Staff assignment not found");

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_staff",
      entityId: staffAssignmentId,
      metadata: { activityId, activityName: activity.name, role: deleted.role },
      ...auditContext,
    });

    return { deleted: true, id: staffAssignmentId };
  }

  static async listMembers(schoolId, activityId, { termId, status } = {}) {
    const database = getDatabase();
    await findActivityOrThrow(database, schoolId, activityId);
    const filters = [
      eq(activityMemberships.schoolId, schoolId),
      eq(activityMemberships.activityId, activityId),
    ];
    if (termId) filters.push(eq(activityMemberships.termId, termId));
    if (status) filters.push(eq(activityMemberships.status, status));

    const rows = await database
      .select({
        id: activityMemberships.id,
        activityId: activityMemberships.activityId,
        studentId: activityMemberships.studentId,
        termId: activityMemberships.termId,
        termName: terms.name,
        role: activityMemberships.role,
        status: activityMemberships.status,
        joinedAt: activityMemberships.joinedAt,
        withdrawnAt: activityMemberships.withdrawnAt,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        className: classLevels.name,
        streamName: streams.name,
      })
      .from(activityMemberships)
      .innerJoin(students, eq(students.id, activityMemberships.studentId))
      .innerJoin(terms, eq(terms.id, activityMemberships.termId))
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.status, "ACTIVE"),
        ),
      )
      .leftJoin(streams, eq(streams.id, enrollments.streamId))
      .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(and(...filters))
      .orderBy(asc(students.lastName), asc(students.firstName));

    return rows.map((m) => ({
      ...m,
      studentName: formatFullName(m),
      className: m.className || null,
      streamName: m.streamName || null,
    }));
  }

  static async assertActivityTermAllows(database, schoolId, activityId, termId) {
    const [term] = await database
      .select({ id: terms.id, name: terms.name })
      .from(terms)
      .where(and(eq(terms.id, termId), eq(terms.schoolId, schoolId)))
      .limit(1);
    if (!term) throw new NotFoundError("Term not found in this school");

    const configuredTerms = await database
      .select({ termId: activityTerms.termId })
      .from(activityTerms)
      .where(
        and(
          eq(activityTerms.schoolId, schoolId),
          eq(activityTerms.activityId, activityId),
        ),
      );
    if (
      configuredTerms.length > 0 &&
      !configuredTerms.some((row) => row.termId === termId)
    ) {
      throw new ConflictError(
        "This activity is not scheduled to run in the selected term",
      );
    }
    return term;
  }

  static async computeMembershipClashWarnings(
    database,
    schoolId,
    activityId,
    termId,
    studentId,
    studentName,
  ) {
    const [targetSessions, otherMemberships] = await Promise.all([
      database
        .select({
          id: activitySessions.id,
          activityId: activitySessions.activityId,
          date: activitySessions.date,
          startTime: activitySessions.startTime,
          endTime: activitySessions.endTime,
        })
        .from(activitySessions)
        .where(
          and(
            eq(activitySessions.schoolId, schoolId),
            eq(activitySessions.activityId, activityId),
          ),
        ),
      database
        .select({ activityId: activityMemberships.activityId })
        .from(activityMemberships)
        .where(
          and(
            eq(activityMemberships.schoolId, schoolId),
            eq(activityMemberships.studentId, studentId),
            eq(activityMemberships.termId, termId),
            eq(activityMemberships.status, "ACTIVE"),
            sql`${activityMemberships.activityId} <> ${activityId}`,
          ),
        ),
    ]);

    if (targetSessions.length === 0 || otherMemberships.length === 0) {
      return [];
    }

    const otherActivityIds = otherMemberships.map((m) => m.activityId);
    const otherSessions = await database
      .select({
        id: activitySessions.id,
        activityId: activitySessions.activityId,
        activityName: activities.name,
        date: activitySessions.date,
        startTime: activitySessions.startTime,
        endTime: activitySessions.endTime,
      })
      .from(activitySessions)
      .innerJoin(activities, eq(activities.id, activitySessions.activityId))
      .where(
        and(
          eq(activitySessions.schoolId, schoolId),
          inArray(activitySessions.activityId, otherActivityIds),
        ),
      );

    return detectMembershipClashes({
      studentId,
      studentName,
      targetSessions,
      otherMemberSessions: otherSessions,
    });
  }

  static async addMember(schoolId, activityId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    if (activity.status !== "ACTIVE") {
      throw new ConflictError("Cannot add members to an inactive activity");
    }

    await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);

    const [student] = await database
      .select()
      .from(students)
      .where(
        and(eq(students.id, input.studentId), eq(students.schoolId, schoolId)),
      )
      .limit(1);
    if (!student) throw new NotFoundError("Student not found in this school");
    if (!isActiveEligibleStudent(student)) {
      throw new ConflictError(
        "Only active, non-suspended enrolled students can join an activity",
      );
    }

    const [existing] = await database
      .select()
      .from(activityMemberships)
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          eq(activityMemberships.activityId, activityId),
          eq(activityMemberships.studentId, input.studentId),
          eq(activityMemberships.termId, input.termId),
        ),
      )
      .limit(1);

    if (existing) {
      throw new ConflictError(
        existing.status === "ACTIVE"
          ? "This student is already a member of this activity in the selected term"
          : "This student already has a membership record for this activity in the selected term",
      );
    }

    const activeRows = await database
      .select({ id: activityMemberships.id })
      .from(activityMemberships)
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          eq(activityMemberships.activityId, activityId),
          eq(activityMemberships.termId, input.termId),
          eq(activityMemberships.status, "ACTIVE"),
        ),
      );

    const capacity = checkCapacity({
      maxMembers: activity.maxMembers,
      activeMemberCount: activeRows.length,
      additionalCount: 1,
    });
    if (!capacity.allowed) {
      throw new ConflictError(
        `This activity has reached its maximum capacity of ${capacity.limit} members for the selected term`,
      );
    }

    const [created] = await database
      .insert(activityMemberships)
      .values({
        id: randomUUID(),
        schoolId,
        activityId,
        studentId: input.studentId,
        termId: input.termId,
        role: input.role,
        status: "ACTIVE",
      })
      .returning();

    const studentName = formatFullName(student);
    const warnings = await this.computeMembershipClashWarnings(
      database,
      schoolId,
      activityId,
      input.termId,
      input.studentId,
      studentName,
    );

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_membership",
      entityId: created.id,
      metadata: {
        activityId,
        activityName: activity.name,
        studentId: student.id,
        studentName,
        termId: input.termId,
        role: created.role,
      },
      ...auditContext,
    });

    return {
      membership: { ...created, studentName },
      warnings,
    };
  }

  static async bulkAddMembers(
    schoolId,
    activityId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    if (activity.status !== "ACTIVE") {
      throw new ConflictError("Cannot add members to an inactive activity");
    }
    await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);

    const enrollmentFilters = [
      eq(enrollments.schoolId, schoolId),
      eq(enrollments.status, "ACTIVE"),
    ];
    if (input.streamId) {
      enrollmentFilters.push(eq(enrollments.streamId, input.streamId));
    }
    if (input.classLevelId) {
      enrollmentFilters.push(eq(streams.classLevelId, input.classLevelId));
    }

    const candidates = await database
      .select({
        id: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        isActive: students.isActive,
        lifecycleStatus: students.lifecycleStatus,
        isSuspended: students.isSuspended,
      })
      .from(enrollments)
      .innerJoin(streams, eq(streams.id, enrollments.streamId))
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(and(...enrollmentFilters));

    const eligibleCandidates = candidates.filter(isActiveEligibleStudent);
    const ineligibleCount = candidates.length - eligibleCandidates.length;

    const existingTermMembers = await database
      .select({
        studentId: activityMemberships.studentId,
        status: activityMemberships.status,
      })
      .from(activityMemberships)
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          eq(activityMemberships.activityId, activityId),
          eq(activityMemberships.termId, input.termId),
        ),
      );

    const existingStudentSet = new Set(
      existingTermMembers.map((m) => m.studentId),
    );
    const activeCount = existingTermMembers.filter(
      (m) => m.status === "ACTIVE",
    ).length;

    const toInsert = eligibleCandidates.filter(
      (s) => !existingStudentSet.has(s.id),
    );
    const skippedAlreadyEnrolled = eligibleCandidates.length - toInsert.length;

    const capacity = checkCapacity({
      maxMembers: activity.maxMembers,
      activeMemberCount: activeCount,
      additionalCount: toInsert.length,
    });
    if (!capacity.allowed) {
      throw new ConflictError(
        `Adding ${toInsert.length} students exceeds the activity capacity (${capacity.remaining} spots remaining of ${capacity.limit})`,
      );
    }

    const createdRows = [];
    if (toInsert.length > 0) {
      const inserted = await database
        .insert(activityMemberships)
        .values(
          toInsert.map((s) => ({
            id: randomUUID(),
            schoolId,
            activityId,
            studentId: s.id,
            termId: input.termId,
            role: input.role,
            status: "ACTIVE",
          })),
        )
        .returning();
      createdRows.push(...inserted);

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "cocurricular_membership",
        entityId: activityId,
        metadata: {
          activityId,
          activityName: activity.name,
          bulkAddedCount: inserted.length,
          termId: input.termId,
        },
        ...auditContext,
      });
    }

    const warnings = [];
    for (const student of toInsert.slice(0, 20)) {
      const studentWarnings = await this.computeMembershipClashWarnings(
        database,
        schoolId,
        activityId,
        input.termId,
        student.id,
        formatFullName(student),
      );
      warnings.push(...studentWarnings);
    }

    return {
      addedCount: createdRows.length,
      skippedAlreadyEnrolled,
      skippedIneligible: ineligibleCount,
      warnings,
    };
  }

  static async updateMember(
    schoolId,
    activityId,
    membershipId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [existing] = await database
      .select()
      .from(activityMemberships)
      .where(
        and(
          eq(activityMemberships.id, membershipId),
          eq(activityMemberships.activityId, activityId),
          eq(activityMemberships.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Activity membership not found");

    const updates = {};
    if (input.role !== undefined) updates.role = input.role;
    if (input.status !== undefined) {
      if (input.status === "ACTIVE" && existing.status === "WITHDRAWN") {
        const activeRows = await database
          .select({ id: activityMemberships.id })
          .from(activityMemberships)
          .where(
            and(
              eq(activityMemberships.schoolId, schoolId),
              eq(activityMemberships.activityId, activityId),
              eq(activityMemberships.termId, existing.termId),
              eq(activityMemberships.status, "ACTIVE"),
            ),
          );
        const cap = checkCapacity({
          maxMembers: activity.maxMembers,
          activeMemberCount: activeRows.length,
          additionalCount: 1,
        });
        if (!cap.allowed) {
          throw new ConflictError(
            `Cannot reactivate member; capacity of ${cap.limit} reached`,
          );
        }
        updates.withdrawnAt = null;
      } else if (input.status === "WITHDRAWN" && existing.status === "ACTIVE") {
        updates.withdrawnAt = new Date();
      }
      updates.status = input.status;
    }

    const [updated] = await database
      .update(activityMemberships)
      .set(updates)
      .where(
        and(
          eq(activityMemberships.id, membershipId),
          eq(activityMemberships.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_membership",
      entityId: membershipId,
      metadata: {
        activityId,
        activityName: activity.name,
        studentId: existing.studentId,
        ...updates,
      },
      ...auditContext,
    });

    return updated;
  }

  static async withdrawMember(
    schoolId,
    activityId,
    membershipId,
    actor,
    auditContext = {},
  ) {
    return this.updateMember(
      schoolId,
      activityId,
      membershipId,
      actor,
      { status: "WITHDRAWN" },
      auditContext,
    );
  }

  static async listSessions(
    schoolId,
    activityId,
    { termId, fromDate, toDate } = {},
  ) {
    const database = getDatabase();
    await findActivityOrThrow(database, schoolId, activityId);

    const filters = [
      eq(activitySessions.schoolId, schoolId),
      eq(activitySessions.activityId, activityId),
    ];
    if (termId) filters.push(eq(activitySessions.termId, termId));
    if (fromDate) filters.push(gte(activitySessions.date, fromDate));
    if (toDate) filters.push(lte(activitySessions.date, toDate));

    const rows = await database
      .select({
        id: activitySessions.id,
        activityId: activitySessions.activityId,
        termId: activitySessions.termId,
        termName: terms.name,
        date: activitySessions.date,
        startTime: activitySessions.startTime,
        endTime: activitySessions.endTime,
        venue: activitySessions.venue,
        notes: activitySessions.notes,
        createdAt: activitySessions.createdAt,
      })
      .from(activitySessions)
      .leftJoin(terms, eq(terms.id, activitySessions.termId))
      .where(and(...filters))
      .orderBy(desc(activitySessions.date), asc(activitySessions.startTime));

    return rows.map((r) => ({
      ...r,
      startTime: normalizeTimeHHMM(r.startTime),
      endTime: normalizeTimeHHMM(r.endTime),
    }));
  }

  static async computeSessionClashWarnings(database, schoolId, session) {
    const memberRows = await database
      .select({
        studentId: activityMemberships.studentId,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
      })
      .from(activityMemberships)
      .innerJoin(students, eq(students.id, activityMemberships.studentId))
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          eq(activityMemberships.activityId, session.activityId),
          eq(activityMemberships.status, "ACTIVE"),
          ...(session.termId
            ? [eq(activityMemberships.termId, session.termId)]
            : []),
        ),
      );

    if (memberRows.length === 0) return [];
    const memberIds = memberRows.map((m) => m.studentId);
    const studentNamesById = new Map(
      memberRows.map((m) => [m.studentId, formatFullName(m)]),
    );

    const candidateSessions = await database
      .select({
        id: activitySessions.id,
        activityId: activitySessions.activityId,
        activityName: activities.name,
        date: activitySessions.date,
        startTime: activitySessions.startTime,
        endTime: activitySessions.endTime,
      })
      .from(activitySessions)
      .innerJoin(activities, eq(activities.id, activitySessions.activityId))
      .where(
        and(
          eq(activitySessions.schoolId, schoolId),
          eq(activitySessions.date, session.date),
          sql`${activitySessions.activityId} <> ${session.activityId}`,
        ),
      );

    if (candidateSessions.length === 0) return [];
    const otherActivityIds = [
      ...new Set(candidateSessions.map((c) => c.activityId)),
    ];
    const otherMembers = await database
      .select({
        activityId: activityMemberships.activityId,
        studentId: activityMemberships.studentId,
      })
      .from(activityMemberships)
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          inArray(activityMemberships.activityId, otherActivityIds),
          inArray(activityMemberships.studentId, memberIds),
          eq(activityMemberships.status, "ACTIVE"),
        ),
      );

    const studentEnrollmentsByActivity = new Map();
    for (const row of otherMembers) {
      const list = studentEnrollmentsByActivity.get(row.activityId) || [];
      list.push(row.studentId);
      studentEnrollmentsByActivity.set(row.activityId, list);
    }

    return detectSessionClashes({
      targetSession: session,
      candidateSessions,
      memberStudentIds: memberIds,
      studentEnrollmentsByActivity,
      studentNamesById,
    });
  }

  static async createSession(
    schoolId,
    activityId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    if (input.termId) {
      await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);
    }

    const [created] = await database
      .insert(activitySessions)
      .values({
        id: randomUUID(),
        schoolId,
        activityId,
        termId: input.termId ?? null,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        venue: input.venue,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      })
      .returning();

    const warnings = await this.computeSessionClashWarnings(
      database,
      schoolId,
      created,
    );

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_session",
      entityId: created.id,
      metadata: {
        activityId,
        activityName: activity.name,
        date: created.date,
        venue: created.venue,
      },
      ...auditContext,
    });

    return {
      session: {
        ...created,
        startTime: normalizeTimeHHMM(created.startTime),
        endTime: normalizeTimeHHMM(created.endTime),
      },
      warnings,
    };
  }

  static async updateSession(
    schoolId,
    activityId,
    sessionId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [existing] = await database
      .select()
      .from(activitySessions)
      .where(
        and(
          eq(activitySessions.id, sessionId),
          eq(activitySessions.activityId, activityId),
          eq(activitySessions.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Activity session not found");

    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    if (normalizeTimeHHMM(nextEnd) <= normalizeTimeHHMM(nextStart)) {
      throw new BadRequestError("Session end time must be after start time");
    }

    if (input.termId) {
      await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);
    }

    const updates = { updatedAt: new Date() };
    for (const field of [
      "termId",
      "date",
      "startTime",
      "endTime",
      "venue",
      "notes",
    ]) {
      if (input[field] !== undefined) updates[field] = input[field];
    }

    const [updated] = await database
      .update(activitySessions)
      .set(updates)
      .where(
        and(
          eq(activitySessions.id, sessionId),
          eq(activitySessions.schoolId, schoolId),
        ),
      )
      .returning();

    const warnings = await this.computeSessionClashWarnings(
      database,
      schoolId,
      updated,
    );

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_session",
      entityId: sessionId,
      metadata: {
        activityId,
        activityName: activity.name,
        date: updated.date,
        venue: updated.venue,
      },
      ...auditContext,
    });

    return {
      session: {
        ...updated,
        startTime: normalizeTimeHHMM(updated.startTime),
        endTime: normalizeTimeHHMM(updated.endTime),
      },
      warnings,
    };
  }

  static async deleteSession(
    schoolId,
    activityId,
    sessionId,
    actor,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [deleted] = await database
      .delete(activitySessions)
      .where(
        and(
          eq(activitySessions.id, sessionId),
          eq(activitySessions.activityId, activityId),
          eq(activitySessions.schoolId, schoolId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Activity session not found");

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_session",
      entityId: sessionId,
      metadata: {
        activityId,
        activityName: activity.name,
        date: deleted.date,
      },
      ...auditContext,
    });

    return { deleted: true, id: sessionId };
  }

  static async getSessionAttendance(schoolId, sessionId) {
    const database = getDatabase();
    const [sessionRow] = await database
      .select({
        session: activitySessions,
        activityName: activities.name,
        activityType: activities.type,
      })
      .from(activitySessions)
      .innerJoin(activities, eq(activities.id, activitySessions.activityId))
      .where(
        and(
          eq(activitySessions.id, sessionId),
          eq(activitySessions.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!sessionRow) throw new NotFoundError("Activity session not found");

    const { session } = sessionRow;
    const [markedRows, memberRows] = await Promise.all([
      database
        .select({
          id: activitySessionAttendance.id,
          studentId: activitySessionAttendance.studentId,
          status: activitySessionAttendance.status,
          markedAt: activitySessionAttendance.markedAt,
          markedById: activitySessionAttendance.markedById,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
        })
        .from(activitySessionAttendance)
        .innerJoin(
          students,
          eq(students.id, activitySessionAttendance.studentId),
        )
        .where(
          and(
            eq(activitySessionAttendance.schoolId, schoolId),
            eq(activitySessionAttendance.sessionId, sessionId),
          ),
        ),
      database
        .select({
          studentId: activityMemberships.studentId,
          role: activityMemberships.role,
          termId: activityMemberships.termId,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
        })
        .from(activityMemberships)
        .innerJoin(students, eq(students.id, activityMemberships.studentId))
        .where(
          and(
            eq(activityMemberships.schoolId, schoolId),
            eq(activityMemberships.activityId, session.activityId),
            eq(activityMemberships.status, "ACTIVE"),
            ...(session.termId
              ? [eq(activityMemberships.termId, session.termId)]
              : []),
          ),
        )
        .orderBy(asc(students.lastName), asc(students.firstName)),
    ]);

    const markedMap = new Map(markedRows.map((r) => [r.studentId, r]));
    const rosterById = new Map();
    for (const m of memberRows) {
      if (!rosterById.has(m.studentId)) {
        const marked = markedMap.get(m.studentId);
        rosterById.set(m.studentId, {
          studentId: m.studentId,
          studentName: formatFullName(m),
          admissionNo: m.admissionNo,
          role: m.role,
          status: marked?.status || null,
          markedAt: marked?.markedAt || null,
        });
      }
    }
    for (const marked of markedRows) {
      if (!rosterById.has(marked.studentId)) {
        rosterById.set(marked.studentId, {
          studentId: marked.studentId,
          studentName: formatFullName(marked),
          admissionNo: marked.admissionNo,
          role: "MEMBER",
          status: marked.status,
          markedAt: marked.markedAt,
        });
      }
    }

    return {
      session: {
        ...session,
        startTime: normalizeTimeHHMM(session.startTime),
        endTime: normalizeTimeHHMM(session.endTime),
        activityName: sessionRow.activityName,
        activityType: sessionRow.activityType,
      },
      summary: summarizeAttendanceRecords(markedRows),
      roster: [...rosterById.values()],
    };
  }

  static async recordSessionAttendance(
    schoolId,
    sessionId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [sessionRow] = await database
      .select({
        session: activitySessions,
        activityName: activities.name,
      })
      .from(activitySessions)
      .innerJoin(activities, eq(activities.id, activitySessions.activityId))
      .where(
        and(
          eq(activitySessions.id, sessionId),
          eq(activitySessions.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!sessionRow) throw new NotFoundError("Activity session not found");

    const { session, activityName } = sessionRow;
    await assertCanManageActivity(database, schoolId, session.activityId, actor);

    const studentIds = input.records.map((r) => r.studentId);
    const validStudents = await database
      .select({ id: students.id })
      .from(students)
      .where(
        and(eq(students.schoolId, schoolId), inArray(students.id, studentIds)),
      );
    if (validStudents.length !== studentIds.length) {
      throw new NotFoundError(
        "One or more students were not found in this school",
      );
    }

    const now = new Date();
    await database.transaction(async (tx) => {
      for (const record of input.records) {
        await tx
          .insert(activitySessionAttendance)
          .values({
            id: randomUUID(),
            schoolId,
            sessionId,
            studentId: record.studentId,
            status: record.status,
            markedById: actor.id,
            markedAt: now,
          })
          .onConflictDoUpdate({
            target: [
              activitySessionAttendance.sessionId,
              activitySessionAttendance.studentId,
            ],
            set: {
              status: record.status,
              markedById: actor.id,
              markedAt: now,
            },
          });
      }
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_attendance",
      entityId: sessionId,
      metadata: {
        activityId: session.activityId,
        activityName,
        date: session.date,
        markedCount: input.records.length,
      },
      ...auditContext,
    });

    return this.getSessionAttendance(schoolId, sessionId);
  }

  static async listEvents(schoolId, activityId, { termId, type } = {}) {
    const database = getDatabase();
    await findActivityOrThrow(database, schoolId, activityId);

    const filters = [
      eq(activityEvents.schoolId, schoolId),
      eq(activityEvents.activityId, activityId),
    ];
    if (termId) filters.push(eq(activityEvents.termId, termId));
    if (type) filters.push(eq(activityEvents.type, type));

    return database
      .select({
        id: activityEvents.id,
        activityId: activityEvents.activityId,
        termId: activityEvents.termId,
        termName: terms.name,
        title: activityEvents.title,
        type: activityEvents.type,
        date: activityEvents.date,
        venue: activityEvents.venue,
        opponentOrHost: activityEvents.opponentOrHost,
        level: activityEvents.level,
        result: activityEvents.result,
        notes: activityEvents.notes,
        notifiedAt: activityEvents.notifiedAt,
      })
      .from(activityEvents)
      .leftJoin(terms, eq(terms.id, activityEvents.termId))
      .where(and(...filters))
      .orderBy(desc(activityEvents.date));
  }

  static async notifyEventRecipients(
    database,
    schoolId,
    activity,
    event,
    actor,
    auditContext = {},
  ) {
    const participantRows = await database
      .select({ studentId: eventParticipants.studentId })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.schoolId, schoolId),
          eq(eventParticipants.eventId, event.id),
        ),
      );

    let studentIds = participantRows.map((p) => p.studentId);
    if (studentIds.length === 0) {
      const memberRows = await database
        .select({ studentId: activityMemberships.studentId })
        .from(activityMemberships)
        .where(
          and(
            eq(activityMemberships.schoolId, schoolId),
            eq(activityMemberships.activityId, activity.id),
            eq(activityMemberships.status, "ACTIVE"),
            ...(event.termId
              ? [eq(activityMemberships.termId, event.termId)]
              : []),
          ),
        );
      studentIds = [...new Set(memberRows.map((m) => m.studentId))];
    }

    const recipients = new Map();
    if (studentIds.length > 0) {
      const [guardianRows, studentAccountRows] = await Promise.all([
        database
          .select({
            email: parents.email,
            firstName: parents.firstName,
            lastName: parents.lastName,
          })
          .from(parentStudents)
          .innerJoin(parents, eq(parents.id, parentStudents.parentId))
          .where(
            and(
              eq(parents.schoolId, schoolId),
              inArray(parentStudents.studentId, studentIds),
            ),
          ),
        database
          .select({
            email: users.email,
            fullName: users.fullName,
          })
          .from(students)
          .innerJoin(users, eq(users.id, students.userId))
          .where(
            and(
              eq(students.schoolId, schoolId),
              inArray(students.id, studentIds),
            ),
          ),
      ]);

      for (const g of guardianRows) {
        if (g.email) {
          recipients.set(g.email.toLowerCase(), {
            to: g.email,
            name: `${g.firstName} ${g.lastName}`.trim(),
          });
        }
      }
      for (const s of studentAccountRows) {
        if (s.email && !recipients.has(s.email.toLowerCase())) {
          recipients.set(s.email.toLowerCase(), {
            to: s.email,
            name: s.fullName,
          });
        }
      }
    }

    let deliveredCount = 0;
    let skippedCount = 0;
    for (const recipient of recipients.values()) {
      const res = await sendActivityEventNoticeEmail({
        to: recipient.to,
        recipientName: recipient.name,
        activityName: activity.name,
        eventTitle: event.title,
        eventType: event.type,
        eventDate: event.date,
        venue: event.venue,
        opponentOrHost: event.opponentOrHost,
        notes: event.notes,
      });
      if (res.delivered) deliveredCount += 1;
      else if (res.skipped) skippedCount += 1;
    }

    const notifiedAt = new Date();
    await database
      .update(activityEvents)
      .set({ notifiedAt, updatedAt: notifiedAt })
      .where(
        and(eq(activityEvents.id, event.id), eq(activityEvents.schoolId, schoolId)),
      );

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event",
      entityId: event.id,
      metadata: {
        activityId: activity.id,
        activityName: activity.name,
        eventTitle: event.title,
        notificationSent: true,
        recipientCount: recipients.size,
      },
      ...auditContext,
    });

    return {
      notifiedAt,
      recipientCount: recipients.size,
      deliveredCount,
      skippedCount,
    };
  }

  static async createEvent(schoolId, activityId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    if (input.termId) {
      await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);
    }

    const [created] = await database
      .insert(activityEvents)
      .values({
        id: randomUUID(),
        schoolId,
        activityId,
        termId: input.termId ?? null,
        title: input.title,
        type: input.type,
        date: input.date,
        venue: input.venue,
        opponentOrHost: input.opponentOrHost ?? null,
        level: input.level ?? "INTRA_SCHOOL",
        result: input.result ?? null,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event",
      entityId: created.id,
      metadata: {
        activityId,
        activityName: activity.name,
        eventTitle: created.title,
        type: created.type,
        date: created.date,
      },
      ...auditContext,
    });

    let notification = null;
    if (input.notify) {
      notification = await this.notifyEventRecipients(
        database,
        schoolId,
        activity,
        created,
        actor,
        auditContext,
      );
    }

    return {
      event: notification ? { ...created, notifiedAt: notification.notifiedAt } : created,
      notification,
    };
  }

  static async updateEvent(
    schoolId,
    activityId,
    eventId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [existing] = await database
      .select()
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.activityId, activityId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Activity event not found");

    if (input.termId) {
      await this.assertActivityTermAllows(database, schoolId, activityId, input.termId);
    }

    const updates = { updatedAt: new Date() };
    for (const field of [
      "termId",
      "title",
      "type",
      "date",
      "venue",
      "opponentOrHost",
      "level",
      "result",
      "notes",
    ]) {
      if (input[field] !== undefined) updates[field] = input[field];
    }

    const [updated] = await database
      .update(activityEvents)
      .set(updates)
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event",
      entityId: eventId,
      metadata: {
        activityId,
        activityName: activity.name,
        eventTitle: updated.title,
        date: updated.date,
      },
      ...auditContext,
    });

    return updated;
  }

  static async deleteEvent(
    schoolId,
    activityId,
    eventId,
    actor,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [deleted] = await database
      .delete(activityEvents)
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.activityId, activityId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Activity event not found");

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event",
      entityId: eventId,
      metadata: {
        activityId,
        activityName: activity.name,
        eventTitle: deleted.title,
      },
      ...auditContext,
    });

    return { deleted: true, id: eventId };
  }

  static async sendEventNotification(
    schoolId,
    activityId,
    eventId,
    actor,
    auditContext = {},
  ) {
    const database = getDatabase();
    const activity = await findActivityOrThrow(database, schoolId, activityId);
    await assertCanManageActivity(database, schoolId, activityId, actor);

    const [event] = await database
      .select()
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.activityId, activityId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!event) throw new NotFoundError("Activity event not found");

    return this.notifyEventRecipients(
      database,
      schoolId,
      activity,
      event,
      actor,
      auditContext,
    );
  }

  static async listEventParticipants(schoolId, eventId) {
    const database = getDatabase();
    const [eventRow] = await database
      .select({
        event: activityEvents,
        activityName: activities.name,
      })
      .from(activityEvents)
      .innerJoin(activities, eq(activities.id, activityEvents.activityId))
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!eventRow) throw new NotFoundError("Activity event not found");

    const rows = await database
      .select({
        id: eventParticipants.id,
        eventId: eventParticipants.eventId,
        studentId: eventParticipants.studentId,
        roleOrPosition: eventParticipants.roleOrPosition,
        guardianConsent: eventParticipants.guardianConsent,
        createdAt: eventParticipants.createdAt,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
      })
      .from(eventParticipants)
      .innerJoin(students, eq(students.id, eventParticipants.studentId))
      .where(
        and(
          eq(eventParticipants.schoolId, schoolId),
          eq(eventParticipants.eventId, eventId),
        ),
      )
      .orderBy(asc(students.lastName), asc(students.firstName));

    return {
      event: {
        ...eventRow.event,
        activityName: eventRow.activityName,
      },
      participants: rows.map((p) => ({
        ...p,
        studentName: formatFullName(p),
      })),
    };
  }

  static async addEventParticipant(
    schoolId,
    eventId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [eventRow] = await database
      .select({
        event: activityEvents,
        activityName: activities.name,
      })
      .from(activityEvents)
      .innerJoin(activities, eq(activities.id, activityEvents.activityId))
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!eventRow) throw new NotFoundError("Activity event not found");

    await assertCanManageActivity(
      database,
      schoolId,
      eventRow.event.activityId,
      actor,
    );

    const [student] = await database
      .select()
      .from(students)
      .where(
        and(eq(students.id, input.studentId), eq(students.schoolId, schoolId)),
      )
      .limit(1);
    if (!student) throw new NotFoundError("Student not found in this school");
    if (!isActiveEligibleStudent(student)) {
      throw new ConflictError(
        "Only active, non-suspended students can participate in events",
      );
    }

    const [duplicate] = await database
      .select({ id: eventParticipants.id })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.schoolId, schoolId),
          eq(eventParticipants.eventId, eventId),
          eq(eventParticipants.studentId, input.studentId),
        ),
      )
      .limit(1);
    if (duplicate) {
      throw new ConflictError("Student is already added to this event");
    }

    const [created] = await database
      .insert(eventParticipants)
      .values({
        id: randomUUID(),
        schoolId,
        eventId,
        studentId: input.studentId,
        roleOrPosition: input.roleOrPosition ?? null,
        guardianConsent: input.guardianConsent ?? false,
      })
      .returning();

    const studentName = formatFullName(student);
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event_participant",
      entityId: created.id,
      metadata: {
        activityId: eventRow.event.activityId,
        activityName: eventRow.activityName,
        eventTitle: eventRow.event.title,
        studentId: student.id,
        studentName,
        guardianConsent: created.guardianConsent,
      },
      ...auditContext,
    });

    return { ...created, studentName, admissionNo: student.admissionNo };
  }

  static async updateEventParticipant(
    schoolId,
    eventId,
    participantId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [eventRow] = await database
      .select({ event: activityEvents, activityName: activities.name })
      .from(activityEvents)
      .innerJoin(activities, eq(activities.id, activityEvents.activityId))
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!eventRow) throw new NotFoundError("Activity event not found");

    await assertCanManageActivity(
      database,
      schoolId,
      eventRow.event.activityId,
      actor,
    );

    const updates = {};
    if (input.roleOrPosition !== undefined) {
      updates.roleOrPosition = input.roleOrPosition;
    }
    if (input.guardianConsent !== undefined) {
      updates.guardianConsent = input.guardianConsent;
    }

    const [updated] = await database
      .update(eventParticipants)
      .set(updates)
      .where(
        and(
          eq(eventParticipants.id, participantId),
          eq(eventParticipants.eventId, eventId),
          eq(eventParticipants.schoolId, schoolId),
        ),
      )
      .returning();
    if (!updated) throw new NotFoundError("Event participant not found");

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event_participant",
      entityId: participantId,
      metadata: {
        activityId: eventRow.event.activityId,
        activityName: eventRow.activityName,
        eventTitle: eventRow.event.title,
        ...updates,
      },
      ...auditContext,
    });

    return updated;
  }

  static async removeEventParticipant(
    schoolId,
    eventId,
    participantId,
    actor,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [eventRow] = await database
      .select({ event: activityEvents, activityName: activities.name })
      .from(activityEvents)
      .innerJoin(activities, eq(activities.id, activityEvents.activityId))
      .where(
        and(
          eq(activityEvents.id, eventId),
          eq(activityEvents.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!eventRow) throw new NotFoundError("Activity event not found");

    await assertCanManageActivity(
      database,
      schoolId,
      eventRow.event.activityId,
      actor,
    );

    const [deleted] = await database
      .delete(eventParticipants)
      .where(
        and(
          eq(eventParticipants.id, participantId),
          eq(eventParticipants.eventId, eventId),
          eq(eventParticipants.schoolId, schoolId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Event participant not found");

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_event_participant",
      entityId: participantId,
      metadata: {
        activityId: eventRow.event.activityId,
        activityName: eventRow.activityName,
        eventTitle: eventRow.event.title,
      },
      ...auditContext,
    });

    return { deleted: true, id: participantId };
  }

  static async getStudentActivities(schoolId, studentId, actor) {
    const database = getDatabase();
    const student = await assertStudentAccess(database, schoolId, studentId, actor);

    const [membershipRows, attendanceRows, achievementRows, eventParticipantRows] =
      await Promise.all([
        database
          .select({
            id: activityMemberships.id,
            activityId: activityMemberships.activityId,
            activityName: activities.name,
            activityType: activities.type,
            activityStatus: activities.status,
            termId: activityMemberships.termId,
            termName: terms.name,
            academicYearName: academicYears.name,
            role: activityMemberships.role,
            status: activityMemberships.status,
            joinedAt: activityMemberships.joinedAt,
            withdrawnAt: activityMemberships.withdrawnAt,
          })
          .from(activityMemberships)
          .innerJoin(activities, eq(activities.id, activityMemberships.activityId))
          .innerJoin(terms, eq(terms.id, activityMemberships.termId))
          .leftJoin(academicYears, eq(academicYears.id, terms.academicYearId))
          .where(
            and(
              eq(activityMemberships.schoolId, schoolId),
              eq(activityMemberships.studentId, studentId),
            ),
          )
          .orderBy(desc(activityMemberships.joinedAt)),
        database
          .select({
            id: activitySessionAttendance.id,
            sessionId: activitySessionAttendance.sessionId,
            status: activitySessionAttendance.status,
            markedAt: activitySessionAttendance.markedAt,
            date: activitySessions.date,
            activityId: activitySessions.activityId,
            activityName: activities.name,
          })
          .from(activitySessionAttendance)
          .innerJoin(
            activitySessions,
            eq(activitySessions.id, activitySessionAttendance.sessionId),
          )
          .innerJoin(activities, eq(activities.id, activitySessions.activityId))
          .where(
            and(
              eq(activitySessionAttendance.schoolId, schoolId),
              eq(activitySessionAttendance.studentId, studentId),
            ),
          )
          .orderBy(desc(activitySessions.date)),
        database
          .select({
            id: achievements.id,
            studentId: achievements.studentId,
            activityId: achievements.activityId,
            activityName: activities.name,
            eventId: achievements.eventId,
            termId: achievements.termId,
            termName: terms.name,
            title: achievements.title,
            level: achievements.level,
            position: achievements.position,
            date: achievements.date,
            notes: achievements.notes,
          })
          .from(achievements)
          .leftJoin(activities, eq(activities.id, achievements.activityId))
          .leftJoin(terms, eq(terms.id, achievements.termId))
          .where(
            and(
              eq(achievements.schoolId, schoolId),
              eq(achievements.studentId, studentId),
            ),
          )
          .orderBy(desc(achievements.date)),
        database
          .select({
            participantId: eventParticipants.id,
            roleOrPosition: eventParticipants.roleOrPosition,
            guardianConsent: eventParticipants.guardianConsent,
            eventId: activityEvents.id,
            title: activityEvents.title,
            type: activityEvents.type,
            date: activityEvents.date,
            venue: activityEvents.venue,
            opponentOrHost: activityEvents.opponentOrHost,
            level: activityEvents.level,
            result: activityEvents.result,
            activityId: activities.id,
            activityName: activities.name,
          })
          .from(eventParticipants)
          .innerJoin(
            activityEvents,
            eq(activityEvents.id, eventParticipants.eventId),
          )
          .innerJoin(activities, eq(activities.id, activityEvents.activityId))
          .where(
            and(
              eq(eventParticipants.schoolId, schoolId),
              eq(eventParticipants.studentId, studentId),
            ),
          )
          .orderBy(desc(activityEvents.date)),
      ]);

    const activeActivityIds = [
      ...new Set(
        membershipRows
          .filter((m) => m.status === "ACTIVE")
          .map((m) => m.activityId),
      ),
    ];

    const today = new Date().toISOString().slice(0, 10);
    const [upcomingSessions, activityEventsRows] =
      activeActivityIds.length > 0
        ? await Promise.all([
            database
              .select({
                id: activitySessions.id,
                activityId: activitySessions.activityId,
                activityName: activities.name,
                date: activitySessions.date,
                startTime: activitySessions.startTime,
                endTime: activitySessions.endTime,
                venue: activitySessions.venue,
                notes: activitySessions.notes,
              })
              .from(activitySessions)
              .innerJoin(
                activities,
                eq(activities.id, activitySessions.activityId),
              )
              .where(
                and(
                  eq(activitySessions.schoolId, schoolId),
                  inArray(activitySessions.activityId, activeActivityIds),
                  gte(activitySessions.date, today),
                ),
              )
              .orderBy(asc(activitySessions.date), asc(activitySessions.startTime))
              .limit(20),
            database
              .select({
                id: activityEvents.id,
                activityId: activityEvents.activityId,
                activityName: activities.name,
                title: activityEvents.title,
                type: activityEvents.type,
                date: activityEvents.date,
                venue: activityEvents.venue,
                opponentOrHost: activityEvents.opponentOrHost,
                level: activityEvents.level,
                result: activityEvents.result,
              })
              .from(activityEvents)
              .innerJoin(
                activities,
                eq(activities.id, activityEvents.activityId),
              )
              .where(
                and(
                  eq(activityEvents.schoolId, schoolId),
                  inArray(activityEvents.activityId, activeActivityIds),
                  gte(activityEvents.date, today),
                ),
              )
              .orderBy(asc(activityEvents.date))
              .limit(20),
          ])
        : [[], []];

    const participantByEvent = new Map(
      eventParticipantRows.map((p) => [p.eventId, p]),
    );
    const mergedEventsMap = new Map();
    for (const p of eventParticipantRows) {
      mergedEventsMap.set(p.eventId, {
        id: p.eventId,
        activityId: p.activityId,
        activityName: p.activityName,
        title: p.title,
        type: p.type,
        date: p.date,
        venue: p.venue,
        opponentOrHost: p.opponentOrHost,
        level: p.level,
        result: p.result,
        isParticipant: true,
        roleOrPosition: p.roleOrPosition,
        guardianConsent: p.guardianConsent,
      });
    }
    for (const ev of activityEventsRows) {
      if (!mergedEventsMap.has(ev.id)) {
        const participant = participantByEvent.get(ev.id);
        mergedEventsMap.set(ev.id, {
          ...ev,
          isParticipant: Boolean(participant),
          roleOrPosition: participant?.roleOrPosition || null,
          guardianConsent: participant?.guardianConsent ?? false,
        });
      }
    }

    const attendanceSummary = summarizeAttendanceRecords(attendanceRows);
    const reportCardSection = buildReportCardCocurricularSection({
      memberships: membershipRows,
      achievements: achievementRows,
      attendanceSummary,
    });

    return {
      student: {
        id: student.id,
        fullName: formatFullName(student),
        admissionNo: student.admissionNo,
      },
      memberships: membershipRows,
      upcomingSessions: upcomingSessions.map((s) => ({
        ...s,
        startTime: normalizeTimeHHMM(s.startTime),
        endTime: normalizeTimeHHMM(s.endTime),
      })),
      events: [...mergedEventsMap.values()],
      attendanceSummary,
      attendanceRecords: attendanceRows.slice(0, 30),
      achievements: achievementRows,
      reportCardSection,
    };
  }

  static async listStudentAchievements(schoolId, studentId, actor) {
    const database = getDatabase();
    await assertStudentAccess(database, schoolId, studentId, actor);

    return database
      .select({
        id: achievements.id,
        studentId: achievements.studentId,
        activityId: achievements.activityId,
        activityName: activities.name,
        eventId: achievements.eventId,
        termId: achievements.termId,
        termName: terms.name,
        title: achievements.title,
        level: achievements.level,
        position: achievements.position,
        date: achievements.date,
        notes: achievements.notes,
        createdAt: achievements.createdAt,
      })
      .from(achievements)
      .leftJoin(activities, eq(activities.id, achievements.activityId))
      .leftJoin(terms, eq(terms.id, achievements.termId))
      .where(
        and(
          eq(achievements.schoolId, schoolId),
          eq(achievements.studentId, studentId),
        ),
      )
      .orderBy(desc(achievements.date));
  }

  static async createAchievement(
    schoolId,
    { studentId = null, activityId = null },
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const targetActivityId = activityId || input.activityId || null;
    const targetStudentId = studentId ?? input.studentId ?? null;

    if (!targetStudentId && !targetActivityId) {
      throw new BadRequestError(
        "Provide at least a studentId or activityId for the achievement",
      );
    }

    let activity = null;
    if (targetActivityId) {
      activity = await findActivityOrThrow(database, schoolId, targetActivityId);
      await assertCanManageActivity(database, schoolId, targetActivityId, actor);
    } else if (!isCoordinatorActor(actor)) {
      if (normalizeRole(actor?.role) !== "TEACHER") {
        throw new ForbiddenError(
          "You do not have permission to record achievements",
        );
      }
      const { teacherId } = await resolveActorEmployeeIds(
        database,
        schoolId,
        actor,
      );
      if (!teacherId) {
        throw new ForbiddenError(
          "Only assigned patrons or coordinators can record achievements",
        );
      }
    }

    let studentName = null;
    if (targetStudentId) {
      const [student] = await database
        .select()
        .from(students)
        .where(
          and(
            eq(students.id, targetStudentId),
            eq(students.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!student) throw new NotFoundError("Student not found in this school");
      studentName = formatFullName(student);
    }

    if (input.eventId) {
      const [event] = await database
        .select({ id: activityEvents.id })
        .from(activityEvents)
        .where(
          and(
            eq(activityEvents.id, input.eventId),
            eq(activityEvents.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!event) throw new NotFoundError("Activity event not found");
    }

    if (input.termId) {
      const [term] = await database
        .select({ id: terms.id })
        .from(terms)
        .where(and(eq(terms.id, input.termId), eq(terms.schoolId, schoolId)))
        .limit(1);
      if (!term) throw new NotFoundError("Term not found");
    }

    const [created] = await database
      .insert(achievements)
      .values({
        id: randomUUID(),
        schoolId,
        studentId: targetStudentId,
        activityId: targetActivityId,
        eventId: input.eventId ?? null,
        termId: input.termId ?? null,
        title: input.title,
        level: input.level ?? "INTRA_SCHOOL",
        position: input.position ?? null,
        date: input.date,
        notes: input.notes ?? null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_achievement",
      entityId: created.id,
      metadata: {
        activityId: targetActivityId,
        activityName: activity?.name || null,
        studentId: targetStudentId,
        studentName,
        title: created.title,
        position: created.position,
      },
      ...auditContext,
    });

    return {
      ...created,
      studentName,
      activityName: activity?.name || null,
    };
  }

  static async updateAchievement(
    schoolId,
    studentId,
    achievementId,
    actor,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(achievements)
      .where(
        and(
          eq(achievements.id, achievementId),
          eq(achievements.schoolId, schoolId),
          ...(studentId ? [eq(achievements.studentId, studentId)] : []),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Achievement not found");

    const effectiveActivityId = input.activityId ?? existing.activityId;
    if (effectiveActivityId) {
      await assertCanManageActivity(
        database,
        schoolId,
        effectiveActivityId,
        actor,
      );
    } else if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only coordinators or assigned patrons can update achievements",
      );
    }

    const updates = {};
    for (const field of [
      "activityId",
      "eventId",
      "termId",
      "title",
      "level",
      "position",
      "date",
      "notes",
    ]) {
      if (input[field] !== undefined) updates[field] = input[field];
    }

    const [updated] = await database
      .update(achievements)
      .set(updates)
      .where(
        and(
          eq(achievements.id, achievementId),
          eq(achievements.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_achievement",
      entityId: achievementId,
      metadata: { title: updated.title, position: updated.position },
      ...auditContext,
    });

    return updated;
  }

  static async deleteAchievement(
    schoolId,
    studentId,
    achievementId,
    actor,
    auditContext = {},
  ) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(achievements)
      .where(
        and(
          eq(achievements.id, achievementId),
          eq(achievements.schoolId, schoolId),
          ...(studentId ? [eq(achievements.studentId, studentId)] : []),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Achievement not found");

    if (existing.activityId) {
      await assertCanManageActivity(
        database,
        schoolId,
        existing.activityId,
        actor,
      );
    } else if (!isCoordinatorActor(actor)) {
      throw new ForbiddenError(
        "Only coordinators or assigned patrons can delete achievements",
      );
    }

    await database
      .delete(achievements)
      .where(
        and(
          eq(achievements.id, achievementId),
          eq(achievements.schoolId, schoolId),
        ),
      );

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "cocurricular_achievement",
      entityId: achievementId,
      metadata: { title: existing.title },
      ...auditContext,
    });

    return { deleted: true, id: achievementId };
  }

  static async listParentChildren(schoolId, actor) {
    const database = getDatabase();
    const role = normalizeRole(actor?.role);
    if (role !== "PARENT" && !isCoordinatorActor(actor)) {
      throw new ForbiddenError("Only parents or school coordinators can access this view");
    }

    if (role === "PARENT") {
      const [parent] = await database
        .select({ id: parents.id })
        .from(parents)
        .where(
          and(eq(parents.schoolId, schoolId), eq(parents.userId, actor.id)),
        )
        .limit(1);
      if (!parent) return [];

      const rows = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          className: classLevels.name,
          streamName: streams.name,
        })
        .from(parentStudents)
        .innerJoin(students, eq(students.id, parentStudents.studentId))
        .leftJoin(
          enrollments,
          and(
            eq(enrollments.studentId, students.id),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .where(
          and(
            eq(parentStudents.parentId, parent.id),
            eq(students.schoolId, schoolId),
          ),
        )
        .orderBy(asc(students.firstName));

      return rows.map((r) => ({
        id: r.id,
        fullName: formatFullName(r),
        admissionNo: r.admissionNo,
        className: r.className || null,
        streamName: r.streamName || null,
      }));
    }

    return [];
  }

  static async getParentChildActivities(schoolId, studentId, actor) {
    const role = normalizeRole(actor?.role);
    if (role !== "PARENT" && !isCoordinatorActor(actor)) {
      throw new ForbiddenError("Access denied to parent child co-curricular view");
    }
    return this.getStudentActivities(schoolId, studentId, actor);
  }

  static async getPatronDashboard(schoolId, actor) {
    const database = getDatabase();
    const role = normalizeRole(actor?.role);
    if (role === "STUDENT" || role === "PARENT" || role === "BURSAR") {
      throw new ForbiddenError("Access denied to patron dashboard");
    }

    const coordinator = isCoordinatorActor(actor);
    const activityResult = await this.listActivities(schoolId, actor, {
      assignedToMe: !coordinator,
      status: "ACTIVE",
      page: 1,
      pageSize: 50,
    });

    const assignedActivities = coordinator
      ? activityResult.items.filter((a) => a.canManage)
      : activityResult.items;
    const activityIds = assignedActivities.map((a) => a.id);

    if (activityIds.length === 0) {
      return {
        activities: [],
        upcomingSessions: [],
        upcomingEvents: [],
        pendingAttendanceCount: 0,
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const [sessionsRows, eventsRows, markedSessions] = await Promise.all([
      database
        .select({
          id: activitySessions.id,
          activityId: activitySessions.activityId,
          activityName: activities.name,
          date: activitySessions.date,
          startTime: activitySessions.startTime,
          endTime: activitySessions.endTime,
          venue: activitySessions.venue,
        })
        .from(activitySessions)
        .innerJoin(activities, eq(activities.id, activitySessions.activityId))
        .where(
          and(
            eq(activitySessions.schoolId, schoolId),
            inArray(activitySessions.activityId, activityIds),
            gte(activitySessions.date, today),
          ),
        )
        .orderBy(asc(activitySessions.date), asc(activitySessions.startTime))
        .limit(12),
      database
        .select({
          id: activityEvents.id,
          activityId: activityEvents.activityId,
          activityName: activities.name,
          title: activityEvents.title,
          type: activityEvents.type,
          date: activityEvents.date,
          venue: activityEvents.venue,
          level: activityEvents.level,
        })
        .from(activityEvents)
        .innerJoin(activities, eq(activities.id, activityEvents.activityId))
        .where(
          and(
            eq(activityEvents.schoolId, schoolId),
            inArray(activityEvents.activityId, activityIds),
            gte(activityEvents.date, today),
          ),
        )
        .orderBy(asc(activityEvents.date))
        .limit(12),
      database
        .selectDistinct({ sessionId: activitySessionAttendance.sessionId })
        .from(activitySessionAttendance)
        .innerJoin(
          activitySessions,
          eq(activitySessions.id, activitySessionAttendance.sessionId),
        )
        .where(
          and(
            eq(activitySessionAttendance.schoolId, schoolId),
            inArray(activitySessions.activityId, activityIds),
          ),
        ),
    ]);

    const markedSet = new Set(markedSessions.map((m) => m.sessionId));
    const pendingAttendanceCount = sessionsRows.filter(
      (s) => !markedSet.has(s.id),
    ).length;

    return {
      activities: assignedActivities,
      upcomingSessions: sessionsRows.map((s) => ({
        ...s,
        startTime: normalizeTimeHHMM(s.startTime),
        endTime: normalizeTimeHHMM(s.endTime),
        hasAttendance: markedSet.has(s.id),
      })),
      upcomingEvents: eventsRows,
      pendingAttendanceCount,
    };
  }

  static async getReports(schoolId, actor, { termId, activityId, classLevelId } = {}) {
    const role = normalizeRole(actor?.role);
    if (role === "STUDENT" || role === "PARENT" || role === "BURSAR") {
      throw new ForbiddenError("You do not have permission to view co-curricular reports");
    }

    const database = getDatabase();
    const [
      activityRows,
      membershipRows,
      sessionRows,
      attendanceRows,
      achievementRows,
      activeStudentRows,
      classRows,
    ] = await Promise.all([
      database
        .select()
        .from(activities)
        .where(
          and(
            eq(activities.schoolId, schoolId),
            ...(activityId ? [eq(activities.id, activityId)] : []),
          ),
        )
        .orderBy(asc(activities.name)),
      database
        .select({
          id: activityMemberships.id,
          activityId: activityMemberships.activityId,
          studentId: activityMemberships.studentId,
          termId: activityMemberships.termId,
          status: activityMemberships.status,
          classLevelId: streams.classLevelId,
        })
        .from(activityMemberships)
        .leftJoin(
          enrollments,
          and(
            eq(enrollments.studentId, activityMemberships.studentId),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .where(
          and(
            eq(activityMemberships.schoolId, schoolId),
            eq(activityMemberships.status, "ACTIVE"),
            ...(termId ? [eq(activityMemberships.termId, termId)] : []),
            ...(activityId ? [eq(activityMemberships.activityId, activityId)] : []),
          ),
        ),
      database
        .select({
          id: activitySessions.id,
          activityId: activitySessions.activityId,
          termId: activitySessions.termId,
        })
        .from(activitySessions)
        .where(
          and(
            eq(activitySessions.schoolId, schoolId),
            ...(termId ? [eq(activitySessions.termId, termId)] : []),
            ...(activityId ? [eq(activitySessions.activityId, activityId)] : []),
          ),
        ),
      database
        .select({
          sessionId: activitySessionAttendance.sessionId,
          activityId: activitySessions.activityId,
          status: activitySessionAttendance.status,
          termId: activitySessions.termId,
        })
        .from(activitySessionAttendance)
        .innerJoin(
          activitySessions,
          eq(activitySessions.id, activitySessionAttendance.sessionId),
        )
        .where(
          and(
            eq(activitySessionAttendance.schoolId, schoolId),
            ...(termId ? [eq(activitySessions.termId, termId)] : []),
            ...(activityId ? [eq(activitySessions.activityId, activityId)] : []),
          ),
        ),
      database
        .select({
          id: achievements.id,
          studentId: achievements.studentId,
          activityId: achievements.activityId,
          activityName: activities.name,
          termId: achievements.termId,
          termName: terms.name,
          title: achievements.title,
          level: achievements.level,
          position: achievements.position,
          date: achievements.date,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
        })
        .from(achievements)
        .leftJoin(activities, eq(activities.id, achievements.activityId))
        .leftJoin(terms, eq(terms.id, achievements.termId))
        .leftJoin(students, eq(students.id, achievements.studentId))
        .where(
          and(
            eq(achievements.schoolId, schoolId),
            ...(termId ? [eq(achievements.termId, termId)] : []),
            ...(activityId ? [eq(achievements.activityId, activityId)] : []),
          ),
        )
        .orderBy(desc(achievements.date)),
      database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          isActive: students.isActive,
          lifecycleStatus: students.lifecycleStatus,
          isSuspended: students.isSuspended,
          classLevelId: streams.classLevelId,
          className: classLevels.name,
          streamId: streams.id,
          streamName: streams.name,
        })
        .from(students)
        .leftJoin(
          enrollments,
          and(
            eq(enrollments.studentId, students.id),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.isActive, true),
            eq(students.lifecycleStatus, "ACTIVE"),
            eq(students.isSuspended, false),
            ...(classLevelId ? [eq(streams.classLevelId, classLevelId)] : []),
          ),
        )
        .orderBy(asc(students.lastName), asc(students.firstName)),
      database
        .select()
        .from(classLevels)
        .where(eq(classLevels.schoolId, schoolId))
        .orderBy(asc(classLevels.name)),
    ]);

    const participatingStudentIds = new Set(
      membershipRows.map((m) => m.studentId),
    );

    const byActivity = activityRows.map((act) => {
      const members = membershipRows.filter((m) => m.activityId === act.id);
      const uniqueMembers = new Set(members.map((m) => m.studentId)).size;
      const sessions = sessionRows.filter((s) => s.activityId === act.id).length;
      const att = summarizeAttendanceRecords(
        attendanceRows.filter((a) => a.activityId === act.id),
      );
      const actAchievements = achievementRows.filter(
        (a) => a.activityId === act.id,
      ).length;
      return {
        activityId: act.id,
        name: act.name,
        type: act.type,
        status: act.status,
        maxMembers: act.maxMembers,
        memberCount: uniqueMembers,
        sessionsCount: sessions,
        attendanceRate: att.rate,
        attendanceRecorded: att.total,
        achievementsCount: actAchievements,
      };
    });

    const byClass = classRows
      .filter((c) => !classLevelId || c.id === classLevelId)
      .map((cls) => {
        const classStudents = activeStudentRows.filter(
          (s) => s.classLevelId === cls.id,
        );
        const participating = classStudents.filter((s) =>
          participatingStudentIds.has(s.id),
        ).length;
        return {
          classLevelId: cls.id,
          className: cls.name,
          totalStudents: classStudents.length,
          participatingStudents: participating,
          participationRate:
            classStudents.length > 0
              ? Math.round((participating / classStudents.length) * 1000) / 10
              : 0,
        };
      });

    const overallAttendance = summarizeAttendanceRecords(attendanceRows);
    const studentsWithoutActivity = findStudentsWithoutActivity({
      activeStudents: activeStudentRows,
      activeMembershipStudentIds: participatingStudentIds,
    });

    return {
      summary: {
        totalActivities: activityRows.length,
        activeActivities: activityRows.filter((a) => a.status === "ACTIVE")
          .length,
        participatingStudents: participatingStudentIds.size,
        totalActiveStudents: activeStudentRows.length,
        participationRate:
          activeStudentRows.length > 0
            ? Math.round(
                (participatingStudentIds.size / activeStudentRows.length) * 1000,
              ) / 10
            : 0,
        overallAttendanceRate: overallAttendance.rate,
        achievementsCount: achievementRows.length,
        studentsWithoutActivityCount: studentsWithoutActivity.length,
      },
      byActivity,
      byClass,
      attendance: overallAttendance,
      achievements: achievementRows.map((a) => ({
        id: a.id,
        studentId: a.studentId,
        studentName: a.studentId ? formatFullName(a) : null,
        activityId: a.activityId,
        activityName: a.activityName || null,
        termId: a.termId,
        termName: a.termName || null,
        title: a.title,
        level: a.level,
        position: a.position,
        date: a.date,
      })),
      studentsWithoutActivity,
    };
  }
}
