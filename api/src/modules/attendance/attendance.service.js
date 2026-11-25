import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  absenceReasons,
  absenceRequests,
  activityEvents,
  activities,
  attendance,
  attendanceAlerts,
  attendanceCorrections,
  attendancePolicies,
  attendanceRecords,
  attendanceSessions,
  classLevels,
  classSubjects,
  enrollments,
  eventParticipants,
  leaveRequests,
  parents,
  parentStudents,
  schoolBranches,
  schoolClosures,
  staff,
  staffAttendanceRecords,
  streams,
  students,
  subjects,
  teachers,
  terms,
  timetableEntries,
  timetablePeriods,
  timetableRooms,
  timetableSlots,
  timetableVersions,
  users,
} from "../../db/schema.js";
import { logger } from "../../config/logger.js";
import { recordAudit } from "../../shared/audit.js";
import {
  sendAttendanceAbsenceEmail,
  sendAttendanceAlertEmail,
} from "../../shared/email.js";
import {
  sendAttendanceAbsenceSms,
  sendAttendanceAlertSms,
} from "../../shared/sms.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  calculateAttendancePercentage,
  computeConsecutiveAbsences,
  computeSessionLockState,
  diffDaysIso,
  evaluateAttendanceAlerts,
  formatAttendanceCsv,
  getWeekdayEnum,
  isSchoolNonInstructionalDay,
  normalizeTimeValue,
  parseIsoDateStrict,
  sanitizeNoteForActor,
} from "./attendance.logic.js";

const DEFAULT_ABSENCE_REASONS = [
  { code: "SICK", name: "Sick / Medical", isExcusing: true, isSensitive: true },
  { code: "FAMILY", name: "Family Emergency", isExcusing: true, isSensitive: true },
  { code: "APPOINTMENT", name: "Medical / Official Appointment", isExcusing: true, isSensitive: false },
  { code: "TRANSPORT", name: "Transport Disruption", isExcusing: false, isSensitive: false },
  { code: "CO_CURRICULAR", name: "Co-curricular Event / Trip", isExcusing: true, isSensitive: false },
  { code: "OTHER", name: "Other", isExcusing: false, isSensitive: false },
];

const PRIVILEGED_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"]);

function fullNameOf(person) {
  return [person?.firstName, person?.middleName, person?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
}

export function normalizeAttendanceDate(dateInput) {
  if (!dateInput) {
    return new Date().toISOString().slice(0, 10);
  }
  try {
    parseIsoDateStrict(dateInput, "date");
    return String(dateInput).trim();
  } catch (error) {
    throw new BadRequestError(error.message);
  }
}

export function buildAttendanceSummaryPayload({
  date,
  groups = [],
  latestRecordedDate = null,
  activeEnrolledCount = 0,
}) {
  const formattedGroups = groups.map((row) => {
    const presentCount = Number(row.presentCount ?? 0);
    const absentCount = Number(row.absentCount ?? 0);
    const lateCount = Number(row.lateCount ?? 0);
    const excusedCount = Number(row.excusedCount ?? 0);
    const totalMarked = Number(
      row.totalMarked ?? presentCount + absentCount + lateCount + excusedCount,
    );
    const presentRate =
      totalMarked > 0
        ? Math.round((presentCount / totalMarked) * 1000) / 10
        : 0;
    const absentRate =
      totalMarked > 0
        ? Math.round((absentCount / totalMarked) * 1000) / 10
        : 0;

    return {
      id: row.streamId || `branch-${row.branchId || "general"}`,
      streamId: row.streamId || null,
      className: row.className || null,
      streamName: row.streamName || null,
      label:
        [row.className, row.streamName].filter(Boolean).join(" · ") ||
        "General attendance",
      branchId: row.branchId || null,
      branchName: row.branchName || null,
      totalMarked,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      presentRate,
      absentRate,
      lastMarkedAt: row.lastMarkedAt || null,
    };
  });

  const totals = formattedGroups.reduce(
    (acc, item) => ({
      totalMarked: acc.totalMarked + item.totalMarked,
      presentCount: acc.presentCount + item.presentCount,
      absentCount: acc.absentCount + item.absentCount,
      lateCount: acc.lateCount + item.lateCount,
      excusedCount: acc.excusedCount + item.excusedCount,
    }),
    {
      totalMarked: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 0,
    },
  );

  const presentRate =
    totals.totalMarked > 0
      ? Math.round((totals.presentCount / totals.totalMarked) * 1000) / 10
      : 0;
  const absentRate =
    totals.totalMarked > 0
      ? Math.round((totals.absentCount / totals.totalMarked) * 1000) / 10
      : 0;

  return {
    date,
    latestRecordedDate: latestRecordedDate || null,
    activeEnrolledCount: Number(activeEnrolledCount ?? 0),
    totals: {
      ...totals,
      presentRate,
      absentRate,
    },
    groups: formattedGroups,
  };
}

function assertStaffAdminOrManager(actor) {
  const role = String(actor?.role || "").toUpperCase();
  if (PRIVILEGED_ROLES.has(role)) return true;
  if (
    role === "STAFF" &&
    Array.isArray(actor?.modulePermissions) &&
    actor.modulePermissions.includes("ATTENDANCE")
  ) {
    return true;
  }
  return false;
}

async function ensureDefaultPolicy(database, schoolId) {
  const [existing] = await database
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.schoolId, schoolId))
    .limit(1);
  if (existing) return existing;

  const [created] = await database
    .insert(attendancePolicies)
    .values({
      id: randomUUID(),
      schoolId,
      lateAfterTime: "08:15:00",
      minPresentPercent: 85,
      consecutiveAbsenceAlert: 3,
      chronicAbsenceThreshold: 80,
      lockAfterDays: 2,
      lessonAttendanceEnabled: false,
      excusedCountsAsPresent: true,
      notifyParentsOnAbsence: true,
      notifyOnlyAfterSubmit: true,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const [refetched] = await database
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.schoolId, schoolId))
    .limit(1);
  return refetched;
}

async function ensureDefaultReasons(database, schoolId) {
  const existing = await database
    .select()
    .from(absenceReasons)
    .where(eq(absenceReasons.schoolId, schoolId))
    .orderBy(asc(absenceReasons.name));

  if (existing.length > 0) return existing;

  await database
    .insert(absenceReasons)
    .values(
      DEFAULT_ABSENCE_REASONS.map((item) => ({
        id: randomUUID(),
        schoolId,
        code: item.code,
        name: item.name,
        isExcusing: item.isExcusing,
        isSensitive: item.isSensitive,
        isActive: true,
      })),
    )
    .onConflictDoNothing();

  return database
    .select()
    .from(absenceReasons)
    .where(eq(absenceReasons.schoolId, schoolId))
    .orderBy(asc(absenceReasons.name));
}

async function getTeacherRecordForUser(database, schoolId, userId) {
  if (!userId) return null;
  const [teacher] = await database
    .select({ id: teachers.id, branchId: teachers.branchId })
    .from(teachers)
    .where(and(eq(teachers.schoolId, schoolId), eq(teachers.userId, userId)))
    .limit(1);
  return teacher || null;
}

async function getTeacherAssignedStreamIds(database, schoolId, teacherId) {
  if (!teacherId) return [];
  const rows = await database
    .select({ streamId: classSubjects.streamId })
    .from(classSubjects)
    .where(
      and(
        eq(classSubjects.schoolId, schoolId),
        eq(classSubjects.teacherId, teacherId),
      ),
    );
  return [...new Set(rows.map((r) => r.streamId).filter(Boolean))];
}

async function verifyParentOwnsStudent(database, schoolId, actor, studentId) {
  if (PRIVILEGED_ROLES.has(String(actor?.role || "").toUpperCase()) || assertStaffAdminOrManager(actor)) {
    const [student] = await database
      .select()
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
      .limit(1);
    if (!student) throw new NotFoundError("Student not found.");
    return { student, isOwnerParent: false };
  }

  const [link] = await database
    .select({
      student: students,
      parentId: parents.id,
    })
    .from(parents)
    .innerJoin(parentStudents, eq(parentStudents.parentId, parents.id))
    .innerJoin(
      students,
      and(
        eq(students.id, parentStudents.studentId),
        eq(students.schoolId, parents.schoolId),
      ),
    )
    .where(
      and(
        eq(parents.schoolId, schoolId),
        eq(parents.userId, actor.id),
        eq(students.id, studentId),
      ),
    )
    .limit(1);

  if (!link) {
    throw new ForbiddenError("You can only view or request attendance for your linked children.");
  }

  return { student: link.student, isOwnerParent: true };
}

async function resolveTermForDate(database, schoolId, dateIso) {
  const [term] = await database
    .select()
    .from(terms)
    .where(
      and(
        eq(terms.schoolId, schoolId),
        lte(terms.startDate, dateIso),
        gte(terms.endDate, dateIso),
      ),
    )
    .limit(1);
  return term || null;
}

export class AttendanceService {
  static async getMeta(schoolId, actor, { branchId = null } = {}) {
    const database = getDatabase();
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;

    const [policy, reasons, streamRows, termRows, slotRows, teacherRow] =
      await Promise.all([
        ensureDefaultPolicy(database, schoolId),
        ensureDefaultReasons(database, schoolId),
        database
          .select({
            id: streams.id,
            name: streams.name,
            classLevelId: streams.classLevelId,
            className: classLevels.name,
            sortOrder: classLevels.sortOrder,
          })
          .from(streams)
          .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
          .where(eq(streams.schoolId, schoolId))
          .orderBy(asc(classLevels.sortOrder), asc(classLevels.name), asc(streams.name)),
        database
          .select({
            id: terms.id,
            name: terms.name,
            startDate: terms.startDate,
            endDate: terms.endDate,
            academicYearId: terms.academicYearId,
          })
          .from(terms)
          .where(eq(terms.schoolId, schoolId))
          .orderBy(desc(terms.startDate)),
        database
          .select({
            id: timetableSlots.id,
            streamId: timetableSlots.streamId,
            classSubjectId: timetableSlots.classSubjectId,
            day: timetableSlots.day,
            startTime: timetableSlots.startTime,
            endTime: timetableSlots.endTime,
            room: timetableSlots.room,
            subjectName: subjects.name,
            subjectCode: subjects.code,
            teacherId: classSubjects.teacherId,
          })
          .from(timetableSlots)
          .innerJoin(classSubjects, eq(classSubjects.id, timetableSlots.classSubjectId))
          .innerJoin(subjects, eq(subjects.id, classSubjects.subjectId))
          .where(eq(timetableSlots.schoolId, schoolId))
          .orderBy(asc(timetableSlots.day), asc(timetableSlots.startTime)),
        actor?.role === "TEACHER"
          ? getTeacherRecordForUser(database, schoolId, actor.id)
          : Promise.resolve(null),
      ]);

    const publishedEntryRows = await database
      .select({
        id: timetableEntries.id,
        streamId: timetableEntries.streamId,
        day: timetableEntries.dayOfWeek,
        startTime: timetablePeriods.startTime,
        endTime: timetablePeriods.endTime,
        room: timetableRooms.name,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        teacherId: timetableEntries.teacherId,
      })
      .from(timetableEntries)
      .innerJoin(
        timetableVersions,
        eq(timetableVersions.id, timetableEntries.versionId),
      )
      .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
      .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
      .leftJoin(timetableRooms, eq(timetableRooms.id, timetableEntries.roomId))
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableVersions.status, "PUBLISHED"),
        ),
      )
      .orderBy(asc(timetableEntries.dayOfWeek), asc(timetablePeriods.startTime));

    const teacherStreamIds = teacherRow
      ? await getTeacherAssignedStreamIds(database, schoolId, teacherRow.id)
      : [];

    const combinedSlots = [
      ...publishedEntryRows.map((row) => ({
        ...row,
        timetableEntryId: row.id,
        source: "TIMETABLE_V1",
      })),
      ...slotRows.map((row) => ({
        ...row,
        source: "LEGACY",
      })),
    ];

    return {
      policy,
      reasons,
      streams: streamRows.map((s) => ({
        ...s,
        label: `${s.className} · ${s.name}`,
      })),
      terms: termRows,
      timetableSlots: combinedSlots,
      teacherAssignment: teacherRow
        ? {
            teacherId: teacherRow.id,
            assignedStreamIds: teacherStreamIds,
          }
        : null,
      branchId: effectiveBranchId || null,
    };
  }

  static async getRecentSummary(
    schoolId,
    actor,
    { branchId = null, date } = {},
  ) {
    const targetDate = normalizeAttendanceDate(date);
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;

    const branchFilter =
      effectiveBranchId === "unassigned"
        ? isNull(students.branchId)
        : effectiveBranchId
          ? eq(students.branchId, effectiveBranchId)
          : null;

    const activeStudentWhere = branchFilter
      ? and(
          eq(students.schoolId, schoolId),
          eq(students.isActive, true),
          eq(students.lifecycleStatus, "ACTIVE"),
          eq(students.isSuspended, false),
          branchFilter,
        )
      : and(
          eq(students.schoolId, schoolId),
          eq(students.isActive, true),
          eq(students.lifecycleStatus, "ACTIVE"),
          eq(students.isSuspended, false),
        );

    const database = getDatabase();
    const v2Where = branchFilter
      ? and(
          eq(attendanceRecords.schoolId, schoolId),
          eq(attendanceRecords.date, targetDate),
          eq(attendanceSessions.type, "DAILY"),
          sql`${attendanceRecords.status} <> 'UNMARKED'`,
          branchFilter,
        )
      : and(
          eq(attendanceRecords.schoolId, schoolId),
          eq(attendanceRecords.date, targetDate),
          eq(attendanceSessions.type, "DAILY"),
          sql`${attendanceRecords.status} <> 'UNMARKED'`,
        );

    const legacyWhere = branchFilter
      ? and(
          eq(attendance.schoolId, schoolId),
          eq(attendance.date, targetDate),
          branchFilter,
        )
      : and(eq(attendance.schoolId, schoolId), eq(attendance.date, targetDate));

    const [v2GroupRows, [v2Latest], [studentCountRow]] = await Promise.all([
      database
        .select({
          streamId: streams.id,
          className: classLevels.name,
          streamName: streams.name,
          branchId: students.branchId,
          branchName: schoolBranches.name,
          totalMarked: sql`count(*)::int`,
          presentCount: sql`count(*) filter (where ${attendanceRecords.status} = 'PRESENT')::int`,
          absentCount: sql`count(*) filter (where ${attendanceRecords.status} = 'ABSENT')::int`,
          lateCount: sql`count(*) filter (where ${attendanceRecords.status} = 'LATE')::int`,
          excusedCount: sql`count(*) filter (where ${attendanceRecords.status} in ('EXCUSED', 'LEFT_EARLY'))::int`,
          lastMarkedAt: sql`max(${attendanceRecords.updatedAt})`,
        })
        .from(attendanceRecords)
        .innerJoin(
          attendanceSessions,
          eq(attendanceSessions.id, attendanceRecords.sessionId),
        )
        .innerJoin(students, eq(students.id, attendanceRecords.studentId))
        .leftJoin(streams, eq(streams.id, attendanceSessions.streamId))
        .leftJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
        .leftJoin(schoolBranches, eq(schoolBranches.id, students.branchId))
        .where(v2Where)
        .groupBy(
          streams.id,
          classLevels.name,
          streams.name,
          students.branchId,
          schoolBranches.name,
        )
        .orderBy(
          desc(sql`max(${attendanceRecords.updatedAt})`),
          classLevels.name,
          streams.name,
        )
        .limit(12),
      database
        .select({
          latestDate: sql`max(${attendanceRecords.date})`,
        })
        .from(attendanceRecords)
        .innerJoin(students, eq(students.id, attendanceRecords.studentId))
        .where(
          branchFilter
            ? and(
                eq(attendanceRecords.schoolId, schoolId),
                sql`${attendanceRecords.status} <> 'UNMARKED'`,
                branchFilter,
              )
            : and(
                eq(attendanceRecords.schoolId, schoolId),
                sql`${attendanceRecords.status} <> 'UNMARKED'`,
              ),
        ),
      database
        .select({
          activeEnrolledCount: sql`count(*)::int`,
        })
        .from(students)
        .where(activeStudentWhere),
    ]);

    if (v2GroupRows.length > 0) {
      return buildAttendanceSummaryPayload({
        date: targetDate,
        groups: v2GroupRows,
        latestRecordedDate: v2Latest?.latestDate ?? targetDate,
        activeEnrolledCount: studentCountRow?.activeEnrolledCount ?? 0,
      });
    }

    const legacyLatestWhere = branchFilter
      ? and(eq(attendance.schoolId, schoolId), branchFilter)
      : eq(attendance.schoolId, schoolId);

    const [legacyGroups, [legacyLatest]] = await Promise.all([
      database
        .select({
          streamId: streams.id,
          className: classLevels.name,
          streamName: streams.name,
          branchId: students.branchId,
          branchName: schoolBranches.name,
          totalMarked: sql`count(*)::int`,
          presentCount: sql`count(*) filter (where ${attendance.status} = 'PRESENT')::int`,
          absentCount: sql`count(*) filter (where ${attendance.status} = 'ABSENT')::int`,
          lateCount: sql`count(*) filter (where ${attendance.status} = 'LATE')::int`,
          excusedCount: sql`count(*) filter (where ${attendance.status} in ('EXCUSED', 'LEFT_EARLY'))::int`,
          lastMarkedAt: sql`max(${attendance.createdAt})`,
        })
        .from(attendance)
        .innerJoin(students, eq(students.id, attendance.studentId))
        .leftJoin(enrollments, eq(enrollments.id, attendance.enrollmentId))
        .leftJoin(streams, eq(streams.id, enrollments.streamId))
        .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .leftJoin(schoolBranches, eq(schoolBranches.id, students.branchId))
        .where(legacyWhere)
        .groupBy(
          streams.id,
          classLevels.name,
          streams.name,
          students.branchId,
          schoolBranches.name,
        )
        .orderBy(desc(sql`max(${attendance.createdAt})`), classLevels.name, streams.name)
        .limit(12),
      database
        .select({ latestDate: sql`max(${attendance.date})` })
        .from(attendance)
        .innerJoin(students, eq(students.id, attendance.studentId))
        .where(legacyLatestWhere),
    ]);

    return buildAttendanceSummaryPayload({
      date: targetDate,
      groups: legacyGroups,
      latestRecordedDate:
        v2Latest?.latestDate || legacyLatest?.latestDate || null,
      activeEnrolledCount: studentCountRow?.activeEnrolledCount ?? 0,
    });
  }

  static async listSessions(
    schoolId,
    actor,
    { date, streamId, type, status } = {},
  ) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);
    const conditions = [eq(attendanceSessions.schoolId, schoolId)];
    if (date) conditions.push(eq(attendanceSessions.date, normalizeAttendanceDate(date)));
    if (streamId) conditions.push(eq(attendanceSessions.streamId, streamId));
    if (type) conditions.push(eq(attendanceSessions.type, type));
    if (status) conditions.push(eq(attendanceSessions.status, status));

    const rows = await database
      .select({
        session: attendanceSessions,
        streamName: streams.name,
        className: classLevels.name,
        termName: terms.name,
        takenByName: users.fullName,
      })
      .from(attendanceSessions)
      .innerJoin(streams, eq(streams.id, attendanceSessions.streamId))
      .innerJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
      .leftJoin(terms, eq(terms.id, attendanceSessions.termId))
      .leftJoin(users, eq(users.id, attendanceSessions.takenById))
      .where(and(...conditions))
      .orderBy(desc(attendanceSessions.date), asc(classLevels.sortOrder), asc(streams.name))
      .limit(100);

    const sessionIds = rows.map((r) => r.session.id);
    const countRows = sessionIds.length
      ? await database
          .select({
            sessionId: attendanceRecords.sessionId,
            totalCount: sql`count(*)::int`,
            unmarkedCount: sql`count(*) filter (where ${attendanceRecords.status} = 'UNMARKED')::int`,
            presentCount: sql`count(*) filter (where ${attendanceRecords.status} = 'PRESENT')::int`,
            absentCount: sql`count(*) filter (where ${attendanceRecords.status} = 'ABSENT')::int`,
            lateCount: sql`count(*) filter (where ${attendanceRecords.status} = 'LATE')::int`,
            excusedCount: sql`count(*) filter (where ${attendanceRecords.status} in ('EXCUSED', 'LEFT_EARLY'))::int`,
          })
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.schoolId, schoolId),
              inArray(attendanceRecords.sessionId, sessionIds),
            ),
          )
          .groupBy(attendanceRecords.sessionId)
      : [];

    const countsMap = new Map(countRows.map((c) => [c.sessionId, c]));
    const todayIso = new Date().toISOString().slice(0, 10);

    return rows.map((row) => {
      const lockState = computeSessionLockState({
        session: row.session,
        policy,
        referenceDate: todayIso,
      });
      const stats = countsMap.get(row.session.id) || {
        totalCount: 0,
        unmarkedCount: 0,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        excusedCount: 0,
      };
      return {
        ...row.session,
        status: lockState.isLocked ? "LOCKED" : row.session.status,
        lockReason: lockState.lockReason,
        className: row.className,
        streamName: row.streamName,
        streamLabel: `${row.className} · ${row.streamName}`,
        termName: row.termName || null,
        takenByName: row.takenByName || null,
        counts: stats,
      };
    });
  }

  static async openSession(schoolId, actor, input) {
    const database = getDatabase();
    const targetDate = normalizeAttendanceDate(input.date);
    const policy = await ensureDefaultPolicy(database, schoolId);
    const reasons = await ensureDefaultReasons(database, schoolId);
    const coCurricularReason = reasons.find((r) => r.code === "CO_CURRICULAR");

    if (input.type === "LESSON" && !policy.lessonAttendanceEnabled) {
      throw new ForbiddenError(
        "Per-lesson attendance is disabled in this school's attendance policy.",
      );
    }

    const [streamRow] = await database
      .select({
        id: streams.id,
        name: streams.name,
        classLevelId: streams.classLevelId,
        className: classLevels.name,
      })
      .from(streams)
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(and(eq(streams.schoolId, schoolId), eq(streams.id, input.streamId)))
      .limit(1);

    if (!streamRow) {
      throw new NotFoundError("Stream not found.");
    }

    const classLevelId = input.classLevelId || streamRow.classLevelId;
    if (classLevelId !== streamRow.classLevelId) {
      throw new BadRequestError("Stream does not belong to the specified class level.");
    }

    if (actor?.role === "TEACHER") {
      const teacher = await getTeacherRecordForUser(database, schoolId, actor.id);
      if (teacher) {
        const assignedStreamIds = await getTeacherAssignedStreamIds(
          database,
          schoolId,
          teacher.id,
        );
        if (input.type === "LESSON" && input.timetableEntryId) {
          const [entryCheck] = await database
            .select({
              id: timetableEntries.id,
              teacherId: timetableEntries.teacherId,
            })
            .from(timetableEntries)
            .where(
              and(
                eq(timetableEntries.schoolId, schoolId),
                eq(timetableEntries.id, input.timetableEntryId),
                eq(timetableEntries.streamId, streamRow.id),
              ),
            )
            .limit(1);
          if (!entryCheck) {
            throw new NotFoundError("Timetable lesson not found for this stream.");
          }
          if (entryCheck.teacherId !== teacher.id) {
            throw new ForbiddenError(
              "Teachers can only open lesson attendance for their assigned timetable lessons.",
            );
          }
        } else if (input.type === "LESSON" && input.timetableSlotId) {
          const [slotCheck] = await database
            .select({ id: timetableSlots.id, teacherId: classSubjects.teacherId })
            .from(timetableSlots)
            .innerJoin(
              classSubjects,
              eq(classSubjects.id, timetableSlots.classSubjectId),
            )
            .where(
              and(
                eq(timetableSlots.schoolId, schoolId),
                eq(timetableSlots.id, input.timetableSlotId),
                eq(timetableSlots.streamId, streamRow.id),
              ),
            )
            .limit(1);
          if (!slotCheck) {
            throw new NotFoundError("Timetable slot not found for this stream.");
          }
          if (slotCheck.teacherId !== teacher.id) {
            throw new ForbiddenError(
              "Teachers can only open lesson attendance for their assigned timetable slots.",
            );
          }
        } else if (
          assignedStreamIds.length > 0 &&
          !assignedStreamIds.includes(streamRow.id)
        ) {
          throw new ForbiddenError(
            "You can only open daily attendance for streams assigned to you.",
          );
        }
      }
    }

    // Check existing session first (idempotent reopen)
    const sessionConditions = [
      eq(attendanceSessions.schoolId, schoolId),
      eq(attendanceSessions.classLevelId, classLevelId),
      eq(attendanceSessions.streamId, streamRow.id),
      eq(attendanceSessions.date, targetDate),
      eq(attendanceSessions.type, input.type),
    ];
    if (input.timetableEntryId) {
      sessionConditions.push(
        eq(attendanceSessions.timetableEntryId, input.timetableEntryId),
      );
    } else if (input.timetableSlotId) {
      sessionConditions.push(
        eq(attendanceSessions.timetableSlotId, input.timetableSlotId),
      );
    } else {
      sessionConditions.push(
        isNull(attendanceSessions.timetableSlotId),
        isNull(attendanceSessions.timetableEntryId),
      );
    }

    let [session] = await database
      .select()
      .from(attendanceSessions)
      .where(and(...sessionConditions))
      .limit(1);

    if (!session) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const ageDays = diffDaysIso(targetDate, todayIso);
      const isPrivileged = PRIVILEGED_ROLES.has(
        String(actor?.role || "").toUpperCase(),
      );
      if (!isPrivileged && ageDays > Number(policy.lockAfterDays ?? 2)) {
        throw new ForbiddenError(
          `Cannot open attendance sessions older than ${policy.lockAfterDays} day(s).`,
        );
      }

      const [closures, schoolTerms] = await Promise.all([
        database
          .select()
          .from(schoolClosures)
          .where(eq(schoolClosures.schoolId, schoolId)),
        database.select().from(terms).where(eq(terms.schoolId, schoolId)),
      ]);

      const calendarCheck = isSchoolNonInstructionalDay({
        dateIso: targetDate,
        closures,
        terms: schoolTerms,
      });
      if (calendarCheck.nonInstructional) {
        if (!input.allowNonInstructionalOverride || !isPrivileged) {
          throw new BadRequestError(
            `Attendance cannot be opened on a non-instructional day: ${calendarCheck.reason}.`,
          );
        }
      }

      const matchedTerm =
        (input.termId
          ? schoolTerms.find((t) => t.id === input.termId)
          : null) || (await resolveTermForDate(database, schoolId, targetDate));

      const [created] = await database
        .insert(attendanceSessions)
        .values({
          id: randomUUID(),
          schoolId,
          termId: matchedTerm?.id || null,
          classLevelId,
          streamId: streamRow.id,
          date: targetDate,
          type: input.type,
          timetableSlotId: input.timetableSlotId || null,
          timetableEntryId: input.timetableEntryId || null,
          status: "OPEN",
          takenById: actor?.id || null,
        })
        .returning();

      session = created;
    }

    // Load active/suspended enrollments for this stream and pre-generate missing records.
    const enrollmentRows = await database
      .select({
        enrollmentId: enrollments.id,
        studentId: students.id,
        lifecycleStatus: students.lifecycleStatus,
        isActive: students.isActive,
        isSuspended: students.isSuspended,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.streamId, streamRow.id),
          eq(enrollments.status, "ACTIVE"),
        ),
      );

    if (enrollmentRows.length > 0) {
      const studentIds = enrollmentRows.map((e) => e.studentId);
      const [existingRecords, approvedRequests, tripParticipations] =
        await Promise.all([
          database
            .select({ studentId: attendanceRecords.studentId })
            .from(attendanceRecords)
            .where(eq(attendanceRecords.sessionId, session.id)),
          database
            .select({
              studentId: absenceRequests.studentId,
              reasonId: absenceRequests.reasonId,
              details: absenceRequests.details,
            })
            .from(absenceRequests)
            .where(
              and(
                eq(absenceRequests.schoolId, schoolId),
                eq(absenceRequests.status, "APPROVED"),
                inArray(absenceRequests.studentId, studentIds),
                lte(absenceRequests.fromDate, targetDate),
                gte(absenceRequests.toDate, targetDate),
              ),
            ),
          database
            .select({
              studentId: eventParticipants.studentId,
              eventTitle: activityEvents.title,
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
                eq(activityEvents.date, targetDate),
                inArray(eventParticipants.studentId, studentIds),
                or(
                  eq(eventParticipants.guardianConsent, true),
                  sql`${activityEvents.type} <> 'TRIP'`,
                ),
              ),
            ),
        ]);

      const existingSet = new Set(existingRecords.map((r) => r.studentId));
      const approvedMap = new Map(approvedRequests.map((r) => [r.studentId, r]));
      const tripMap = new Map(tripParticipations.map((t) => [t.studentId, t]));

      const toInsert = [];
      for (const row of enrollmentRows) {
        if (existingSet.has(row.studentId)) continue;
        let initialStatus = "UNMARKED";
        let initialReasonId = null;
        let initialNote = null;

        if (
          row.isSuspended ||
          row.lifecycleStatus === "SUSPENDED"
        ) {
          initialStatus = "SUSPENDED";
        } else if (
          !row.isActive ||
          ["TRANSFERRED_OUT", "GRADUATED", "WITHDRAWN", "EXPELLED"].includes(
            row.lifecycleStatus,
          )
        ) {
          initialStatus = "NOT_ENROLLED";
        } else if (approvedMap.has(row.studentId)) {
          const reqItem = approvedMap.get(row.studentId);
          initialStatus = "EXCUSED";
          initialReasonId = reqItem.reasonId;
          initialNote = reqItem.details || "Approved absence request";
        } else if (tripMap.has(row.studentId)) {
          const trip = tripMap.get(row.studentId);
          initialStatus = "EXCUSED";
          initialReasonId = coCurricularReason?.id || null;
          initialNote = `Co-curricular: ${trip.activityName} — ${trip.eventTitle}`;
        }

        toInsert.push({
          id: randomUUID(),
          schoolId,
          sessionId: session.id,
          studentId: row.studentId,
          enrollmentId: row.enrollmentId,
          date: targetDate,
          status: initialStatus,
          reasonId: initialReasonId,
          note: initialNote,
          markedById: initialStatus === "UNMARKED" ? null : actor?.id || null,
        });
      }

      if (toInsert.length > 0) {
        await database
          .insert(attendanceRecords)
          .values(toInsert)
          .onConflictDoNothing();
      }
    }

    return this.getSessionDetail(schoolId, actor, session.id);
  }

  static async getSessionDetail(schoolId, actor, sessionId) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);

    const [sessionRow] = await database
      .select({
        session: attendanceSessions,
        streamName: streams.name,
        className: classLevels.name,
        termName: terms.name,
        takenByName: users.fullName,
      })
      .from(attendanceSessions)
      .innerJoin(streams, eq(streams.id, attendanceSessions.streamId))
      .innerJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
      .leftJoin(terms, eq(terms.id, attendanceSessions.termId))
      .leftJoin(users, eq(users.id, attendanceSessions.takenById))
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      )
      .limit(1);

    if (!sessionRow) {
      throw new NotFoundError("Attendance session not found.");
    }

    let isClassTeacher = false;
    if (actor?.role === "TEACHER") {
      const teacher = await getTeacherRecordForUser(database, schoolId, actor.id);
      if (teacher) {
        const assigned = await getTeacherAssignedStreamIds(
          database,
          schoolId,
          teacher.id,
        );
        isClassTeacher = assigned.includes(sessionRow.session.streamId);
      }
    }

    const recordRows = await database
      .select({
        record: attendanceRecords,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        lifecycleStatus: students.lifecycleStatus,
        isSuspended: students.isSuspended,
        reasonCode: absenceReasons.code,
        reasonName: absenceReasons.name,
        reasonIsSensitive: absenceReasons.isSensitive,
      })
      .from(attendanceRecords)
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .leftJoin(absenceReasons, eq(absenceReasons.id, attendanceRecords.reasonId))
      .where(
        and(
          eq(attendanceRecords.schoolId, schoolId),
          eq(attendanceRecords.sessionId, sessionId),
        ),
      )
      .orderBy(asc(students.firstName), asc(students.lastName));

    const lockState = computeSessionLockState({
      session: sessionRow.session,
      policy,
    });

    const formattedRecords = recordRows.map((row) => ({
      ...row.record,
      studentName: fullNameOf(row),
      admissionNo: row.admissionNo || null,
      lifecycleStatus: row.lifecycleStatus,
      isSuspended: row.isSuspended,
      reasonCode: row.reasonCode || null,
      reasonName: row.reasonName || null,
      note: sanitizeNoteForActor({
        note: row.record.note,
        isSensitiveReason: Boolean(row.reasonIsSensitive),
        actor,
        isClassTeacher,
      }),
    }));

    return {
      session: {
        ...sessionRow.session,
        status: lockState.isLocked ? "LOCKED" : sessionRow.session.status,
        isLocked: lockState.isLocked,
        lockReason: lockState.lockReason,
        className: sessionRow.className,
        streamName: sessionRow.streamName,
        streamLabel: `${sessionRow.className} · ${sessionRow.streamName}`,
        termName: sessionRow.termName || null,
        takenByName: sessionRow.takenByName || null,
      },
      records: formattedRecords,
    };
  }

  static async upsertSessionRecords(schoolId, actor, sessionId, input) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);
    const [session] = await database
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      )
      .limit(1);

    if (!session) {
      throw new NotFoundError("Attendance session not found.");
    }

    const lockState = computeSessionLockState({ session, policy });
    const isPrivileged = PRIVILEGED_ROLES.has(
      String(actor?.role || "").toUpperCase(),
    );
    if (lockState.isLocked && !isPrivileged) {
      throw new ForbiddenError(
        "This attendance session is locked. Submit a correction request instead.",
      );
    }

    if (input.bulkAction === "MARK_ALL_PRESENT") {
      await database
        .update(attendanceRecords)
        .set({
          status: "PRESENT",
          markedById: actor?.id || null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(attendanceRecords.schoolId, schoolId),
            eq(attendanceRecords.sessionId, sessionId),
            sql`${attendanceRecords.status} NOT IN ('SUSPENDED', 'NOT_ENROLLED', 'EXCUSED')`,
          ),
        );
    } else if (input.bulkAction === "MARK_REMAINING_ABSENT") {
      await database
        .update(attendanceRecords)
        .set({
          status: "ABSENT",
          markedById: actor?.id || null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(attendanceRecords.schoolId, schoolId),
            eq(attendanceRecords.sessionId, sessionId),
            eq(attendanceRecords.status, "UNMARKED"),
          ),
        );
    }

    for (const item of input.records || []) {
      const arrivalTime =
        item.arrivalTime !== undefined
          ? normalizeTimeValue(item.arrivalTime)
          : undefined;
      const departureTime =
        item.departureTime !== undefined
          ? normalizeTimeValue(item.departureTime)
          : undefined;

      const patch = {
        status: item.status,
        markedById: actor?.id || null,
        updatedAt: new Date(),
      };
      if (arrivalTime !== undefined) patch.arrivalTime = arrivalTime;
      if (departureTime !== undefined) patch.departureTime = departureTime;
      if (item.reasonId !== undefined) patch.reasonId = item.reasonId || null;
      if (item.note !== undefined) patch.note = item.note || null;

      await database
        .update(attendanceRecords)
        .set(patch)
        .where(
          and(
            eq(attendanceRecords.schoolId, schoolId),
            eq(attendanceRecords.sessionId, sessionId),
            eq(attendanceRecords.studentId, item.studentId),
          ),
        );
    }

    return this.getSessionDetail(schoolId, actor, sessionId);
  }

  static async submitSession(schoolId, actor, sessionId) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);
    const [session] = await database
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      )
      .limit(1);

    if (!session) throw new NotFoundError("Attendance session not found.");
    const lockState = computeSessionLockState({ session, policy });
    if (lockState.isLocked && !PRIVILEGED_ROLES.has(String(actor?.role || "").toUpperCase())) {
      throw new ForbiddenError("Session is already locked.");
    }

    const now = new Date();
    await database
      .update(attendanceSessions)
      .set({
        status: session.status === "LOCKED" ? "LOCKED" : "SUBMITTED",
        submittedAt: session.submittedAt || now,
        takenById: session.takenById || actor?.id || null,
        updatedAt: now,
      })
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      );

    await recordAudit({
      action: "SUBMIT",
      actorId: actor?.id || null,
      schoolId,
      entityType: "ATTENDANCE_SESSION",
      entityId: sessionId,
      metadata: {
        streamId: session.streamId,
        date: session.date,
        type: session.type,
      },
    });

    // Trigger parent absence notifications if enabled
    if (policy.notifyParentsOnAbsence) {
      void this.notifyParentsForSessionAbsences(schoolId, session).catch((err) => {
        logger.warn({ err: err?.message, sessionId }, "Absence notification dispatch failed");
      });
    }

    return this.getSessionDetail(schoolId, actor, sessionId);
  }

  static async notifyParentsForSessionAbsences(schoolId, session) {
    const database = getDatabase();
    const [streamInfo] = await database
      .select({ className: classLevels.name, streamName: streams.name })
      .from(streams)
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(eq(streams.id, session.streamId))
      .limit(1);
    const classLabel = streamInfo
      ? `${streamInfo.className} · ${streamInfo.streamName}`
      : "";

    const absentRows = await database
      .select({
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .where(
        and(
          eq(attendanceRecords.schoolId, schoolId),
          eq(attendanceRecords.sessionId, session.id),
          inArray(attendanceRecords.status, ["ABSENT", "LATE"]),
        ),
      );

    if (absentRows.length === 0) return;

    const studentIds = absentRows.map((r) => r.studentId);
    const guardianLinks = await database
      .select({
        studentId: parentStudents.studentId,
        firstName: parents.firstName,
        lastName: parents.lastName,
        email: parents.email,
        phone: parents.phone,
        isPrimaryContact: parentStudents.isPrimaryContact,
      })
      .from(parentStudents)
      .innerJoin(parents, eq(parents.id, parentStudents.parentId))
      .where(
        and(
          eq(parents.schoolId, schoolId),
          inArray(parentStudents.studentId, studentIds),
        ),
      );

    for (const row of absentRows) {
      const studentName = fullNameOf(row);
      const guardians = guardianLinks.filter((g) => g.studentId === row.studentId);
      const primary = guardians.find((g) => g.isPrimaryContact) || guardians[0];
      if (!primary) continue;
      const parentName = `${primary.firstName} ${primary.lastName}`.trim();
      if (primary.email) {
        await sendAttendanceAbsenceEmail({
          to: primary.email,
          parentName,
          studentName,
          className: classLabel,
          date: session.date,
          status: row.status,
        });
      }
      if (primary.phone) {
        await sendAttendanceAbsenceSms({
          to: primary.phone,
          parentName,
          studentName,
          className: classLabel,
          date: session.date,
          status: row.status,
        });
      }
    }
  }

  static async lockSession(schoolId, actor, sessionId) {
    const database = getDatabase();
    const [session] = await database
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      )
      .limit(1);
    if (!session) throw new NotFoundError("Attendance session not found.");

    const now = new Date();
    await database
      .update(attendanceSessions)
      .set({
        status: "LOCKED",
        lockedAt: now,
        lockedById: actor?.id || null,
        submittedAt: session.submittedAt || now,
        updatedAt: now,
      })
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.id, sessionId),
        ),
      );

    await recordAudit({
      action: "LOCK",
      actorId: actor?.id || null,
      schoolId,
      entityType: "ATTENDANCE_SESSION",
      entityId: sessionId,
      metadata: { streamId: session.streamId, date: session.date },
    });

    return this.getSessionDetail(schoolId, actor, sessionId);
  }

  static async requestCorrection(schoolId, actor, recordId, input) {
    const database = getDatabase();
    const [recordRow] = await database
      .select({
        record: attendanceRecords,
        session: attendanceSessions,
      })
      .from(attendanceRecords)
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .where(
        and(
          eq(attendanceRecords.schoolId, schoolId),
          eq(attendanceRecords.id, recordId),
        ),
      )
      .limit(1);

    if (!recordRow) {
      throw new NotFoundError("Attendance record not found.");
    }

    if (recordRow.record.status === input.newStatus) {
      throw new BadRequestError("New status matches the current attendance status.");
    }

    const oldStatus =
      recordRow.record.status === "UNMARKED"
        ? "ABSENT"
        : recordRow.record.status;

    const [created] = await database
      .insert(attendanceCorrections)
      .values({
        id: randomUUID(),
        schoolId,
        recordId,
        oldStatus,
        newStatus: input.newStatus,
        reason: input.reason,
        status: "PENDING",
        requestedById: actor.id,
      })
      .returning();

    await recordAudit({
      action: "CORRECTION_REQUEST",
      actorId: actor.id,
      schoolId,
      entityType: "ATTENDANCE_CORRECTION",
      entityId: created.id,
      metadata: {
        recordId,
        oldStatus,
        newStatus: input.newStatus,
      },
    });

    return created;
  }

  static async listCorrections(schoolId, { status } = {}) {
    const database = getDatabase();
    const conditions = [eq(attendanceCorrections.schoolId, schoolId)];
    if (status) conditions.push(eq(attendanceCorrections.status, status));

    const rows = await database
      .select({
        correction: attendanceCorrections,
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        date: attendanceRecords.date,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(attendanceCorrections)
      .innerJoin(
        attendanceRecords,
        eq(attendanceRecords.id, attendanceCorrections.recordId),
      )
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .innerJoin(streams, eq(streams.id, attendanceSessions.streamId))
      .innerJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
      .where(and(...conditions))
      .orderBy(desc(attendanceCorrections.requestedAt))
      .limit(100);

    const userIds = [
      ...new Set(
        rows
          .flatMap((r) => [
            r.correction.requestedById,
            r.correction.approvedById,
          ])
          .filter(Boolean),
      ),
    ];
    const userRows = userIds.length
      ? await database
          .select({ id: users.id, fullName: users.fullName })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];
    const userMap = new Map(userRows.map((u) => [u.id, u.fullName]));

    return rows.map((r) => ({
      ...r.correction,
      studentId: r.studentId,
      studentName: fullNameOf(r),
      admissionNo: r.admissionNo || null,
      date: r.date,
      streamLabel: `${r.className} · ${r.streamName}`,
      requestedByName: userMap.get(r.correction.requestedById) || null,
      approvedByName: r.correction.approvedById
        ? userMap.get(r.correction.approvedById) || null
        : null,
    }));
  }

  static async reviewCorrection(schoolId, actor, correctionId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(attendanceCorrections)
      .where(
        and(
          eq(attendanceCorrections.schoolId, schoolId),
          eq(attendanceCorrections.id, correctionId),
        ),
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Attendance correction request not found.");
    }
    if (existing.status !== "PENDING") {
      throw new BadRequestError("This correction request has already been reviewed.");
    }

    const nextStatus = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    const now = new Date();

    const [updated] = await database
      .update(attendanceCorrections)
      .set({
        status: nextStatus,
        approvedById: actor.id,
        reviewNote: input.reviewNote || null,
        correctedAt: now,
      })
      .where(eq(attendanceCorrections.id, correctionId))
      .returning();

    if (nextStatus === "APPROVED") {
      await database
        .update(attendanceRecords)
        .set({
          status: existing.newStatus,
          updatedAt: now,
        })
        .where(
          and(
            eq(attendanceRecords.schoolId, schoolId),
            eq(attendanceRecords.id, existing.recordId),
          ),
        );
    }

    await recordAudit({
      action: nextStatus === "APPROVED" ? "APPROVE" : "REJECT",
      actorId: actor.id,
      schoolId,
      entityType: "ATTENDANCE_CORRECTION",
      entityId: correctionId,
      metadata: {
        recordId: existing.recordId,
        oldStatus: existing.oldStatus,
        newStatus: existing.newStatus,
        decision: input.decision,
      },
    });

    return updated;
  }

  static async listReasons(schoolId, { includeInactive = false } = {}) {
    const database = getDatabase();
    const all = await ensureDefaultReasons(database, schoolId);
    return includeInactive ? all : all.filter((r) => r.isActive);
  }

  static async createReason(schoolId, actor, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(absenceReasons)
      .where(
        and(
          eq(absenceReasons.schoolId, schoolId),
          eq(absenceReasons.code, input.code),
        ),
      )
      .limit(1);
    if (existing) {
      throw new BadRequestError("An absence reason with that code already exists.");
    }

    const [created] = await database
      .insert(absenceReasons)
      .values({
        id: randomUUID(),
        schoolId,
        code: input.code,
        name: input.name,
        isExcusing: input.isExcusing,
        isSensitive: input.isSensitive,
        isActive: input.isActive,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "ABSENCE_REASON",
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });

    return created;
  }

  static async updateReason(schoolId, actor, reasonId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(absenceReasons)
      .where(
        and(
          eq(absenceReasons.schoolId, schoolId),
          eq(absenceReasons.id, reasonId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Absence reason not found.");

    const [updated] = await database
      .update(absenceReasons)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.isExcusing !== undefined ? { isExcusing: input.isExcusing } : {}),
        ...(input.isSensitive !== undefined ? { isSensitive: input.isSensitive } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(absenceReasons.id, reasonId))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "ABSENCE_REASON",
      entityId: reasonId,
      metadata: input,
    });

    return updated;
  }

  static async listAbsenceRequests(schoolId, actor, { status, studentId } = {}) {
    const database = getDatabase();
    const conditions = [eq(absenceRequests.schoolId, schoolId)];
    if (status) conditions.push(eq(absenceRequests.status, status));
    if (studentId) conditions.push(eq(absenceRequests.studentId, studentId));

    const rows = await database
      .select({
        request: absenceRequests,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        reasonCode: absenceReasons.code,
        reasonName: absenceReasons.name,
        reasonIsSensitive: absenceReasons.isSensitive,
        submittedByName: users.fullName,
      })
      .from(absenceRequests)
      .innerJoin(students, eq(students.id, absenceRequests.studentId))
      .innerJoin(absenceReasons, eq(absenceReasons.id, absenceRequests.reasonId))
      .innerJoin(users, eq(users.id, absenceRequests.submittedById))
      .where(and(...conditions))
      .orderBy(desc(absenceRequests.createdAt))
      .limit(100);

    return rows.map((r) => ({
      ...r.request,
      studentName: fullNameOf(r),
      admissionNo: r.admissionNo || null,
      reasonCode: r.reasonCode,
      reasonName: r.reasonName,
      submittedByName: r.submittedByName,
      details: sanitizeNoteForActor({
        note: r.request.details,
        isSensitiveReason: Boolean(r.reasonIsSensitive),
        actor,
        isOwnerParent: r.request.submittedById === actor?.id,
      }),
    }));
  }

  static async createAbsenceRequest(
    schoolId,
    actor,
    input,
    { isParentPortal = false } = {},
  ) {
    const database = getDatabase();
    if (isParentPortal || actor?.role === "PARENT") {
      await verifyParentOwnsStudent(database, schoolId, actor, input.studentId);
    } else {
      const [student] = await database
        .select({ id: students.id })
        .from(students)
        .where(
          and(eq(students.id, input.studentId), eq(students.schoolId, schoolId)),
        )
        .limit(1);
      if (!student) throw new NotFoundError("Student not found.");
    }

    const [reason] = await database
      .select()
      .from(absenceReasons)
      .where(
        and(
          eq(absenceReasons.schoolId, schoolId),
          eq(absenceReasons.id, input.reasonId),
          eq(absenceReasons.isActive, true),
        ),
      )
      .limit(1);
    if (!reason) throw new NotFoundError("Active absence reason not found.");

    const [created] = await database
      .insert(absenceRequests)
      .values({
        id: randomUUID(),
        schoolId,
        studentId: input.studentId,
        fromDate: input.fromDate,
        toDate: input.toDate,
        reasonId: input.reasonId,
        details: input.details || null,
        submittedById: actor.id,
        submitterRole: actor.role || "PARENT",
        status: "PENDING",
        attachmentUrl: input.attachmentUrl || null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "ABSENCE_REQUEST",
      entityId: created.id,
      metadata: {
        studentId: input.studentId,
        fromDate: input.fromDate,
        toDate: input.toDate,
      },
    });

    return created;
  }

  static async reviewAbsenceRequest(schoolId, actor, requestId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(absenceRequests)
      .where(
        and(
          eq(absenceRequests.schoolId, schoolId),
          eq(absenceRequests.id, requestId),
        ),
      )
      .limit(1);

    if (!existing) throw new NotFoundError("Absence request not found.");
    if (existing.status !== "PENDING") {
      throw new BadRequestError("This absence request has already been reviewed.");
    }

    const nextStatus = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    const now = new Date();

    const [updated] = await database
      .update(absenceRequests)
      .set({
        status: nextStatus,
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: input.reviewNote || null,
        updatedAt: now,
      })
      .where(eq(absenceRequests.id, requestId))
      .returning();

    if (nextStatus === "APPROVED") {
      // Auto-apply EXCUSED to matching OPEN or SUBMITTED session records in date range
      const matchingSessions = await database
        .select({ id: attendanceSessions.id })
        .from(attendanceSessions)
        .where(
          and(
            eq(attendanceSessions.schoolId, schoolId),
            gte(attendanceSessions.date, existing.fromDate),
            lte(attendanceSessions.date, existing.toDate),
            inArray(attendanceSessions.status, ["OPEN", "SUBMITTED"]),
          ),
        );
      if (matchingSessions.length > 0) {
        await database
          .update(attendanceRecords)
          .set({
            status: "EXCUSED",
            reasonId: existing.reasonId,
            note: existing.details || "Approved absence request",
            markedById: actor.id,
            updatedAt: now,
          })
          .where(
            and(
              eq(attendanceRecords.schoolId, schoolId),
              eq(attendanceRecords.studentId, existing.studentId),
              inArray(
                attendanceRecords.sessionId,
                matchingSessions.map((s) => s.id),
              ),
            ),
          );
      }
    }

    await recordAudit({
      action: nextStatus === "APPROVED" ? "APPROVE" : "REJECT",
      actorId: actor.id,
      schoolId,
      entityType: "ABSENCE_REQUEST",
      entityId: requestId,
      metadata: {
        studentId: existing.studentId,
        fromDate: existing.fromDate,
        toDate: existing.toDate,
        decision: input.decision,
      },
    });

    return updated;
  }

  static async getPolicy(schoolId) {
    const database = getDatabase();
    return ensureDefaultPolicy(database, schoolId);
  }

  static async updatePolicy(schoolId, actor, input) {
    const database = getDatabase();
    const current = await ensureDefaultPolicy(database, schoolId);
    const patch = {
      updatedById: actor.id,
      updatedAt: new Date(),
    };
    if (input.lateAfterTime !== undefined) {
      patch.lateAfterTime =
        normalizeTimeValue(input.lateAfterTime) || current.lateAfterTime;
    }
    if (input.minPresentPercent !== undefined)
      patch.minPresentPercent = input.minPresentPercent;
    if (input.consecutiveAbsenceAlert !== undefined)
      patch.consecutiveAbsenceAlert = input.consecutiveAbsenceAlert;
    if (input.chronicAbsenceThreshold !== undefined)
      patch.chronicAbsenceThreshold = input.chronicAbsenceThreshold;
    if (input.lockAfterDays !== undefined)
      patch.lockAfterDays = input.lockAfterDays;
    if (input.lessonAttendanceEnabled !== undefined)
      patch.lessonAttendanceEnabled = input.lessonAttendanceEnabled;
    if (input.excusedCountsAsPresent !== undefined)
      patch.excusedCountsAsPresent = input.excusedCountsAsPresent;
    if (input.notifyParentsOnAbsence !== undefined)
      patch.notifyParentsOnAbsence = input.notifyParentsOnAbsence;
    if (input.notifyOnlyAfterSubmit !== undefined)
      patch.notifyOnlyAfterSubmit = input.notifyOnlyAfterSubmit;

    const [updated] = await database
      .update(attendancePolicies)
      .set(patch)
      .where(eq(attendancePolicies.id, current.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "ATTENDANCE_POLICY",
      entityId: current.id,
      metadata: patch,
    });

    return updated;
  }

  static async listClosures(schoolId) {
    const database = getDatabase();
    return database
      .select()
      .from(schoolClosures)
      .where(eq(schoolClosures.schoolId, schoolId))
      .orderBy(asc(schoolClosures.date));
  }

  static async createClosure(schoolId, actor, input) {
    const database = getDatabase();
    const [created] = await database
      .insert(schoolClosures)
      .values({
        id: randomUUID(),
        schoolId,
        date: input.date,
        endDate: input.endDate || null,
        title: input.title,
        type: input.type,
        notes: input.notes || null,
        createdById: actor.id,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "SCHOOL_CLOSURE",
      entityId: created.id,
      metadata: { date: created.date, title: created.title, type: created.type },
    });

    return created;
  }

  static async deleteClosure(schoolId, actor, closureId) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(schoolClosures)
      .where(
        and(
          eq(schoolClosures.schoolId, schoolId),
          eq(schoolClosures.id, closureId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("School closure not found.");

    await database
      .delete(schoolClosures)
      .where(
        and(
          eq(schoolClosures.schoolId, schoolId),
          eq(schoolClosures.id, closureId),
        ),
      );

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "SCHOOL_CLOSURE",
      entityId: closureId,
      metadata: { title: existing.title, date: existing.date },
    });

    return { deleted: true, id: closureId };
  }

  static async getDailyStaffSheet(schoolId, actor, { date, branchId } = {}) {
    const database = getDatabase();
    const targetDate = normalizeAttendanceDate(date);
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;

    const [teacherRows, staffRows, existingRows, approvedLeaves] =
      await Promise.all([
        database
          .select({
            id: teachers.id,
            firstName: teachers.firstName,
            middleName: teachers.middleName,
            lastName: teachers.lastName,
            employeeKey: teachers.employeeKey,
            branchId: teachers.branchId,
            isActive: teachers.isActive,
          })
          .from(teachers)
          .where(
            and(
              eq(teachers.schoolId, schoolId),
              eq(teachers.isActive, true),
              effectiveBranchId && effectiveBranchId !== "all"
                ? eq(teachers.branchId, effectiveBranchId)
                : sql`true`,
            ),
          )
          .orderBy(asc(teachers.firstName), asc(teachers.lastName)),
        database
          .select({
            id: staff.id,
            firstName: staff.firstName,
            middleName: staff.middleName,
            lastName: staff.lastName,
            employeeKey: staff.employeeKey,
            department: staff.department,
            jobTitle: staff.jobTitle,
            branchId: staff.branchId,
            isActive: staff.isActive,
          })
          .from(staff)
          .where(
            and(
              eq(staff.schoolId, schoolId),
              eq(staff.isActive, true),
              effectiveBranchId && effectiveBranchId !== "all"
                ? eq(staff.branchId, effectiveBranchId)
                : sql`true`,
            ),
          )
          .orderBy(asc(staff.firstName), asc(staff.lastName)),
        database
          .select()
          .from(staffAttendanceRecords)
          .where(
            and(
              eq(staffAttendanceRecords.schoolId, schoolId),
              eq(staffAttendanceRecords.date, targetDate),
            ),
          ),
        database
          .select()
          .from(leaveRequests)
          .where(
            and(
              eq(leaveRequests.schoolId, schoolId),
              eq(leaveRequests.status, "APPROVED"),
              lte(leaveRequests.startDate, targetDate),
              gte(leaveRequests.endDate, targetDate),
            ),
          ),
      ]);

    const recordByTeacher = new Map(
      existingRows.filter((r) => r.teacherId).map((r) => [r.teacherId, r]),
    );
    const recordByStaff = new Map(
      existingRows.filter((r) => r.staffId).map((r) => [r.staffId, r]),
    );
    const leaveByTeacher = new Map(
      approvedLeaves.filter((l) => l.teacherId).map((l) => [l.teacherId, l]),
    );
    const leaveByStaff = new Map(
      approvedLeaves.filter((l) => l.staffId).map((l) => [l.staffId, l]),
    );

    const roster = [
      ...teacherRows.map((t) => {
        const rec = recordByTeacher.get(t.id);
        const leave = leaveByTeacher.get(t.id);
        return {
          employeeType: "TEACHER",
          teacherId: t.id,
          staffId: null,
          employeeKey: t.employeeKey,
          fullName: fullNameOf(t),
          roleLabel: "Teacher",
          branchId: t.branchId,
          status: rec?.status || (leave ? "ON_LEAVE" : "UNMARKED"),
          checkIn: rec?.checkIn || null,
          checkOut: rec?.checkOut || null,
          note: rec?.note || (leave ? `Approved HR leave` : null),
          leaveId: rec?.leaveId || leave?.id || null,
          autoLeave: Boolean(leave && !rec),
        };
      }),
      ...staffRows.map((s) => {
        const rec = recordByStaff.get(s.id);
        const leave = leaveByStaff.get(s.id);
        return {
          employeeType: "STAFF",
          teacherId: null,
          staffId: s.id,
          employeeKey: s.employeeKey,
          fullName: fullNameOf(s),
          roleLabel: s.jobTitle || s.department || "Support Staff",
          branchId: s.branchId,
          status: rec?.status || (leave ? "ON_LEAVE" : "UNMARKED"),
          checkIn: rec?.checkIn || null,
          checkOut: rec?.checkOut || null,
          note: rec?.note || (leave ? `Approved HR leave` : null),
          leaveId: rec?.leaveId || leave?.id || null,
          autoLeave: Boolean(leave && !rec),
        };
      }),
    ];

    return { date: targetDate, roster };
  }

  static async upsertStaffAttendance(schoolId, actor, input) {
    const database = getDatabase();
    const targetDate = normalizeAttendanceDate(input.date);

    const approvedLeaves = await database
      .select()
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.schoolId, schoolId),
          eq(leaveRequests.status, "APPROVED"),
          lte(leaveRequests.startDate, targetDate),
          gte(leaveRequests.endDate, targetDate),
        ),
      );
    const leaveByTeacher = new Map(
      approvedLeaves.filter((l) => l.teacherId).map((l) => [l.teacherId, l]),
    );
    const leaveByStaff = new Map(
      approvedLeaves.filter((l) => l.staffId).map((l) => [l.staffId, l]),
    );

    const results = [];
    for (const entry of input.entries) {
      const leave = entry.teacherId
        ? leaveByTeacher.get(entry.teacherId)
        : leaveByStaff.get(entry.staffId);
      const checkIn = normalizeTimeValue(entry.checkIn);
      const checkOut = normalizeTimeValue(entry.checkOut);
      const now = new Date();

      const existingWhere = entry.teacherId
        ? and(
            eq(staffAttendanceRecords.schoolId, schoolId),
            eq(staffAttendanceRecords.teacherId, entry.teacherId),
            eq(staffAttendanceRecords.date, targetDate),
          )
        : and(
            eq(staffAttendanceRecords.schoolId, schoolId),
            eq(staffAttendanceRecords.staffId, entry.staffId),
            eq(staffAttendanceRecords.date, targetDate),
          );

      const [existing] = await database
        .select()
        .from(staffAttendanceRecords)
        .where(existingWhere)
        .limit(1);

      if (existing) {
        const [updated] = await database
          .update(staffAttendanceRecords)
          .set({
            status: entry.status,
            checkIn,
            checkOut,
            note: entry.note ?? existing.note,
            leaveId: leave?.id || existing.leaveId || null,
            markedById: actor.id,
            updatedAt: now,
          })
          .where(eq(staffAttendanceRecords.id, existing.id))
          .returning();
        results.push(updated);
      } else {
        const [inserted] = await database
          .insert(staffAttendanceRecords)
          .values({
            id: randomUUID(),
            schoolId,
            teacherId: entry.teacherId || null,
            staffId: entry.staffId || null,
            date: targetDate,
            status: entry.status,
            checkIn,
            checkOut,
            note: entry.note || null,
            leaveId: leave?.id || null,
            markedById: actor.id,
          })
          .returning();
        results.push(inserted);
      }
    }

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "STAFF_ATTENDANCE",
      entityId: targetDate,
      metadata: { count: results.length, date: targetDate },
    });

    return this.getDailyStaffSheet(schoolId, actor, { date: targetDate });
  }

  static async getStudentAttendanceHistory(
    schoolId,
    actor,
    studentId,
    { termId, fromDate, toDate } = {},
    { isParentPortal = false, isStudentSelf = false } = {},
  ) {
    const database = getDatabase();
    let isOwnerParent = false;
    let student;

    if (isStudentSelf) {
      [student] = await database
        .select()
        .from(students)
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.id, studentId),
            eq(students.userId, actor.id),
          ),
        )
        .limit(1);
      if (!student) throw new ForbiddenError("You can only view your own attendance.");
    } else if (isParentPortal || actor?.role === "PARENT") {
      const checked = await verifyParentOwnsStudent(
        database,
        schoolId,
        actor,
        studentId,
      );
      student = checked.student;
      isOwnerParent = checked.isOwnerParent;
    } else {
      [student] = await database
        .select()
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
        .limit(1);
      if (!student) throw new NotFoundError("Student not found.");
    }

    const policy = await ensureDefaultPolicy(database, schoolId);
    const conditions = [
      eq(attendanceRecords.schoolId, schoolId),
      eq(attendanceRecords.studentId, studentId),
      eq(attendanceSessions.type, "DAILY"),
    ];

    if (termId) {
      conditions.push(eq(attendanceSessions.termId, termId));
    }
    if (fromDate) {
      conditions.push(gte(attendanceRecords.date, normalizeAttendanceDate(fromDate)));
    }
    if (toDate) {
      conditions.push(lte(attendanceRecords.date, normalizeAttendanceDate(toDate)));
    }

    const rows = await database
      .select({
        record: attendanceRecords,
        sessionStatus: attendanceSessions.status,
        streamName: streams.name,
        className: classLevels.name,
        reasonCode: absenceReasons.code,
        reasonName: absenceReasons.name,
        reasonIsSensitive: absenceReasons.isSensitive,
      })
      .from(attendanceRecords)
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .innerJoin(streams, eq(streams.id, attendanceSessions.streamId))
      .innerJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
      .leftJoin(absenceReasons, eq(absenceReasons.id, attendanceRecords.reasonId))
      .where(and(...conditions))
      .orderBy(desc(attendanceRecords.date))
      .limit(250);

    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      leftEarly: 0,
      suspended: 0,
      unmarked: 0,
    };
    for (const r of rows) {
      const s = r.record.status;
      if (s === "PRESENT") counts.present += 1;
      else if (s === "ABSENT") counts.absent += 1;
      else if (s === "LATE") counts.late += 1;
      else if (s === "EXCUSED") counts.excused += 1;
      else if (s === "LEFT_EARLY") counts.leftEarly += 1;
      else if (s === "SUSPENDED") counts.suspended += 1;
      else if (s === "UNMARKED") counts.unmarked += 1;
    }

    const attendancePercent = calculateAttendancePercentage({
      ...counts,
      excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
    });

    const streak = computeConsecutiveAbsences(
      rows.map((r) => ({ date: r.record.date, status: r.record.status })),
    );

    return {
      student: {
        id: student.id,
        fullName: fullNameOf(student),
        admissionNo: student.admissionNo,
        lifecycleStatus: student.lifecycleStatus,
      },
      policy: {
        minPresentPercent: policy.minPresentPercent,
        chronicAbsenceThreshold: policy.chronicAbsenceThreshold,
        excusedCountsAsPresent: policy.excusedCountsAsPresent,
      },
      summary: {
        ...counts,
        totalSessions: rows.length,
        attendancePercent,
        currentAbsenceStreak: streak.currentStreak,
        maxAbsenceStreak: streak.maxStreak,
      },
      records: rows.map((r) => ({
        ...r.record,
        streamLabel: `${r.className} · ${r.streamName}`,
        reasonCode: r.reasonCode || null,
        reasonName: r.reasonName || null,
        note: sanitizeNoteForActor({
          note: r.record.note,
          isSensitiveReason: Boolean(r.reasonIsSensitive),
          actor,
          isOwnerParent,
        }),
      })),
    };
  }

  static async getClassAttendanceSummary(
    schoolId,
    streamId,
    { termId, fromDate, toDate } = {},
  ) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);
    const [streamRow] = await database
      .select({
        id: streams.id,
        name: streams.name,
        className: classLevels.name,
      })
      .from(streams)
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(and(eq(streams.schoolId, schoolId), eq(streams.id, streamId)))
      .limit(1);
    if (!streamRow) throw new NotFoundError("Stream not found.");

    const conditions = [
      eq(attendanceRecords.schoolId, schoolId),
      eq(attendanceSessions.streamId, streamId),
      eq(attendanceSessions.type, "DAILY"),
    ];
    if (termId) conditions.push(eq(attendanceSessions.termId, termId));
    if (fromDate) conditions.push(gte(attendanceRecords.date, normalizeAttendanceDate(fromDate)));
    if (toDate) conditions.push(lte(attendanceRecords.date, normalizeAttendanceDate(toDate)));

    const rows = await database
      .select({
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        date: attendanceRecords.date,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .where(and(...conditions))
      .orderBy(asc(students.firstName), asc(attendanceRecords.date));

    const byStudent = new Map();
    for (const r of rows) {
      if (!byStudent.has(r.studentId)) {
        byStudent.set(r.studentId, {
          studentId: r.studentId,
          studentName: fullNameOf(r),
          admissionNo: r.admissionNo || null,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          history: [],
        });
      }
      const entry = byStudent.get(r.studentId);
      entry.history.push({ date: r.date, status: r.status });
      if (r.status === "PRESENT") entry.present += 1;
      else if (r.status === "ABSENT") entry.absent += 1;
      else if (r.status === "LATE") entry.late += 1;
      else if (r.status === "EXCUSED") entry.excused += 1;
      else if (r.status === "LEFT_EARLY") entry.leftEarly += 1;
    }

    const studentsList = [...byStudent.values()].map((s) => {
      const attendancePercent = calculateAttendancePercentage({
        ...s,
        excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
      });
      const streak = computeConsecutiveAbsences(s.history);
      return {
        studentId: s.studentId,
        studentName: s.studentName,
        admissionNo: s.admissionNo,
        present: s.present,
        absent: s.absent,
        late: s.late,
        excused: s.excused,
        leftEarly: s.leftEarly,
        attendancePercent,
        currentAbsenceStreak: streak.currentStreak,
      };
    });

    return {
      stream: {
        id: streamRow.id,
        label: `${streamRow.className} · ${streamRow.name}`,
      },
      students: studentsList,
    };
  }

  static async listAlerts(schoolId, { status } = {}) {
    const database = getDatabase();
    const conditions = [eq(attendanceAlerts.schoolId, schoolId)];
    if (status) conditions.push(eq(attendanceAlerts.status, status));

    const rows = await database
      .select({
        alert: attendanceAlerts,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(attendanceAlerts)
      .leftJoin(students, eq(students.id, attendanceAlerts.studentId))
      .leftJoin(streams, eq(streams.id, attendanceAlerts.streamId))
      .leftJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(and(...conditions))
      .orderBy(desc(attendanceAlerts.date), desc(attendanceAlerts.createdAt))
      .limit(150);

    return rows.map((r) => ({
      ...r.alert,
      studentName: r.firstName ? fullNameOf(r) : null,
      streamLabel:
        r.className && r.streamName ? `${r.className} · ${r.streamName}` : null,
    }));
  }

  static async updateAlertStatus(schoolId, actor, alertId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(attendanceAlerts)
      .where(
        and(
          eq(attendanceAlerts.schoolId, schoolId),
          eq(attendanceAlerts.id, alertId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Attendance alert not found.");

    const now = new Date();
    const [updated] = await database
      .update(attendanceAlerts)
      .set({
        status: input.status,
        ...(input.status === "ACKNOWLEDGED"
          ? { acknowledgedById: actor.id, acknowledgedAt: now }
          : {}),
        ...(input.status === "RESOLVED"
          ? {
              acknowledgedById: existing.acknowledgedById || actor.id,
              acknowledgedAt: existing.acknowledgedAt || now,
              resolvedAt: now,
            }
          : {}),
      })
      .where(eq(attendanceAlerts.id, alertId))
      .returning();

    return updated;
  }

  static async runFollowUpAlerts(schoolId, actor = null, { date } = {}) {
    const database = getDatabase();
    const targetDate = normalizeAttendanceDate(date);
    const policy = await ensureDefaultPolicy(database, schoolId);

    const [closures, schoolTerms] = await Promise.all([
      database
        .select()
        .from(schoolClosures)
        .where(eq(schoolClosures.schoolId, schoolId)),
      database.select().from(terms).where(eq(terms.schoolId, schoolId)),
    ]);

    const calendarCheck = isSchoolNonInstructionalDay({
      dateIso: targetDate,
      closures,
      terms: schoolTerms,
    });

    const streamRows = await database
      .select({
        id: streams.id,
        name: streams.name,
        className: classLevels.name,
      })
      .from(streams)
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(eq(streams.schoolId, schoolId));

    const dailySessions = await database
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.schoolId, schoolId),
          eq(attendanceSessions.date, targetDate),
          eq(attendanceSessions.type, "DAILY"),
        ),
      );

    const submittedStreamIds = new Set(
      dailySessions
        .filter((s) => s.status === "SUBMITTED" || s.status === "LOCKED")
        .map((s) => s.streamId),
    );

    const termForDate = await resolveTermForDate(database, schoolId, targetDate);
    const recordConditions = [
      eq(attendanceRecords.schoolId, schoolId),
      eq(attendanceSessions.type, "DAILY"),
      lte(attendanceRecords.date, targetDate),
    ];
    if (termForDate) {
      recordConditions.push(gte(attendanceRecords.date, termForDate.startDate));
    }

    const recordRows = await database
      .select({
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        streamId: attendanceSessions.streamId,
        date: attendanceRecords.date,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .where(
        and(
          ...recordConditions,
          eq(students.lifecycleStatus, "ACTIVE"),
          eq(students.isSuspended, false),
        ),
      )
      .orderBy(asc(attendanceRecords.date));

    const byStudent = new Map();
    for (const r of recordRows) {
      if (!byStudent.has(r.studentId)) {
        byStudent.set(r.studentId, {
          studentId: r.studentId,
          studentName: fullNameOf(r),
          streamId: r.streamId,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
          history: [],
        });
      }
      const s = byStudent.get(r.studentId);
      s.streamId = r.streamId;
      s.history.push({ date: r.date, status: r.status });
      if (r.status !== "UNMARKED" && r.status !== "NOT_ENROLLED") {
        s.totalMarked += 1;
      }
      if (r.status === "PRESENT") s.present += 1;
      else if (r.status === "ABSENT") s.absent += 1;
      else if (r.status === "LATE") s.late += 1;
      else if (r.status === "EXCUSED") s.excused += 1;
      else if (r.status === "LEFT_EARLY") s.leftEarly += 1;
    }

    const studentSummaries = [...byStudent.values()].map((s) => ({
      ...s,
      attendancePercent: calculateAttendancePercentage({
        ...s,
        excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
      }),
      currentAbsenceStreak: computeConsecutiveAbsences(s.history).currentStreak,
    }));

    const candidates = evaluateAttendanceAlerts({
      streams: calendarCheck.nonInstructional
        ? []
        : streamRows.map((s) => ({
            ...s,
            label: `${s.className} · ${s.name}`,
          })),
      submittedOrLockedStreamIds: submittedStreamIds,
      studentSummaries,
      policy,
      dateIso: targetDate,
    });

    const existingAlerts = await database
      .select()
      .from(attendanceAlerts)
      .where(
        and(
          eq(attendanceAlerts.schoolId, schoolId),
          eq(attendanceAlerts.date, targetDate),
        ),
      );

    const existingKeys = new Set(
      existingAlerts.map(
        (a) => `${a.type}:${a.studentId || ""}:${a.streamId || ""}`,
      ),
    );

    const inserted = [];
    for (const candidate of candidates) {
      const key = `${candidate.type}:${candidate.studentId || ""}:${candidate.streamId || ""}`;
      if (existingKeys.has(key)) continue;
      const [created] = await database
        .insert(attendanceAlerts)
        .values({
          id: randomUUID(),
          schoolId,
          ...candidate,
          status: "OPEN",
        })
        .returning();
      inserted.push(created);
    }

    if (inserted.length > 0 && actor) {
      await recordAudit({
        action: "GENERATE_ALERTS",
        actorId: actor.id,
        schoolId,
        entityType: "ATTENDANCE_ALERT",
        entityId: targetDate,
        metadata: { generatedCount: inserted.length, date: targetDate },
      });
    }

    // Dispatch parent notices for newly raised chronic/consecutive alerts
    const studentAlerts = inserted.filter((a) => a.studentId);
    if (studentAlerts.length > 0) {
      const studentIds = [...new Set(studentAlerts.map((a) => a.studentId))];
      const links = await database
        .select({
          studentId: parentStudents.studentId,
          firstName: parents.firstName,
          lastName: parents.lastName,
          email: parents.email,
          phone: parents.phone,
          isPrimaryContact: parentStudents.isPrimaryContact,
        })
        .from(parentStudents)
        .innerJoin(parents, eq(parents.id, parentStudents.parentId))
        .where(
          and(
            eq(parents.schoolId, schoolId),
            inArray(parentStudents.studentId, studentIds),
          ),
        );

      for (const alert of studentAlerts) {
        const primary =
          links.find((l) => l.studentId === alert.studentId && l.isPrimaryContact) ||
          links.find((l) => l.studentId === alert.studentId);
        if (!primary) continue;
        const recipientName = `${primary.firstName} ${primary.lastName}`.trim();
        const studentName =
          studentSummaries.find((s) => s.studentId === alert.studentId)?.studentName ||
          "Student";
        if (primary.email) {
          void sendAttendanceAlertEmail({
            to: primary.email,
            recipientName,
            studentName,
            alertType: alert.type,
            message: alert.message,
            date: targetDate,
          });
        }
        if (primary.phone) {
          void sendAttendanceAlertSms({
            to: primary.phone,
            recipientName,
            studentName,
            alertType: alert.type,
            message: alert.message,
            date: targetDate,
          });
        }
      }
    }

    return {
      date: targetDate,
      nonInstructionalDay: calendarCheck.nonInstructional,
      nonInstructionalReason: calendarCheck.reason,
      generatedCount: inserted.length,
      alerts: await this.listAlerts(schoolId),
    };
  }

  static async getAttendanceReport(
    schoolId,
    { termId, streamId, fromDate, toDate, format } = {},
  ) {
    const database = getDatabase();
    const policy = await ensureDefaultPolicy(database, schoolId);
    const conditions = [
      eq(attendanceRecords.schoolId, schoolId),
      eq(attendanceSessions.type, "DAILY"),
      sql`${attendanceRecords.status} <> 'UNMARKED'`,
    ];
    if (termId) conditions.push(eq(attendanceSessions.termId, termId));
    if (streamId) conditions.push(eq(attendanceSessions.streamId, streamId));
    if (fromDate) conditions.push(gte(attendanceRecords.date, normalizeAttendanceDate(fromDate)));
    if (toDate) conditions.push(lte(attendanceRecords.date, normalizeAttendanceDate(toDate)));

    const rows = await database
      .select({
        date: attendanceRecords.date,
        status: attendanceRecords.status,
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
        streamId: streams.id,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(attendanceRecords)
      .innerJoin(
        attendanceSessions,
        eq(attendanceSessions.id, attendanceRecords.sessionId),
      )
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .innerJoin(streams, eq(streams.id, attendanceSessions.streamId))
      .innerJoin(classLevels, eq(classLevels.id, attendanceSessions.classLevelId))
      .where(and(...conditions))
      .orderBy(desc(attendanceRecords.date), asc(classLevels.sortOrder));

    const byStream = new Map();
    const byStudent = new Map();
    const byDate = new Map();

    for (const r of rows) {
      const streamLabel = `${r.className} · ${r.streamName}`;
      if (!byStream.has(r.streamId)) {
        byStream.set(r.streamId, {
          streamId: r.streamId,
          streamLabel,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
        });
      }
      const st = byStream.get(r.streamId);
      st.totalMarked += 1;

      if (!byStudent.has(r.studentId)) {
        byStudent.set(r.studentId, {
          studentId: r.studentId,
          studentName: fullNameOf(r),
          admissionNo: r.admissionNo || "",
          streamLabel,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
        });
      }
      const stu = byStudent.get(r.studentId);
      stu.totalMarked += 1;

      if (!byDate.has(r.date)) {
        byDate.set(r.date, {
          date: r.date,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
        });
      }
      const d = byDate.get(r.date);
      d.totalMarked += 1;

      if (r.status === "PRESENT") {
        st.present += 1;
        stu.present += 1;
        d.present += 1;
      } else if (r.status === "ABSENT") {
        st.absent += 1;
        stu.absent += 1;
        d.absent += 1;
      } else if (r.status === "LATE") {
        st.late += 1;
        stu.late += 1;
        d.late += 1;
      } else if (r.status === "EXCUSED") {
        st.excused += 1;
        stu.excused += 1;
        d.excused += 1;
      } else if (r.status === "LEFT_EARLY") {
        st.leftEarly += 1;
        stu.leftEarly += 1;
        d.leftEarly += 1;
      }
    }

    const streamSummaries = [...byStream.values()].map((s) => ({
      ...s,
      attendancePercent: calculateAttendancePercentage({
        ...s,
        excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
      }),
    }));

    const studentSummaries = [...byStudent.values()]
      .map((s) => ({
        ...s,
        attendancePercent: calculateAttendancePercentage({
          ...s,
          excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
        }),
      }))
      .sort((a, b) => a.attendancePercent - b.attendancePercent);

    const dailyTrend = [...byDate.values()]
      .map((d) => ({
        ...d,
        attendancePercent: calculateAttendancePercentage({
          ...d,
          excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
        }),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const totals = streamSummaries.reduce(
      (acc, item) => ({
        present: acc.present + item.present,
        absent: acc.absent + item.absent,
        late: acc.late + item.late,
        excused: acc.excused + item.excused,
        leftEarly: acc.leftEarly + item.leftEarly,
        totalMarked: acc.totalMarked + item.totalMarked,
      }),
      { present: 0, absent: 0, late: 0, excused: 0, leftEarly: 0, totalMarked: 0 },
    );

    const report = {
      policy: {
        minPresentPercent: policy.minPresentPercent,
        chronicAbsenceThreshold: policy.chronicAbsenceThreshold,
        excusedCountsAsPresent: policy.excusedCountsAsPresent,
      },
      totals: {
        ...totals,
        attendancePercent: calculateAttendancePercentage({
          ...totals,
          excusedCountsAsPresent: Boolean(policy.excusedCountsAsPresent),
        }),
      },
      byStream: streamSummaries,
      byStudent: studentSummaries,
      dailyTrend,
    };

    if (format === "csv") {
      const csv = formatAttendanceCsv({
        headers: [
          "Admission No",
          "Student Name",
          "Stream",
          "Present",
          "Late",
          "Excused",
          "Left Early",
          "Absent",
          "Total Marked",
          "Attendance %",
        ],
        rows: studentSummaries.map((s) => [
          s.admissionNo,
          s.studentName,
          s.streamLabel,
          s.present,
          s.late,
          s.excused,
          s.leftEarly,
          s.absent,
          s.totalMarked,
          `${s.attendancePercent}%`,
        ]),
      });
      return { csv, report };
    }

    return report;
  }

  static async getParentOverview(schoolId, actor) {
    const database = getDatabase();
    let children = [];
    if (actor?.role === "PARENT") {
      children = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          lifecycleStatus: students.lifecycleStatus,
        })
        .from(parents)
        .innerJoin(parentStudents, eq(parentStudents.parentId, parents.id))
        .innerJoin(
          students,
          and(
            eq(students.id, parentStudents.studentId),
            eq(students.schoolId, parents.schoolId),
          ),
        )
        .where(
          and(eq(parents.schoolId, schoolId), eq(parents.userId, actor.id)),
        )
        .orderBy(asc(students.firstName));
    } else {
      children = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          lifecycleStatus: students.lifecycleStatus,
        })
        .from(students)
        .where(and(eq(students.schoolId, schoolId), eq(students.isActive, true)))
        .orderBy(asc(students.firstName))
        .limit(50);
    }

    const reasons = await this.listReasons(schoolId);
    return {
      children: children.map((c) => ({
        ...c,
        fullName: fullNameOf(c),
      })),
      reasons,
    };
  }

  static async listParentChildAbsenceRequests(schoolId, actor, studentId) {
    const database = getDatabase();
    await verifyParentOwnsStudent(database, schoolId, actor, studentId);
    return this.listAbsenceRequests(schoolId, actor, { studentId });
  }

  static async getStudentOwnAttendance(schoolId, actor, query = {}) {
    const database = getDatabase();
    const [student] = await database
      .select({ id: students.id })
      .from(students)
      .where(
        and(eq(students.schoolId, schoolId), eq(students.userId, actor.id)),
      )
      .limit(1);
    if (!student) {
      throw new NotFoundError("No student profile is linked to this account.");
    }
    return this.getStudentAttendanceHistory(
      schoolId,
      actor,
      student.id,
      query,
      { isStudentSelf: true },
    );
  }
}
