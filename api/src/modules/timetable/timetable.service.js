import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  academicYears,
  activities,
  activitySessions,
  classLevels,
  enrollments,
  leaveRequests,
  parents,
  parentStudents,
  schools,
  staffAttendanceRecords,
  streams,
  students,
  subjectAllocations,
  subjects,
  teacherAvailabilities,
  teachers,
  teacherSubjects,
  terms,
  timetableChangeLogs,
  timetableEntries,
  timetablePeriods,
  timetableRooms,
  timetableSettings,
  timetableSubstitutions,
  timetableVersions,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import {
  sendSubstitutionAssignedEmail,
  sendTimetableChangeEmail,
  sendTimetablePublishedEmail,
} from "../../shared/email.js";
import {
  sendSubstitutionAssignedSms,
  sendTimetableChangeSms,
  sendTimetablePublishedSms,
} from "../../shared/sms.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  buildPrintableTimetableHtml,
  evaluatePlacementConflicts,
  findNextConsecutiveLessonPeriod,
  formatTimetableCsv,
  getWeekdayFromIsoDate,
  normalizeTimeString,
  rankCoverCandidates,
  validateTimetableVersion,
  WEEKDAYS,
} from "./timetable.logic.js";

const ADMIN_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "BRANCH_ADMIN",
  "MANAGER",
]);

const DEFAULT_PERIODS = [
  { name: "Period 1", startTime: "08:00:00", endTime: "08:40:00", type: "LESSON", sortOrder: 1 },
  { name: "Period 2", startTime: "08:40:00", endTime: "09:20:00", type: "LESSON", sortOrder: 2 },
  { name: "Period 3", startTime: "09:20:00", endTime: "10:00:00", type: "LESSON", sortOrder: 3 },
  { name: "Morning Break", startTime: "10:00:00", endTime: "10:30:00", type: "BREAK", sortOrder: 4 },
  { name: "Period 4", startTime: "10:30:00", endTime: "11:10:00", type: "LESSON", sortOrder: 5 },
  { name: "Period 5", startTime: "11:10:00", endTime: "11:50:00", type: "LESSON", sortOrder: 6 },
  { name: "Period 6", startTime: "11:50:00", endTime: "12:30:00", type: "LESSON", sortOrder: 7 },
  { name: "Lunch", startTime: "12:30:00", endTime: "13:30:00", type: "LUNCH", sortOrder: 8 },
  { name: "Period 7", startTime: "13:30:00", endTime: "14:10:00", type: "LESSON", sortOrder: 9 },
  { name: "Period 8", startTime: "14:10:00", endTime: "14:50:00", type: "LESSON", sortOrder: 10 },
];

function isAdminRole(role) {
  return ADMIN_ROLES.has(String(role || "").toUpperCase());
}

function fullNameOf(person) {
  return [person?.firstName, person?.middleName, person?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
}

async function ensureDefaultSettings(database, schoolId) {
  const [existing] = await database
    .select()
    .from(timetableSettings)
    .where(eq(timetableSettings.schoolId, schoolId))
    .limit(1);
  if (existing) return existing;

  const [created] = await database
    .insert(timetableSettings)
    .values({
      id: randomUUID(),
      schoolId,
      daysOfWeek: WEEKDAYS.slice(0, 5),
      defaultPeriodsPerDay: 8,
      allowDoublePeriods: true,
      maxConsecutiveLessonsPerTeacher: 3,
      maxLessonsPerTeacherPerDay: 6,
      requireLabForPractical: true,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const [refetched] = await database
    .select()
    .from(timetableSettings)
    .where(eq(timetableSettings.schoolId, schoolId))
    .limit(1);
  return refetched;
}

async function ensureDefaultPeriods(database, schoolId) {
  const existing = await database
    .select()
    .from(timetablePeriods)
    .where(eq(timetablePeriods.schoolId, schoolId))
    .orderBy(asc(timetablePeriods.sortOrder), asc(timetablePeriods.startTime));

  if (existing.length > 0) return existing;

  await database
    .insert(timetablePeriods)
    .values(
      DEFAULT_PERIODS.map((p) => ({
        id: randomUUID(),
        schoolId,
        name: p.name,
        startTime: p.startTime,
        endTime: p.endTime,
        type: p.type,
        sortOrder: p.sortOrder,
        dayOfWeek: null,
        isActive: true,
      })),
    )
    .onConflictDoNothing();

  return database
    .select()
    .from(timetablePeriods)
    .where(eq(timetablePeriods.schoolId, schoolId))
    .orderBy(asc(timetablePeriods.sortOrder), asc(timetablePeriods.startTime));
}

async function getTeacherForUser(database, schoolId, userId) {
  if (!userId) return null;
  const [teacher] = await database
    .select({
      id: teachers.id,
      firstName: teachers.firstName,
      middleName: teachers.middleName,
      lastName: teachers.lastName,
      userId: teachers.userId,
    })
    .from(teachers)
    .where(and(eq(teachers.schoolId, schoolId), eq(teachers.userId, userId)))
    .limit(1);
  return teacher || null;
}

async function loadVersionContext(database, schoolId, versionId) {
  const [version] = await database
    .select()
    .from(timetableVersions)
    .where(
      and(
        eq(timetableVersions.schoolId, schoolId),
        eq(timetableVersions.id, versionId),
      ),
    )
    .limit(1);
  if (!version) {
    throw new NotFoundError("Timetable version not found.");
  }

  const [
    settings,
    periods,
    rooms,
    entryRows,
    allocationRows,
    availabilities,
    subjectRows,
    coCurrRows,
  ] = await Promise.all([
    ensureDefaultSettings(database, schoolId),
    ensureDefaultPeriods(database, schoolId),
    database
      .select()
      .from(timetableRooms)
      .where(eq(timetableRooms.schoolId, schoolId))
      .orderBy(asc(timetableRooms.name)),
    database
      .select({
        entry: timetableEntries,
        periodName: timetablePeriods.name,
        startTime: timetablePeriods.startTime,
        endTime: timetablePeriods.endTime,
        periodType: timetablePeriods.type,
        sortOrder: timetablePeriods.sortOrder,
        className: classLevels.name,
        streamName: streams.name,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        teacherFirstName: teachers.firstName,
        teacherMiddleName: teachers.middleName,
        teacherLastName: teachers.lastName,
        teacherEmail: users.email,
        teacherPhone: users.phone,
        roomName: timetableRooms.name,
        roomCode: timetableRooms.code,
        roomType: timetableRooms.type,
      })
      .from(timetableEntries)
      .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
      .innerJoin(classLevels, eq(classLevels.id, timetableEntries.classLevelId))
      .innerJoin(streams, eq(streams.id, timetableEntries.streamId))
      .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
      .innerJoin(teachers, eq(teachers.id, timetableEntries.teacherId))
      .leftJoin(users, eq(users.id, teachers.userId))
      .leftJoin(timetableRooms, eq(timetableRooms.id, timetableEntries.roomId))
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.versionId, versionId),
        ),
      )
      .orderBy(
        asc(timetableEntries.dayOfWeek),
        asc(timetablePeriods.sortOrder),
        asc(classLevels.sortOrder),
        asc(streams.name),
      ),
    database
      .select({
        allocation: subjectAllocations,
        className: classLevels.name,
        streamName: streams.name,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        teacherFirstName: teachers.firstName,
        teacherMiddleName: teachers.middleName,
        teacherLastName: teachers.lastName,
      })
      .from(subjectAllocations)
      .innerJoin(classLevels, eq(classLevels.id, subjectAllocations.classLevelId))
      .innerJoin(streams, eq(streams.id, subjectAllocations.streamId))
      .innerJoin(subjects, eq(subjects.id, subjectAllocations.subjectId))
      .innerJoin(teachers, eq(teachers.id, subjectAllocations.teacherId))
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.termId, version.termId),
        ),
      ),
    database
      .select()
      .from(teacherAvailabilities)
      .where(
        and(
          eq(teacherAvailabilities.schoolId, schoolId),
          eq(teacherAvailabilities.termId, version.termId),
        ),
      ),
    database
      .select()
      .from(subjects)
      .where(eq(subjects.schoolId, schoolId)),
    database
      .select({
        id: activitySessions.id,
        date: activitySessions.date,
        startTime: activitySessions.startTime,
        endTime: activitySessions.endTime,
        venue: activitySessions.venue,
        activityName: activities.name,
      })
      .from(activitySessions)
      .innerJoin(activities, eq(activities.id, activitySessions.activityId))
      .where(
        and(
          eq(activitySessions.schoolId, schoolId),
          eq(activities.status, "ACTIVE"),
        ),
      ),
  ]);

  const entries = entryRows.map((r) => ({
    ...r.entry,
    periodName: r.periodName,
    startTime: r.startTime,
    endTime: r.endTime,
    periodType: r.periodType,
    sortOrder: r.sortOrder,
    className: r.className,
    streamName: r.streamName,
    streamLabel: `${r.className} · ${r.streamName}`,
    subjectName: r.subjectName,
    subjectCode: r.subjectCode,
    teacherName: fullNameOf({
      firstName: r.teacherFirstName,
      middleName: r.teacherMiddleName,
      lastName: r.teacherLastName,
    }),
    teacherEmail: r.teacherEmail || null,
    teacherPhone: r.teacherPhone || null,
    roomName: r.roomName || null,
    roomCode: r.roomCode || null,
    roomType: r.roomType || null,
  }));

  const allocations = allocationRows.map((r) => ({
    ...r.allocation,
    className: r.className,
    streamName: r.streamName,
    streamLabel: `${r.className} · ${r.streamName}`,
    subjectName: r.subjectName,
    subjectCode: r.subjectCode,
    teacherName: fullNameOf({
      firstName: r.teacherFirstName,
      middleName: r.teacherMiddleName,
      lastName: r.teacherLastName,
    }),
  }));

  return {
    version,
    settings,
    periods,
    rooms,
    entries,
    allocations,
    availabilities,
    subjects: subjectRows,
    coCurricularSessions: coCurrRows,
  };
}

async function logTimetableChange(
  database,
  { schoolId, versionId, entryId = null, action, reason = null, oldValue = null, newValue = null, actorId = null },
) {
  await database.insert(timetableChangeLogs).values({
    id: randomUUID(),
    schoolId,
    versionId,
    entryId,
    action,
    reason,
    oldValue,
    newValue,
    changedById: actorId,
  });
}

async function notifyTeachersOnPublishedChange(
  database,
  { schoolId, version, teacherIds = [], summary, reason },
) {
  const uniqueIds = [...new Set(teacherIds.filter(Boolean))];
  if (version.status !== "PUBLISHED" || uniqueIds.length === 0) return;

  const teacherContacts = await database
    .select({
      id: teachers.id,
      firstName: teachers.firstName,
      middleName: teachers.middleName,
      lastName: teachers.lastName,
      email: users.email,
      phone: users.phone,
    })
    .from(teachers)
    .leftJoin(users, eq(users.id, teachers.userId))
    .where(and(eq(teachers.schoolId, schoolId), inArray(teachers.id, uniqueIds)));

  for (const teacher of teacherContacts) {
    const teacherName = fullNameOf(teacher);
    if (teacher.email) {
      await sendTimetableChangeEmail({
        to: teacher.email,
        teacherName,
        versionName: version.name,
        summary,
        reason,
      });
    }
    if (teacher.phone) {
      await sendTimetableChangeSms({
        to: teacher.phone,
        teacherName,
        versionName: version.name,
        summary,
      });
    }
  }
}

async function resolveDefaultVersionForTerm(database, schoolId, termId = null, versionId = null) {
  if (versionId) {
    const [explicit] = await database
      .select()
      .from(timetableVersions)
      .where(
        and(
          eq(timetableVersions.schoolId, schoolId),
          eq(timetableVersions.id, versionId),
        ),
      )
      .limit(1);
    return explicit || null;
  }

  const conditions = [eq(timetableVersions.schoolId, schoolId)];
  if (termId) conditions.push(eq(timetableVersions.termId, termId));

  const versions = await database
    .select()
    .from(timetableVersions)
    .where(and(...conditions))
    .orderBy(desc(timetableVersions.publishedAt), desc(timetableVersions.updatedAt));

  return (
    versions.find((v) => v.status === "PUBLISHED") ||
    versions.find((v) => v.status === "DRAFT") ||
    versions[0] ||
    null
  );
}

export class TimetableService {
  static async getMeta(schoolId, actor) {
    const database = getDatabase();
    const [
      settings,
      periods,
      rooms,
      termRows,
      yearRows,
      streamRows,
      subjectRows,
      teacherRows,
      teacherSubjectRows,
      teacherProfile,
    ] = await Promise.all([
      ensureDefaultSettings(database, schoolId),
      ensureDefaultPeriods(database, schoolId),
      database
        .select()
        .from(timetableRooms)
        .where(eq(timetableRooms.schoolId, schoolId))
        .orderBy(asc(timetableRooms.name)),
      database
        .select({
          id: terms.id,
          name: terms.name,
          academicYearId: terms.academicYearId,
          startDate: terms.startDate,
          endDate: terms.endDate,
          isCurrent: terms.isCurrent,
        })
        .from(terms)
        .where(eq(terms.schoolId, schoolId))
        .orderBy(desc(terms.isCurrent), desc(terms.startDate)),
      database
        .select({
          id: academicYears.id,
          name: academicYears.name,
          isCurrent: academicYears.isCurrent,
        })
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId))
        .orderBy(desc(academicYears.isCurrent), desc(academicYears.startDate)),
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
          id: subjects.id,
          name: subjects.name,
          code: subjects.code,
          curriculum: subjects.curriculum,
        })
        .from(subjects)
        .where(eq(subjects.schoolId, schoolId))
        .orderBy(asc(subjects.name)),
      database
        .select({
          id: teachers.id,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          employeeNumber: teachers.employeeNumber,
          userId: teachers.userId,
        })
        .from(teachers)
        .where(eq(teachers.schoolId, schoolId))
        .orderBy(asc(teachers.firstName), asc(teachers.lastName)),
      database.select().from(teacherSubjects),
      actor?.role === "TEACHER"
        ? getTeacherForUser(database, schoolId, actor.id)
        : Promise.resolve(null),
    ]);

    const teacherIdsSet = new Set(teacherRows.map((t) => t.id));
    return {
      settings,
      periods,
      rooms,
      terms: termRows,
      academicYears: yearRows,
      streams: streamRows.map((s) => ({
        ...s,
        label: `${s.className} · ${s.name}`,
      })),
      subjects: subjectRows,
      teachers: teacherRows.map((t) => ({
        ...t,
        fullName: fullNameOf(t),
      })),
      teacherSubjects: teacherSubjectRows.filter((ts) =>
        teacherIdsSet.has(ts.teacherId),
      ),
      teacherProfile: teacherProfile
        ? {
            ...teacherProfile,
            fullName: fullNameOf(teacherProfile),
          }
        : null,
    };
  }

  static async getSettings(schoolId) {
    const database = getDatabase();
    return ensureDefaultSettings(database, schoolId);
  }

  static async updateSettings(schoolId, actor, input) {
    const database = getDatabase();
    const existing = await ensureDefaultSettings(database, schoolId);
    const [updated] = await database
      .update(timetableSettings)
      .set({
        daysOfWeek: input.daysOfWeek ?? existing.daysOfWeek,
        defaultPeriodsPerDay:
          input.defaultPeriodsPerDay ?? existing.defaultPeriodsPerDay,
        allowDoublePeriods:
          input.allowDoublePeriods ?? existing.allowDoublePeriods,
        maxConsecutiveLessonsPerTeacher:
          input.maxConsecutiveLessonsPerTeacher ??
          existing.maxConsecutiveLessonsPerTeacher,
        maxLessonsPerTeacherPerDay:
          input.maxLessonsPerTeacherPerDay ??
          existing.maxLessonsPerTeacherPerDay,
        requireLabForPractical:
          input.requireLabForPractical ?? existing.requireLabForPractical,
        updatedById: actor?.id || null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(timetableSettings.schoolId, schoolId),
          eq(timetableSettings.id, existing.id),
        ),
      )
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_SETTINGS_UPDATED",
      entityType: "timetable_settings",
      entityId: updated.id,
      metadata: input,
    });
    return updated;
  }

  static async listPeriods(schoolId) {
    const database = getDatabase();
    return ensureDefaultPeriods(database, schoolId);
  }

  static async createPeriod(schoolId, actor, input) {
    const database = getDatabase();
    const startTime = normalizeTimeString(input.startTime);
    const endTime = normalizeTimeString(input.endTime);
    if (!startTime || !endTime || endTime <= startTime) {
      throw new BadRequestError("End time must be strictly after start time.");
    }

    const [created] = await database
      .insert(timetablePeriods)
      .values({
        id: randomUUID(),
        schoolId,
        name: input.name,
        startTime,
        endTime,
        type: input.type || "LESSON",
        sortOrder: input.sortOrder ?? 1,
        dayOfWeek: input.dayOfWeek || null,
        isActive: input.isActive ?? true,
      })
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_PERIOD_CREATED",
      entityType: "timetable_periods",
      entityId: created.id,
      metadata: { name: created.name, type: created.type },
    });
    return created;
  }

  static async updatePeriod(schoolId, actor, periodId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(timetablePeriods)
      .where(
        and(
          eq(timetablePeriods.schoolId, schoolId),
          eq(timetablePeriods.id, periodId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Period not found.");

    const startTime = input.startTime
      ? normalizeTimeString(input.startTime)
      : existing.startTime;
    const endTime = input.endTime
      ? normalizeTimeString(input.endTime)
      : existing.endTime;
    if (!startTime || !endTime || endTime <= startTime) {
      throw new BadRequestError("End time must be strictly after start time.");
    }

    const [updated] = await database
      .update(timetablePeriods)
      .set({
        name: input.name ?? existing.name,
        startTime,
        endTime,
        type: input.type ?? existing.type,
        sortOrder: input.sortOrder ?? existing.sortOrder,
        dayOfWeek:
          input.dayOfWeek === undefined ? existing.dayOfWeek : input.dayOfWeek,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(timetablePeriods.schoolId, schoolId),
          eq(timetablePeriods.id, periodId),
        ),
      )
      .returning();

    return updated;
  }

  static async deletePeriod(schoolId, actor, periodId) {
    const database = getDatabase();
    const [deleted] = await database
      .delete(timetablePeriods)
      .where(
        and(
          eq(timetablePeriods.schoolId, schoolId),
          eq(timetablePeriods.id, periodId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Period not found.");
    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_PERIOD_DELETED",
      entityType: "timetable_periods",
      entityId: periodId,
    });
    return { deletedId: periodId };
  }

  static async listRooms(schoolId) {
    const database = getDatabase();
    return database
      .select()
      .from(timetableRooms)
      .where(eq(timetableRooms.schoolId, schoolId))
      .orderBy(asc(timetableRooms.type), asc(timetableRooms.name));
  }

  static async createRoom(schoolId, actor, input) {
    const database = getDatabase();
    const [existing] = await database
      .select({ id: timetableRooms.id })
      .from(timetableRooms)
      .where(
        and(
          eq(timetableRooms.schoolId, schoolId),
          sql`upper(btrim(${timetableRooms.name})) = upper(btrim(${input.name}))`,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictError(`A room named "${input.name}" already exists.`);
    }

    const [created] = await database
      .insert(timetableRooms)
      .values({
        id: randomUUID(),
        schoolId,
        branchId: input.branchId || null,
        name: input.name.trim(),
        code: input.code || null,
        type: input.type || "CLASSROOM",
        capacity: input.capacity ?? null,
        notes: input.notes || null,
        isActive: input.isActive ?? true,
      })
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_ROOM_CREATED",
      entityType: "timetable_rooms",
      entityId: created.id,
      metadata: { name: created.name, type: created.type },
    });
    return created;
  }

  static async updateRoom(schoolId, actor, roomId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(timetableRooms)
      .where(
        and(
          eq(timetableRooms.schoolId, schoolId),
          eq(timetableRooms.id, roomId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Room not found.");

    const [updated] = await database
      .update(timetableRooms)
      .set({
        name: input.name?.trim() ?? existing.name,
        code: input.code === undefined ? existing.code : input.code,
        type: input.type ?? existing.type,
        capacity:
          input.capacity === undefined ? existing.capacity : input.capacity,
        branchId:
          input.branchId === undefined ? existing.branchId : input.branchId,
        notes: input.notes === undefined ? existing.notes : input.notes,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(timetableRooms.schoolId, schoolId),
          eq(timetableRooms.id, roomId),
        ),
      )
      .returning();
    return updated;
  }

  static async deleteRoom(schoolId, actor, roomId) {
    const database = getDatabase();
    const [deleted] = await database
      .delete(timetableRooms)
      .where(
        and(
          eq(timetableRooms.schoolId, schoolId),
          eq(timetableRooms.id, roomId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Room not found.");
    return { deletedId: roomId };
  }

  static async listAllocations(
    schoolId,
    { termId = null, streamId = null, teacherId = null, versionId = null } = {},
  ) {
    const database = getDatabase();
    const conditions = [eq(subjectAllocations.schoolId, schoolId)];
    if (termId) conditions.push(eq(subjectAllocations.termId, termId));
    if (streamId) conditions.push(eq(subjectAllocations.streamId, streamId));
    if (teacherId) conditions.push(eq(subjectAllocations.teacherId, teacherId));

    const rows = await database
      .select({
        allocation: subjectAllocations,
        className: classLevels.name,
        streamName: streams.name,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        teacherFirstName: teachers.firstName,
        teacherMiddleName: teachers.middleName,
        teacherLastName: teachers.lastName,
        termName: terms.name,
      })
      .from(subjectAllocations)
      .innerJoin(classLevels, eq(classLevels.id, subjectAllocations.classLevelId))
      .innerJoin(streams, eq(streams.id, subjectAllocations.streamId))
      .innerJoin(subjects, eq(subjects.id, subjectAllocations.subjectId))
      .innerJoin(teachers, eq(teachers.id, subjectAllocations.teacherId))
      .innerJoin(terms, eq(terms.id, subjectAllocations.termId))
      .where(and(...conditions))
      .orderBy(
        asc(classLevels.sortOrder),
        asc(streams.name),
        asc(subjects.name),
      );

    const targetVersion = versionId
      ? await resolveDefaultVersionForTerm(database, schoolId, termId, versionId)
      : termId
        ? await resolveDefaultVersionForTerm(database, schoolId, termId, null)
        : null;

    const entryCounts = new Map();
    if (targetVersion) {
      const counts = await database
        .select({
          streamId: timetableEntries.streamId,
          subjectId: timetableEntries.subjectId,
          placedCount: sql`count(*)::int`,
        })
        .from(timetableEntries)
        .where(
          and(
            eq(timetableEntries.schoolId, schoolId),
            eq(timetableEntries.versionId, targetVersion.id),
          ),
        )
        .groupBy(timetableEntries.streamId, timetableEntries.subjectId);
      for (const row of counts) {
        entryCounts.set(`${row.streamId}:${row.subjectId}`, Number(row.placedCount));
      }
    }

    return rows.map((row) => {
      const placedLessons =
        entryCounts.get(
          `${row.allocation.streamId}:${row.allocation.subjectId}`,
        ) || 0;
      const requiredLessons = Number(row.allocation.lessonsPerWeek);
      return {
        ...row.allocation,
        className: row.className,
        streamName: row.streamName,
        streamLabel: `${row.className} · ${row.streamName}`,
        subjectName: row.subjectName,
        subjectCode: row.subjectCode,
        termName: row.termName,
        teacherName: fullNameOf({
          firstName: row.teacherFirstName,
          middleName: row.teacherMiddleName,
          lastName: row.teacherLastName,
        }),
        placedLessons,
        remainingLessons: Math.max(0, requiredLessons - placedLessons),
        versionId: targetVersion?.id || null,
      };
    });
  }

  static async createAllocation(schoolId, actor, input) {
    const database = getDatabase();
    const [[streamRow], [termRow], [subjectRow], [teacherRow]] =
      await Promise.all([
        database
          .select()
          .from(streams)
          .where(and(eq(streams.schoolId, schoolId), eq(streams.id, input.streamId)))
          .limit(1),
        database
          .select()
          .from(terms)
          .where(and(eq(terms.schoolId, schoolId), eq(terms.id, input.termId)))
          .limit(1),
        database
          .select()
          .from(subjects)
          .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, input.subjectId)))
          .limit(1),
        database
          .select()
          .from(teachers)
          .where(and(eq(teachers.schoolId, schoolId), eq(teachers.id, input.teacherId)))
          .limit(1),
      ]);

    if (!streamRow) throw new NotFoundError("Stream not found.");
    if (!termRow) throw new NotFoundError("Term not found.");
    if (!subjectRow) throw new NotFoundError("Subject not found.");
    if (!teacherRow) throw new NotFoundError("Teacher not found.");

    const [existing] = await database
      .select()
      .from(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.termId, input.termId),
          eq(subjectAllocations.streamId, input.streamId),
          eq(subjectAllocations.subjectId, input.subjectId),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await database
        .update(subjectAllocations)
        .set({
          teacherId: input.teacherId,
          lessonsPerWeek: input.lessonsPerWeek,
          requiresDouble: input.requiresDouble ?? existing.requiresDouble,
          preferredRoomType:
            input.preferredRoomType === undefined
              ? existing.preferredRoomType
              : input.preferredRoomType,
          notes: input.notes === undefined ? existing.notes : input.notes,
          updatedAt: new Date(),
        })
        .where(eq(subjectAllocations.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await database
      .insert(subjectAllocations)
      .values({
        id: randomUUID(),
        schoolId,
        academicYearId: input.academicYearId || termRow.academicYearId || null,
        termId: input.termId,
        classLevelId: streamRow.classLevelId,
        streamId: streamRow.id,
        subjectId: subjectRow.id,
        teacherId: teacherRow.id,
        lessonsPerWeek: input.lessonsPerWeek,
        requiresDouble: input.requiresDouble ?? false,
        preferredRoomType: input.preferredRoomType || null,
        notes: input.notes || null,
      })
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_ALLOCATION_CREATED",
      entityType: "subject_allocations",
      entityId: created.id,
      metadata: {
        streamId: created.streamId,
        subjectId: created.subjectId,
        teacherId: created.teacherId,
        lessonsPerWeek: created.lessonsPerWeek,
      },
    });
    return created;
  }

  static async updateAllocation(schoolId, actor, allocationId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.id, allocationId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Subject allocation not found.");

    const [updated] = await database
      .update(subjectAllocations)
      .set({
        teacherId: input.teacherId ?? existing.teacherId,
        lessonsPerWeek: input.lessonsPerWeek ?? existing.lessonsPerWeek,
        requiresDouble: input.requiresDouble ?? existing.requiresDouble,
        preferredRoomType:
          input.preferredRoomType === undefined
            ? existing.preferredRoomType
            : input.preferredRoomType,
        notes: input.notes === undefined ? existing.notes : input.notes,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.id, allocationId),
        ),
      )
      .returning();
    return updated;
  }

  static async deleteAllocation(schoolId, actor, allocationId) {
    const database = getDatabase();
    const [deleted] = await database
      .delete(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.id, allocationId),
        ),
      )
      .returning();
    if (!deleted) throw new NotFoundError("Subject allocation not found.");
    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_ALLOCATION_DELETED",
      entityType: "subject_allocations",
      entityId: allocationId,
    });
    return { deletedId: allocationId };
  }

  static async copyAllocationsFromTerm(schoolId, actor, input) {
    const database = getDatabase();
    if (input.sourceTermId === input.targetTermId) {
      throw new BadRequestError("Source term and target term must be different.");
    }

    const [targetTerm] = await database
      .select()
      .from(terms)
      .where(and(eq(terms.schoolId, schoolId), eq(terms.id, input.targetTermId)))
      .limit(1);
    if (!targetTerm) throw new NotFoundError("Target term not found.");

    const sourceRows = await database
      .select()
      .from(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.termId, input.sourceTermId),
        ),
      );
    if (sourceRows.length === 0) {
      throw new NotFoundError("No allocations found in the source term.");
    }

    const existingTarget = await database
      .select()
      .from(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.schoolId, schoolId),
          eq(subjectAllocations.termId, input.targetTermId),
        ),
      );
    const existingKeys = new Set(
      existingTarget.map((r) => `${r.streamId}:${r.subjectId}`),
    );

    let createdCount = 0;
    let skippedCount = 0;
    for (const row of sourceRows) {
      const key = `${row.streamId}:${row.subjectId}`;
      if (existingKeys.has(key) && !input.overwriteExisting) {
        skippedCount += 1;
        continue;
      }
      if (existingKeys.has(key) && input.overwriteExisting) {
        await database
          .update(subjectAllocations)
          .set({
            teacherId: row.teacherId,
            lessonsPerWeek: row.lessonsPerWeek,
            requiresDouble: row.requiresDouble,
            preferredRoomType: row.preferredRoomType,
            notes: row.notes,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(subjectAllocations.schoolId, schoolId),
              eq(subjectAllocations.termId, input.targetTermId),
              eq(subjectAllocations.streamId, row.streamId),
              eq(subjectAllocations.subjectId, row.subjectId),
            ),
          );
        createdCount += 1;
      } else {
        await database.insert(subjectAllocations).values({
          id: randomUUID(),
          schoolId,
          academicYearId: targetTerm.academicYearId,
          termId: input.targetTermId,
          classLevelId: row.classLevelId,
          streamId: row.streamId,
          subjectId: row.subjectId,
          teacherId: row.teacherId,
          lessonsPerWeek: row.lessonsPerWeek,
          requiresDouble: row.requiresDouble,
          preferredRoomType: row.preferredRoomType,
          notes: row.notes,
        });
        createdCount += 1;
      }
    }

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_ALLOCATIONS_COPIED",
      entityType: "subject_allocations",
      entityId: input.targetTermId,
      metadata: {
        sourceTermId: input.sourceTermId,
        targetTermId: input.targetTermId,
        createdCount,
        skippedCount,
      },
    });
    return { createdCount, skippedCount };
  }

  static async bulkCreateAllocations(schoolId, actor, input) {
    const created = [];
    for (const item of input.items) {
      const row = await this.createAllocation(schoolId, actor, {
        ...item,
        termId: input.termId,
      });
      created.push(row);
    }
    return { count: created.length, items: created };
  }

  static async listAvailabilities(
    schoolId,
    actor,
    { termId = null, teacherId = null } = {},
  ) {
    const database = getDatabase();
    let scopedTeacherId = teacherId;
    if (String(actor?.role || "").toUpperCase() === "TEACHER") {
      const teacherRow = await getTeacherForUser(database, schoolId, actor.id);
      if (!teacherRow) return { availabilities: [], approvedLeaves: [] };
      scopedTeacherId = teacherRow.id;
    }

    const conditions = [eq(teacherAvailabilities.schoolId, schoolId)];
    if (termId) conditions.push(eq(teacherAvailabilities.termId, termId));
    if (scopedTeacherId) {
      conditions.push(eq(teacherAvailabilities.teacherId, scopedTeacherId));
    }

    const [rows, leaveRows] = await Promise.all([
      database
        .select({
          item: teacherAvailabilities,
          teacherFirstName: teachers.firstName,
          teacherMiddleName: teachers.middleName,
          teacherLastName: teachers.lastName,
          periodName: timetablePeriods.name,
          startTime: timetablePeriods.startTime,
          endTime: timetablePeriods.endTime,
        })
        .from(teacherAvailabilities)
        .innerJoin(teachers, eq(teachers.id, teacherAvailabilities.teacherId))
        .innerJoin(
          timetablePeriods,
          eq(timetablePeriods.id, teacherAvailabilities.periodId),
        )
        .where(and(...conditions))
        .orderBy(
          asc(teacherAvailabilities.dayOfWeek),
          asc(timetablePeriods.sortOrder),
        ),
      database
        .select({
          id: leaveRequests.id,
          teacherId: leaveRequests.teacherId,
          startDate: leaveRequests.startDate,
          endDate: leaveRequests.endDate,
          reason: leaveRequests.reason,
          teacherFirstName: teachers.firstName,
          teacherLastName: teachers.lastName,
        })
        .from(leaveRequests)
        .innerJoin(teachers, eq(teachers.id, leaveRequests.teacherId))
        .where(
          and(
            eq(leaveRequests.schoolId, schoolId),
            eq(leaveRequests.status, "APPROVED"),
            scopedTeacherId
              ? eq(leaveRequests.teacherId, scopedTeacherId)
              : sql`${leaveRequests.teacherId} IS NOT NULL`,
          ),
        )
        .orderBy(desc(leaveRequests.startDate))
        .limit(50),
    ]);

    return {
      availabilities: rows.map((r) => ({
        ...r.item,
        teacherName: fullNameOf({
          firstName: r.teacherFirstName,
          middleName: r.teacherMiddleName,
          lastName: r.teacherLastName,
        }),
        periodName: r.periodName,
        startTime: r.startTime,
        endTime: r.endTime,
      })),
      approvedLeaves: leaveRows.map((l) => ({
        ...l,
        teacherName: fullNameOf({
          firstName: l.teacherFirstName,
          lastName: l.teacherLastName,
        }),
      })),
    };
  }

  static async upsertAvailability(schoolId, actor, input) {
    const database = getDatabase();
    const role = String(actor?.role || "").toUpperCase();
    const isTeacherOnly = role === "TEACHER";

    let targetTeacherId = input.teacherId;
    if (isTeacherOnly) {
      const teacherRow = await getTeacherForUser(database, schoolId, actor.id);
      if (!teacherRow) {
        throw new ForbiddenError("Teacher profile not linked to this account.");
      }
      if (input.teacherId && input.teacherId !== teacherRow.id) {
        throw new ForbiddenError(
          "Teachers can only submit availability requests for themselves.",
        );
      }
      targetTeacherId = teacherRow.id;
    }

    if (!targetTeacherId) {
      throw new BadRequestError("teacherId is required.");
    }

    const approvalStatus = isTeacherOnly ? "PENDING" : "APPROVED";

    const [existing] = await database
      .select()
      .from(teacherAvailabilities)
      .where(
        and(
          eq(teacherAvailabilities.schoolId, schoolId),
          eq(teacherAvailabilities.teacherId, targetTeacherId),
          eq(teacherAvailabilities.termId, input.termId),
          eq(teacherAvailabilities.dayOfWeek, input.dayOfWeek),
          eq(teacherAvailabilities.periodId, input.periodId),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await database
        .update(teacherAvailabilities)
        .set({
          availability: input.availability,
          reason: input.reason ?? existing.reason,
          approvalStatus,
          requestedById: actor?.id || null,
          reviewedById: isTeacherOnly ? null : actor?.id || null,
          reviewedAt: isTeacherOnly ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(teacherAvailabilities.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await database
      .insert(teacherAvailabilities)
      .values({
        id: randomUUID(),
        schoolId,
        teacherId: targetTeacherId,
        termId: input.termId,
        dayOfWeek: input.dayOfWeek,
        periodId: input.periodId,
        availability: input.availability,
        reason: input.reason || null,
        approvalStatus,
        requestedById: actor?.id || null,
        reviewedById: isTeacherOnly ? null : actor?.id || null,
        reviewedAt: isTeacherOnly ? null : new Date(),
      })
      .returning();

    return created;
  }

  static async reviewAvailability(schoolId, actor, availabilityId, input) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(teacherAvailabilities)
      .where(
        and(
          eq(teacherAvailabilities.schoolId, schoolId),
          eq(teacherAvailabilities.id, availabilityId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Availability request not found.");

    const [updated] = await database
      .update(teacherAvailabilities)
      .set({
        approvalStatus: input.approvalStatus,
        reviewNote: input.reviewNote || null,
        reviewedById: actor?.id || null,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(teacherAvailabilities.id, availabilityId))
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: `TIMETABLE_AVAILABILITY_${input.approvalStatus}`,
      entityType: "teacher_availabilities",
      entityId: availabilityId,
    });
    return updated;
  }

  static async listVersions(schoolId, { termId = null } = {}) {
    const database = getDatabase();
    const conditions = [eq(timetableVersions.schoolId, schoolId)];
    if (termId) conditions.push(eq(timetableVersions.termId, termId));

    const rows = await database
      .select({
        version: timetableVersions,
        termName: terms.name,
        publishedByName: users.fullName,
      })
      .from(timetableVersions)
      .innerJoin(terms, eq(terms.id, timetableVersions.termId))
      .leftJoin(users, eq(users.id, timetableVersions.publishedById))
      .where(and(...conditions))
      .orderBy(desc(timetableVersions.createdAt));

    const versionIds = rows.map((r) => r.version.id);
    const counts = versionIds.length
      ? await database
          .select({
            versionId: timetableEntries.versionId,
            entryCount: sql`count(*)::int`,
          })
          .from(timetableEntries)
          .where(
            and(
              eq(timetableEntries.schoolId, schoolId),
              inArray(timetableEntries.versionId, versionIds),
            ),
          )
          .groupBy(timetableEntries.versionId)
      : [];
    const countMap = new Map(counts.map((c) => [c.versionId, Number(c.entryCount)]));

    return rows.map((r) => ({
      ...r.version,
      termName: r.termName,
      publishedByName: r.publishedByName || null,
      entryCount: countMap.get(r.version.id) || 0,
    }));
  }

  static async createVersion(schoolId, actor, input) {
    const database = getDatabase();
    const [termRow] = await database
      .select()
      .from(terms)
      .where(and(eq(terms.schoolId, schoolId), eq(terms.id, input.termId)))
      .limit(1);
    if (!termRow) throw new NotFoundError("Term not found.");

    const existing = await database
      .select({ versionNumber: timetableVersions.versionNumber })
      .from(timetableVersions)
      .where(
        and(
          eq(timetableVersions.schoolId, schoolId),
          eq(timetableVersions.termId, input.termId),
        ),
      );
    const nextNum =
      existing.reduce(
        (max, r) => Math.max(max, Number(r.versionNumber ?? 0)),
        0,
      ) + 1;

    const [created] = await database
      .insert(timetableVersions)
      .values({
        id: randomUUID(),
        schoolId,
        academicYearId: input.academicYearId || termRow.academicYearId || null,
        termId: input.termId,
        name: input.name.trim(),
        versionNumber: nextNum,
        status: "DRAFT",
        notes: input.notes || null,
        createdById: actor?.id || null,
      })
      .returning();

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_VERSION_CREATED",
      entityType: "timetable_versions",
      entityId: created.id,
      metadata: { name: created.name, termId: created.termId },
    });
    return created;
  }

  static async cloneVersion(schoolId, actor, versionId, input = {}) {
    const database = getDatabase();
    const [source] = await database
      .select()
      .from(timetableVersions)
      .where(
        and(
          eq(timetableVersions.schoolId, schoolId),
          eq(timetableVersions.id, versionId),
        ),
      )
      .limit(1);
    if (!source) throw new NotFoundError("Source timetable version not found.");

    const targetTermId = input.targetTermId || source.termId;
    const [termRow] = await database
      .select()
      .from(terms)
      .where(and(eq(terms.schoolId, schoolId), eq(terms.id, targetTermId)))
      .limit(1);
    if (!termRow) throw new NotFoundError("Target term not found.");

    const existingVersions = await database
      .select({ versionNumber: timetableVersions.versionNumber })
      .from(timetableVersions)
      .where(
        and(
          eq(timetableVersions.schoolId, schoolId),
          eq(timetableVersions.termId, targetTermId),
        ),
      );
    const nextNum =
      existingVersions.reduce(
        (max, r) => Math.max(max, Number(r.versionNumber ?? 0)),
        0,
      ) + 1;

    const clonedName =
      input.name?.trim() || `${source.name} (Draft v${nextNum})`;

    const [cloned] = await database
      .insert(timetableVersions)
      .values({
        id: randomUUID(),
        schoolId,
        academicYearId: termRow.academicYearId || source.academicYearId,
        termId: targetTermId,
        name: clonedName,
        versionNumber: nextNum,
        status: "DRAFT",
        clonedFromId: source.id,
        notes: input.notes || source.notes || null,
        createdById: actor?.id || null,
      })
      .returning();

    const sourceEntries = await database
      .select()
      .from(timetableEntries)
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.versionId, source.id),
        ),
      );

    if (sourceEntries.length > 0) {
      const doubleMap = new Map();
      await database.insert(timetableEntries).values(
        sourceEntries.map((entry) => {
          let newDoubleGroupId = null;
          if (entry.doubleGroupId) {
            if (!doubleMap.has(entry.doubleGroupId)) {
              doubleMap.set(entry.doubleGroupId, randomUUID());
            }
            newDoubleGroupId = doubleMap.get(entry.doubleGroupId);
          }
          return {
            id: randomUUID(),
            schoolId,
            versionId: cloned.id,
            allocationId: entry.allocationId,
            dayOfWeek: entry.dayOfWeek,
            periodId: entry.periodId,
            classLevelId: entry.classLevelId,
            streamId: entry.streamId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            roomId: entry.roomId,
            isDouble: entry.isDouble,
            doubleGroupId: newDoubleGroupId,
            lockedByAdmin: entry.lockedByAdmin,
            notes: entry.notes,
          };
        }),
      );
    }

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_VERSION_CLONED",
      entityType: "timetable_versions",
      entityId: cloned.id,
      metadata: { sourceVersionId: source.id, entryCount: sourceEntries.length },
    });

    return { ...cloned, entryCount: sourceEntries.length };
  }

  static async archiveVersion(schoolId, actor, versionId) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(timetableVersions)
      .where(
        and(
          eq(timetableVersions.schoolId, schoolId),
          eq(timetableVersions.id, versionId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Timetable version not found.");

    const [updated] = await database
      .update(timetableVersions)
      .set({ status: "ARCHIVED", updatedAt: new Date() })
      .where(eq(timetableVersions.id, versionId))
      .returning();

    await logTimetableChange(database, {
      schoolId,
      versionId,
      action: "ARCHIVED",
      oldValue: { status: existing.status },
      newValue: { status: "ARCHIVED" },
      actorId: actor?.id || null,
    });
    return updated;
  }

  static async listVersionEntries(
    schoolId,
    versionId,
    { streamId = null, teacherId = null, roomId = null, dayOfWeek = null } = {},
  ) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    const filtered = ctx.entries.filter((e) => {
      if (streamId && e.streamId !== streamId) return false;
      if (teacherId && e.teacherId !== teacherId) return false;
      if (roomId && e.roomId !== roomId) return false;
      if (dayOfWeek && e.dayOfWeek !== dayOfWeek) return false;
      return true;
    });

    const validation = validateTimetableVersion(ctx);
    return {
      version: ctx.version,
      entries: filtered,
      validation,
    };
  }

  static async checkPlacement(schoolId, versionId, input) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    return evaluatePlacementConflicts({
      candidate: input,
      entries: ctx.entries,
      settings: ctx.settings,
      periods: ctx.periods,
      rooms: ctx.rooms,
      allocations: ctx.allocations,
      availabilities: ctx.availabilities,
      subjects: ctx.subjects,
      coCurricularSessions: ctx.coCurricularSessions,
      ignoreEntryIds: input.ignoreEntryIds || [],
    });
  }

  static async createEntry(schoolId, actor, versionId, input) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    if (ctx.version.status === "ARCHIVED") {
      throw new BadRequestError("Archived timetable versions are read-only.");
    }
    if (ctx.version.status === "PUBLISHED" && !input.reason?.trim()) {
      throw new BadRequestError(
        "A revision reason is required when adding a lesson to a published timetable.",
      );
    }

    const [streamRow] = await database
      .select()
      .from(streams)
      .where(and(eq(streams.schoolId, schoolId), eq(streams.id, input.streamId)))
      .limit(1);
    if (!streamRow) throw new NotFoundError("Stream not found.");

    const matchedAllocation =
      ctx.allocations.find(
        (a) =>
          a.id === input.allocationId ||
          (a.streamId === input.streamId && a.subjectId === input.subjectId),
      ) || null;

    const check = evaluatePlacementConflicts({
      candidate: {
        ...input,
        allocationId: matchedAllocation?.id || input.allocationId || null,
      },
      entries: ctx.entries,
      settings: ctx.settings,
      periods: ctx.periods,
      rooms: ctx.rooms,
      allocations: ctx.allocations,
      availabilities: ctx.availabilities,
      subjects: ctx.subjects,
      coCurricularSessions: ctx.coCurricularSessions,
    });

    if (check.hasHardConflicts) {
      throw new ConflictError(
        check.hardConflicts.map((c) => c.message).join(" "),
        {
          hardConflicts: check.hardConflicts,
          softWarnings: check.softWarnings,
        },
        { code: "TIMETABLE_CONFLICT" },
      );
    }

    const isDouble = Boolean(input.isDouble && check.secondPeriod);
    const doubleGroupId = isDouble ? randomUUID() : null;
    const periodsToInsert = isDouble
      ? [input.periodId, check.secondPeriod.id]
      : [input.periodId];

    const createdRows = await database
      .insert(timetableEntries)
      .values(
        periodsToInsert.map((periodId) => ({
          id: randomUUID(),
          schoolId,
          versionId,
          allocationId: matchedAllocation?.id || input.allocationId || null,
          dayOfWeek: input.dayOfWeek,
          periodId,
          classLevelId: streamRow.classLevelId,
          streamId: input.streamId,
          subjectId: input.subjectId,
          teacherId: input.teacherId,
          roomId: input.roomId || null,
          isDouble,
          doubleGroupId,
          lockedByAdmin: Boolean(input.lockedByAdmin && isAdminRole(actor?.role)),
          notes: input.notes || null,
        })),
      )
      .returning();

    await logTimetableChange(database, {
      schoolId,
      versionId,
      entryId: createdRows[0].id,
      action: "CREATED",
      reason: input.reason || null,
      newValue: createdRows[0],
      actorId: actor?.id || null,
    });

    await notifyTeachersOnPublishedChange(database, {
      schoolId,
      version: ctx.version,
      teacherIds: [input.teacherId],
      summary: `Lesson added on ${input.dayOfWeek}`,
      reason: input.reason,
    });

    return {
      created: createdRows,
      softWarnings: check.softWarnings,
    };
  }

  static async updateEntry(schoolId, actor, versionId, entryId, input) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    if (ctx.version.status === "ARCHIVED") {
      throw new BadRequestError("Archived timetable versions are read-only.");
    }
    const existing = ctx.entries.find((e) => e.id === entryId);
    if (!existing) throw new NotFoundError("Timetable entry not found.");

    if (existing.lockedByAdmin && !isAdminRole(actor?.role)) {
      throw new ForbiddenError(
        "This lesson slot is locked by administration and cannot be modified.",
      );
    }
    if (ctx.version.status === "PUBLISHED" && !input.reason?.trim()) {
      throw new BadRequestError(
        "A revision reason is required when modifying a published timetable.",
      );
    }

    const nextCandidate = {
      dayOfWeek: input.dayOfWeek ?? existing.dayOfWeek,
      periodId: input.periodId ?? existing.periodId,
      streamId: input.streamId ?? existing.streamId,
      subjectId: input.subjectId ?? existing.subjectId,
      teacherId: input.teacherId ?? existing.teacherId,
      roomId: input.roomId === undefined ? existing.roomId : input.roomId,
      allocationId: existing.allocationId,
      isDouble: false,
    };

    const check = evaluatePlacementConflicts({
      candidate: nextCandidate,
      entries: ctx.entries,
      settings: ctx.settings,
      periods: ctx.periods,
      rooms: ctx.rooms,
      allocations: ctx.allocations,
      availabilities: ctx.availabilities,
      subjects: ctx.subjects,
      coCurricularSessions: ctx.coCurricularSessions,
      ignoreEntryIds: [entryId],
    });

    if (check.hasHardConflicts) {
      throw new ConflictError(
        check.hardConflicts.map((c) => c.message).join(" "),
        {
          hardConflicts: check.hardConflicts,
          softWarnings: check.softWarnings,
        },
        { code: "TIMETABLE_CONFLICT" },
      );
    }

    const [updated] = await database
      .update(timetableEntries)
      .set({
        dayOfWeek: nextCandidate.dayOfWeek,
        periodId: nextCandidate.periodId,
        streamId: nextCandidate.streamId,
        subjectId: nextCandidate.subjectId,
        teacherId: nextCandidate.teacherId,
        roomId: nextCandidate.roomId,
        lockedByAdmin:
          input.lockedByAdmin !== undefined && isAdminRole(actor?.role)
            ? input.lockedByAdmin
            : existing.lockedByAdmin,
        notes: input.notes === undefined ? existing.notes : input.notes,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.versionId, versionId),
          eq(timetableEntries.id, entryId),
        ),
      )
      .returning();

    const moved =
      existing.dayOfWeek !== updated.dayOfWeek ||
      existing.periodId !== updated.periodId;

    await logTimetableChange(database, {
      schoolId,
      versionId,
      entryId,
      action: moved ? "MOVED" : "UPDATED",
      reason: input.reason || null,
      oldValue: {
        dayOfWeek: existing.dayOfWeek,
        periodId: existing.periodId,
        teacherId: existing.teacherId,
        roomId: existing.roomId,
      },
      newValue: {
        dayOfWeek: updated.dayOfWeek,
        periodId: updated.periodId,
        teacherId: updated.teacherId,
        roomId: updated.roomId,
      },
      actorId: actor?.id || null,
    });

    await notifyTeachersOnPublishedChange(database, {
      schoolId,
      version: ctx.version,
      teacherIds: [existing.teacherId, updated.teacherId],
      summary: `${existing.streamLabel} · ${existing.subjectName} updated (${updated.dayOfWeek})`,
      reason: input.reason,
    });

    return {
      entry: updated,
      softWarnings: check.softWarnings,
    };
  }

  static async swapEntries(schoolId, actor, versionId, input) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    if (ctx.version.status === "ARCHIVED") {
      throw new BadRequestError("Archived timetable versions are read-only.");
    }
    if (ctx.version.status === "PUBLISHED" && !input.reason?.trim()) {
      throw new BadRequestError(
        "A revision reason is required when swapping lessons in a published timetable.",
      );
    }

    const source = ctx.entries.find((e) => e.id === input.sourceEntryId);
    const target = ctx.entries.find((e) => e.id === input.targetEntryId);
    if (!source || !target) {
      throw new NotFoundError("Both lessons to swap must exist in this version.");
    }
    if (source.id === target.id) {
      throw new BadRequestError("Select two different lessons to swap.");
    }
    if ((source.lockedByAdmin || target.lockedByAdmin) && !isAdminRole(actor?.role)) {
      throw new ForbiddenError("One of the selected lessons is locked by administration.");
    }

    const sourceNew = {
      ...source,
      dayOfWeek: target.dayOfWeek,
      periodId: target.periodId,
      isDouble: false,
    };
    const targetNew = {
      ...target,
      dayOfWeek: source.dayOfWeek,
      periodId: source.periodId,
      isDouble: false,
    };

    const ignoreIds = [source.id, target.id];
    const [checkA, checkB] = [
      evaluatePlacementConflicts({
        candidate: sourceNew,
        entries: [...ctx.entries.filter((e) => !ignoreIds.includes(e.id)), targetNew],
        settings: ctx.settings,
        periods: ctx.periods,
        rooms: ctx.rooms,
        allocations: ctx.allocations,
        availabilities: ctx.availabilities,
        subjects: ctx.subjects,
        coCurricularSessions: ctx.coCurricularSessions,
      }),
      evaluatePlacementConflicts({
        candidate: targetNew,
        entries: [...ctx.entries.filter((e) => !ignoreIds.includes(e.id)), sourceNew],
        settings: ctx.settings,
        periods: ctx.periods,
        rooms: ctx.rooms,
        allocations: ctx.allocations,
        availabilities: ctx.availabilities,
        subjects: ctx.subjects,
        coCurricularSessions: ctx.coCurricularSessions,
      }),
    ];

    const hardConflicts = [...checkA.hardConflicts, ...checkB.hardConflicts];
    if (hardConflicts.length > 0) {
      throw new ConflictError(
        hardConflicts.map((c) => c.message).join(" "),
        { hardConflicts },
        { code: "TIMETABLE_SWAP_CONFLICT" },
      );
    }

    // Perform conflict-safe two-step update cleanly via delete + reinsert in transaction
    await database.transaction(async (tx) => {
      await tx
        .delete(timetableEntries)
        .where(
          and(
            eq(timetableEntries.schoolId, schoolId),
            eq(timetableEntries.versionId, versionId),
            inArray(timetableEntries.id, [source.id, target.id]),
          ),
        );

      await tx.insert(timetableEntries).values([
        {
          id: source.id,
          schoolId,
          versionId,
          allocationId: source.allocationId,
          dayOfWeek: target.dayOfWeek,
          periodId: target.periodId,
          classLevelId: source.classLevelId,
          streamId: source.streamId,
          subjectId: source.subjectId,
          teacherId: source.teacherId,
          roomId: source.roomId,
          isDouble: false,
          doubleGroupId: null,
          lockedByAdmin: source.lockedByAdmin,
          notes: source.notes,
        },
        {
          id: target.id,
          schoolId,
          versionId,
          allocationId: target.allocationId,
          dayOfWeek: source.dayOfWeek,
          periodId: source.periodId,
          classLevelId: target.classLevelId,
          streamId: target.streamId,
          subjectId: target.subjectId,
          teacherId: target.teacherId,
          roomId: target.roomId,
          isDouble: false,
          doubleGroupId: null,
          lockedByAdmin: target.lockedByAdmin,
          notes: target.notes,
        },
      ]);
    });

    await logTimetableChange(database, {
      schoolId,
      versionId,
      entryId: source.id,
      action: "SWAPPED",
      reason: input.reason || null,
      oldValue: {
        source: { id: source.id, dayOfWeek: source.dayOfWeek, periodId: source.periodId },
        target: { id: target.id, dayOfWeek: target.dayOfWeek, periodId: target.periodId },
      },
      newValue: {
        source: { id: source.id, dayOfWeek: target.dayOfWeek, periodId: target.periodId },
        target: { id: target.id, dayOfWeek: source.dayOfWeek, periodId: source.periodId },
      },
      actorId: actor?.id || null,
    });

    await notifyTeachersOnPublishedChange(database, {
      schoolId,
      version: ctx.version,
      teacherIds: [source.teacherId, target.teacherId],
      summary: `Lessons swapped: ${source.subjectName} (${source.dayOfWeek}) ↔ ${target.subjectName} (${target.dayOfWeek})`,
      reason: input.reason,
    });

    return {
      swapped: [source.id, target.id],
      softWarnings: [...checkA.softWarnings, ...checkB.softWarnings],
    };
  }

  static async toggleLockEntry(schoolId, actor, versionId, entryId, input) {
    if (!isAdminRole(actor?.role)) {
      throw new ForbiddenError("Only administrators or managers can lock/unlock slots.");
    }
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(timetableEntries)
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.versionId, versionId),
          eq(timetableEntries.id, entryId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Timetable entry not found.");

    const [updated] = await database
      .update(timetableEntries)
      .set({ lockedByAdmin: input.lockedByAdmin, updatedAt: new Date() })
      .where(eq(timetableEntries.id, entryId))
      .returning();

    await logTimetableChange(database, {
      schoolId,
      versionId,
      entryId,
      action: input.lockedByAdmin ? "LOCKED" : "UNLOCKED",
      reason: input.reason || null,
      actorId: actor?.id || null,
    });

    return updated;
  }

  static async deleteEntry(schoolId, actor, versionId, entryId, { reason = null } = {}) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    if (ctx.version.status === "ARCHIVED") {
      throw new BadRequestError("Archived timetable versions are read-only.");
    }
    const existing = ctx.entries.find((e) => e.id === entryId);
    if (!existing) throw new NotFoundError("Timetable entry not found.");

    if (existing.lockedByAdmin && !isAdminRole(actor?.role)) {
      throw new ForbiddenError("Locked lessons cannot be deleted by non-admin staff.");
    }
    if (ctx.version.status === "PUBLISHED" && !String(reason || "").trim()) {
      throw new BadRequestError(
        "A revision reason is required when removing a lesson from a published timetable.",
      );
    }

    if (existing.doubleGroupId) {
      await database
        .delete(timetableEntries)
        .where(
          and(
            eq(timetableEntries.schoolId, schoolId),
            eq(timetableEntries.versionId, versionId),
            eq(timetableEntries.doubleGroupId, existing.doubleGroupId),
          ),
        );
    } else {
      await database
        .delete(timetableEntries)
        .where(
          and(
            eq(timetableEntries.schoolId, schoolId),
            eq(timetableEntries.versionId, versionId),
            eq(timetableEntries.id, entryId),
          ),
        );
    }

    await logTimetableChange(database, {
      schoolId,
      versionId,
      entryId,
      action: "DELETED",
      reason,
      oldValue: {
        dayOfWeek: existing.dayOfWeek,
        periodId: existing.periodId,
        streamLabel: existing.streamLabel,
        subjectName: existing.subjectName,
      },
      actorId: actor?.id || null,
    });

    await notifyTeachersOnPublishedChange(database, {
      schoolId,
      version: ctx.version,
      teacherIds: [existing.teacherId],
      summary: `Lesson removed: ${existing.streamLabel} · ${existing.subjectName} (${existing.dayOfWeek})`,
      reason,
    });

    return { deletedId: entryId };
  }

  static async validateVersion(schoolId, versionId) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    return {
      version: ctx.version,
      ...validateTimetableVersion(ctx),
    };
  }

  static async publishVersion(schoolId, actor, versionId, input = {}) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    if (ctx.version.status === "PUBLISHED") {
      return { version: ctx.version, notificationsSent: 0 };
    }

    const report = validateTimetableVersion(ctx);
    if (report.hardConflictCount > 0) {
      throw new ConflictError(
        `Cannot publish timetable while ${report.hardConflictCount} hard conflict(s) remain.`,
        { hardConflicts: report.hardConflicts },
        { code: "TIMETABLE_PUBLISH_CONFLICTS" },
      );
    }

    if (report.unplacedAllocationCount > 0) {
      if (!isAdminRole(actor?.role) || !input.overrideReason?.trim()) {
        throw new BadRequestError(
          `${report.unplacedAllocationCount} allocation(s) still have unplaced lessons. Complete placement or provide an Admin override reason.`,
        );
      }
    }

    const now = new Date();
    const [published] = await database.transaction(async (tx) => {
      await tx
        .update(timetableVersions)
        .set({ status: "ARCHIVED", updatedAt: now })
        .where(
          and(
            eq(timetableVersions.schoolId, schoolId),
            eq(timetableVersions.termId, ctx.version.termId),
            eq(timetableVersions.status, "PUBLISHED"),
          ),
        );

      return tx
        .update(timetableVersions)
        .set({
          status: "PUBLISHED",
          publishedAt: now,
          publishedById: actor?.id || null,
          overrideReason: input.overrideReason?.trim() || null,
          updatedAt: now,
        })
        .where(
          and(
            eq(timetableVersions.schoolId, schoolId),
            eq(timetableVersions.id, versionId),
          ),
        )
        .returning();
    });

    await logTimetableChange(database, {
      schoolId,
      versionId,
      action: "PUBLISHED",
      reason: input.overrideReason || null,
      newValue: {
        status: "PUBLISHED",
        softWarningCount: report.softWarningCount,
        unplacedAllocationCount: report.unplacedAllocationCount,
      },
      actorId: actor?.id || null,
    });

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_PUBLISHED",
      entityType: "timetable_versions",
      entityId: versionId,
      metadata: {
        name: published.name,
        termId: published.termId,
        overrideReason: input.overrideReason || null,
      },
    });

    let notificationsSent = 0;
    if (input.notifyTeachers !== false) {
      const [termRow] = await database
        .select({ name: terms.name })
        .from(terms)
        .where(eq(terms.id, ctx.version.termId))
        .limit(1);

      const teacherMap = new Map();
      for (const entry of ctx.entries) {
        if (!teacherMap.has(entry.teacherId)) {
          teacherMap.set(entry.teacherId, {
            teacherName: entry.teacherName,
            email: entry.teacherEmail,
            phone: entry.teacherPhone,
            count: 0,
          });
        }
        teacherMap.get(entry.teacherId).count += 1;
      }

      for (const info of teacherMap.values()) {
        if (info.email) {
          await sendTimetablePublishedEmail({
            to: info.email,
            teacherName: info.teacherName,
            termName: termRow?.name || "",
            versionName: published.name,
            lessonCount: info.count,
          });
          notificationsSent += 1;
        }
        if (info.phone) {
          await sendTimetablePublishedSms({
            to: info.phone,
            teacherName: info.teacherName,
            termName: termRow?.name || "",
            versionName: published.name,
            lessonCount: info.count,
          });
        }
      }
    }

    return {
      version: published,
      validation: report,
      notificationsSent,
    };
  }

  static async exportVersion(
    schoolId,
    versionId,
    { format = "csv", streamId = null, teacherId = null, roomId = null } = {},
  ) {
    const database = getDatabase();
    const ctx = await loadVersionContext(database, schoolId, versionId);
    const filtered = ctx.entries.filter((e) => {
      if (streamId && e.streamId !== streamId) return false;
      if (teacherId && e.teacherId !== teacherId) return false;
      if (roomId && e.roomId !== roomId) return false;
      return true;
    });

    if (format === "html") {
      const [schoolRow] = await database
        .select({ schoolName: schools.schoolName })
        .from(schools)
        .where(eq(schools.id, schoolId))
        .limit(1);
      return {
        contentType: "text/html; charset=utf-8",
        filename: `timetable-${ctx.version.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`,
        body: buildPrintableTimetableHtml({
          schoolName: schoolRow?.schoolName || "School SMIS",
          title: ctx.version.name,
          subtitle: `Status: ${ctx.version.status}`,
          days: ctx.settings.daysOfWeek || WEEKDAYS.slice(0, 5),
          periods: ctx.periods,
          entries: filtered,
        }),
      };
    }

    return {
      contentType: "text/csv; charset=utf-8",
      filename: `timetable-${ctx.version.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
      body: formatTimetableCsv(filtered),
    };
  }

  static async getEntityView(
    schoolId,
    viewType,
    targetId,
    { termId = null, versionId = null } = {},
  ) {
    const database = getDatabase();
    const version = await resolveDefaultVersionForTerm(
      database,
      schoolId,
      termId,
      versionId,
    );
    const settings = await ensureDefaultSettings(database, schoolId);
    const periods = await ensureDefaultPeriods(database, schoolId);

    if (!version) {
      return {
        version: null,
        settings,
        periods,
        entries: [],
        substitutions: [],
      };
    }

    const ctx = await loadVersionContext(database, schoolId, version.id);
    const entries = ctx.entries.filter((e) => {
      if (viewType === "class") return e.streamId === targetId;
      if (viewType === "teacher") return e.teacherId === targetId;
      if (viewType === "room") return e.roomId === targetId;
      return false;
    });

    let substitutions = [];
    if (viewType === "teacher" && targetId) {
      substitutions = await database
        .select({
          sub: timetableSubstitutions,
          periodName: timetablePeriods.name,
          startTime: timetablePeriods.startTime,
          endTime: timetablePeriods.endTime,
          subjectName: subjects.name,
          className: classLevels.name,
          streamName: streams.name,
          roomName: timetableRooms.name,
        })
        .from(timetableSubstitutions)
        .innerJoin(
          timetableEntries,
          eq(timetableEntries.id, timetableSubstitutions.timetableEntryId),
        )
        .innerJoin(
          timetablePeriods,
          eq(timetablePeriods.id, timetableEntries.periodId),
        )
        .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
        .innerJoin(streams, eq(streams.id, timetableEntries.streamId))
        .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .leftJoin(
          timetableRooms,
          eq(timetableRooms.id, timetableSubstitutions.roomId),
        )
        .where(
          and(
            eq(timetableSubstitutions.schoolId, schoolId),
            eq(timetableSubstitutions.coverTeacherId, targetId),
            eq(timetableSubstitutions.status, "ASSIGNED"),
          ),
        )
        .orderBy(desc(timetableSubstitutions.date))
        .limit(20);
    }

    return {
      version: ctx.version,
      settings: ctx.settings,
      periods: ctx.periods,
      entries,
      substitutions: substitutions.map((s) => ({
        ...s.sub,
        periodName: s.periodName,
        startTime: s.startTime,
        endTime: s.endTime,
        subjectName: s.subjectName,
        streamLabel: `${s.className} · ${s.streamName}`,
        roomName: s.roomName || null,
      })),
    };
  }

  static async getMyTimetable(schoolId, actor, { termId = null } = {}) {
    const database = getDatabase();
    const role = String(actor?.role || "").toUpperCase();

    if (role === "TEACHER") {
      const teacher = await getTeacherForUser(database, schoolId, actor.id);
      if (!teacher) {
        return {
          role: "TEACHER",
          teacher: null,
          version: null,
          settings: await ensureDefaultSettings(database, schoolId),
          periods: await ensureDefaultPeriods(database, schoolId),
          entries: [],
          substitutions: [],
        };
      }
      const view = await this.getEntityView(schoolId, "teacher", teacher.id, {
        termId,
      });
      return {
        role: "TEACHER",
        teacher: { ...teacher, fullName: fullNameOf(teacher) },
        ...view,
      };
    }

    if (role === "STUDENT") {
      const [studentRow] = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
        })
        .from(students)
        .where(and(eq(students.schoolId, schoolId), eq(students.userId, actor.id)))
        .limit(1);

      if (!studentRow) {
        return {
          role: "STUDENT",
          student: null,
          stream: null,
          version: null,
          settings: await ensureDefaultSettings(database, schoolId),
          periods: await ensureDefaultPeriods(database, schoolId),
          entries: [],
        };
      }

      const [activeEnrollment] = await database
        .select({
          streamId: enrollments.streamId,
          termId: enrollments.termId,
          streamName: streams.name,
          className: classLevels.name,
        })
        .from(enrollments)
        .innerJoin(streams, eq(streams.id, enrollments.streamId))
        .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
        .where(
          and(
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.studentId, studentRow.id),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .orderBy(desc(enrollments.enrolledAt))
        .limit(1);

      if (!activeEnrollment) {
        return {
          role: "STUDENT",
          student: { ...studentRow, fullName: fullNameOf(studentRow) },
          stream: null,
          version: null,
          settings: await ensureDefaultSettings(database, schoolId),
          periods: await ensureDefaultPeriods(database, schoolId),
          entries: [],
        };
      }

      const view = await this.getEntityView(
        schoolId,
        "class",
        activeEnrollment.streamId,
        { termId: termId || activeEnrollment.termId },
      );

      // Students only see PUBLISHED versions (never unpublished drafts)
      if (view.version && view.version.status !== "PUBLISHED") {
        view.entries = [];
        view.version = null;
      }

      return {
        role: "STUDENT",
        student: { ...studentRow, fullName: fullNameOf(studentRow) },
        stream: {
          id: activeEnrollment.streamId,
          label: `${activeEnrollment.className} · ${activeEnrollment.streamName}`,
        },
        ...view,
      };
    }

    // Fallback for admins testing /my-timetable
    const versions = await this.listVersions(schoolId, { termId });
    const latest = versions[0] || null;
    if (!latest) {
      return {
        role,
        version: null,
        settings: await ensureDefaultSettings(database, schoolId),
        periods: await ensureDefaultPeriods(database, schoolId),
        entries: [],
      };
    }
    const ctx = await loadVersionContext(database, schoolId, latest.id);
    return {
      role,
      version: ctx.version,
      settings: ctx.settings,
      periods: ctx.periods,
      entries: ctx.entries,
    };
  }

  static async getParentChildTimetable(schoolId, actor, studentId, { termId = null } = {}) {
    const database = getDatabase();
    const role = String(actor?.role || "").toUpperCase();
    const isAdmin = isAdminRole(role);

    let studentRow = null;
    if (!isAdmin) {
      const [link] = await database
        .select({ student: students })
        .from(parents)
        .innerJoin(parentStudents, eq(parentStudents.parentId, parents.id))
        .innerJoin(students, eq(students.id, parentStudents.studentId))
        .where(
          and(
            eq(parents.schoolId, schoolId),
            eq(parents.userId, actor.id),
            eq(students.id, studentId),
          ),
        )
        .limit(1);
      if (!link) {
        throw new ForbiddenError(
          "You can only view timetables for children linked to your account.",
        );
      }
      studentRow = link.student;
    } else {
      const [found] = await database
        .select()
        .from(students)
        .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)))
        .limit(1);
      if (!found) throw new NotFoundError("Student not found.");
      studentRow = found;
    }

    const [activeEnrollment] = await database
      .select({
        streamId: enrollments.streamId,
        termId: enrollments.termId,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(enrollments)
      .innerJoin(streams, eq(streams.id, enrollments.streamId))
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.studentId, studentRow.id),
          eq(enrollments.status, "ACTIVE"),
        ),
      )
      .orderBy(desc(enrollments.enrolledAt))
      .limit(1);

    if (!activeEnrollment) {
      return {
        student: { id: studentRow.id, fullName: fullNameOf(studentRow) },
        stream: null,
        version: null,
        settings: await ensureDefaultSettings(database, schoolId),
        periods: await ensureDefaultPeriods(database, schoolId),
        entries: [],
      };
    }

    const view = await this.getEntityView(
      schoolId,
      "class",
      activeEnrollment.streamId,
      { termId: termId || activeEnrollment.termId },
    );

    if (view.version && view.version.status !== "PUBLISHED") {
      view.entries = [];
      view.version = null;
    }

    return {
      student: { id: studentRow.id, fullName: fullNameOf(studentRow) },
      stream: {
        id: activeEnrollment.streamId,
        label: `${activeEnrollment.className} · ${activeEnrollment.streamName}`,
      },
      ...view,
    };
  }

  static async listSubstitutions(
    schoolId,
    actor,
    { date = null, versionId = null } = {},
  ) {
    const database = getDatabase();
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const weekday = getWeekdayFromIsoDate(targetDate);
    const version = await resolveDefaultVersionForTerm(
      database,
      schoolId,
      null,
      versionId,
    );

    const [
      absentAttendanceRows,
      approvedLeaveRows,
      existingSubRows,
      allSubRows,
      teacherRows,
      teacherSubjectRows,
    ] = await Promise.all([
      database
        .select({
          teacherId: staffAttendanceRecords.teacherId,
          status: staffAttendanceRecords.status,
          note: staffAttendanceRecords.note,
        })
        .from(staffAttendanceRecords)
        .where(
          and(
            eq(staffAttendanceRecords.schoolId, schoolId),
            eq(staffAttendanceRecords.date, targetDate),
            inArray(staffAttendanceRecords.status, ["ABSENT", "ON_LEAVE"]),
          ),
        ),
      database
        .select({
          teacherId: leaveRequests.teacherId,
          reason: leaveRequests.reason,
        })
        .from(leaveRequests)
        .where(
          and(
            eq(leaveRequests.schoolId, schoolId),
            eq(leaveRequests.status, "APPROVED"),
            lte(leaveRequests.startDate, targetDate),
            gte(leaveRequests.endDate, targetDate),
          ),
        ),
      database
        .select()
        .from(timetableSubstitutions)
        .where(
          and(
            eq(timetableSubstitutions.schoolId, schoolId),
            eq(timetableSubstitutions.date, targetDate),
          ),
        ),
      database
        .select({
          coverTeacherId: timetableSubstitutions.coverTeacherId,
          status: timetableSubstitutions.status,
          date: timetableSubstitutions.date,
          periodId: timetableEntries.periodId,
        })
        .from(timetableSubstitutions)
        .innerJoin(
          timetableEntries,
          eq(timetableEntries.id, timetableSubstitutions.timetableEntryId),
        )
        .where(eq(timetableSubstitutions.schoolId, schoolId)),
      database
        .select({
          id: teachers.id,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          employeeNumber: teachers.employeeNumber,
        })
        .from(teachers)
        .where(eq(teachers.schoolId, schoolId)),
      database.select().from(teacherSubjects),
    ]);

    const absentTeacherMap = new Map();
    for (const row of absentAttendanceRows) {
      if (row.teacherId) {
        absentTeacherMap.set(row.teacherId, row.note || row.status);
      }
    }
    for (const row of approvedLeaveRows) {
      if (row.teacherId && !absentTeacherMap.has(row.teacherId)) {
        absentTeacherMap.set(row.teacherId, row.reason || "Approved Leave");
      }
    }
    for (const sub of existingSubRows) {
      if (sub.absentTeacherId && !absentTeacherMap.has(sub.absentTeacherId)) {
        absentTeacherMap.set(sub.absentTeacherId, sub.reason || "Marked absent");
      }
    }

    const formattedTeachers = teacherRows.map((t) => ({
      ...t,
      fullName: fullNameOf(t),
    }));
    const teacherNameMap = new Map(
      formattedTeachers.map((t) => [t.id, t.fullName]),
    );

    if (!version || !weekday || weekday === "SUNDAY") {
      return {
        date: targetDate,
        dayOfWeek: weekday,
        versionId: version?.id || null,
        absentTeachers: [...absentTeacherMap.entries()].map(([id, reason]) => ({
          teacherId: id,
          teacherName: teacherNameMap.get(id) || "Teacher",
          reason,
        })),
        affectedLessons: [],
      };
    }

    const ctx = await loadVersionContext(database, schoolId, version.id);
    const subByEntryId = new Map(
      existingSubRows.map((s) => [s.timetableEntryId, s]),
    );
    const absentIds = [...absentTeacherMap.keys()];

    const affectedEntries = ctx.entries.filter(
      (e) =>
        e.dayOfWeek === weekday &&
        (absentIds.includes(e.teacherId) || subByEntryId.has(e.id)),
    );

    const affectedLessons = affectedEntries.map((entry) => {
      const sub = subByEntryId.get(entry.id) || null;
      const candidates = rankCoverCandidates({
        entry,
        date: targetDate,
        dayOfWeek: weekday,
        entries: ctx.entries,
        substitutions: allSubRows,
        teachers: formattedTeachers,
        teacherSubjects: teacherSubjectRows,
        availabilities: ctx.availabilities,
        absentTeacherIds: absentIds,
      });

      return {
        timetableEntryId: entry.id,
        dayOfWeek: entry.dayOfWeek,
        periodId: entry.periodId,
        periodName: entry.periodName,
        startTime: entry.startTime,
        endTime: entry.endTime,
        streamId: entry.streamId,
        streamLabel: entry.streamLabel,
        subjectId: entry.subjectId,
        subjectName: entry.subjectName,
        absentTeacherId: entry.teacherId,
        absentTeacherName: entry.teacherName,
        absenceReason: absentTeacherMap.get(entry.teacherId) || null,
        roomId: sub?.roomId || entry.roomId || null,
        roomName: entry.roomName || null,
        substitution: sub
          ? {
              ...sub,
              coverTeacherName: sub.coverTeacherId
                ? teacherNameMap.get(sub.coverTeacherId) || null
                : null,
            }
          : null,
        suggestedCovers: candidates.slice(0, 6),
      };
    });

    return {
      date: targetDate,
      dayOfWeek: weekday,
      versionId: version.id,
      absentTeachers: absentIds.map((id) => ({
        teacherId: id,
        teacherName: teacherNameMap.get(id) || "Teacher",
        reason: absentTeacherMap.get(id),
      })),
      affectedLessons,
    };
  }

  static async suggestCovers(schoolId, { timetableEntryId, date }) {
    const database = getDatabase();
    const [entryRow] = await database
      .select()
      .from(timetableEntries)
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.id, timetableEntryId),
        ),
      )
      .limit(1);
    if (!entryRow) throw new NotFoundError("Timetable entry not found.");

    const ctx = await loadVersionContext(database, schoolId, entryRow.versionId);
    const targetEntry = ctx.entries.find((e) => e.id === timetableEntryId);
    const [allSubRows, teacherRows, teacherSubjectRows, absentAttendance] =
      await Promise.all([
        database
          .select({
            coverTeacherId: timetableSubstitutions.coverTeacherId,
            status: timetableSubstitutions.status,
            date: timetableSubstitutions.date,
            periodId: timetableEntries.periodId,
          })
          .from(timetableSubstitutions)
          .innerJoin(
            timetableEntries,
            eq(timetableEntries.id, timetableSubstitutions.timetableEntryId),
          )
          .where(eq(timetableSubstitutions.schoolId, schoolId)),
        database
          .select({
            id: teachers.id,
            firstName: teachers.firstName,
            middleName: teachers.middleName,
            lastName: teachers.lastName,
            employeeNumber: teachers.employeeNumber,
          })
          .from(teachers)
          .where(eq(teachers.schoolId, schoolId)),
        database.select().from(teacherSubjects),
        database
          .select({ teacherId: staffAttendanceRecords.teacherId })
          .from(staffAttendanceRecords)
          .where(
            and(
              eq(staffAttendanceRecords.schoolId, schoolId),
              eq(staffAttendanceRecords.date, date),
              inArray(staffAttendanceRecords.status, ["ABSENT", "ON_LEAVE"]),
            ),
          ),
      ]);

    return rankCoverCandidates({
      entry: targetEntry,
      date,
      dayOfWeek: targetEntry.dayOfWeek,
      entries: ctx.entries,
      substitutions: allSubRows,
      teachers: teacherRows.map((t) => ({ ...t, fullName: fullNameOf(t) })),
      teacherSubjects: teacherSubjectRows,
      availabilities: ctx.availabilities,
      absentTeacherIds: absentAttendance.map((a) => a.teacherId).filter(Boolean),
    });
  }

  static async assignSubstitution(schoolId, actor, input) {
    const database = getDatabase();
    const [entryRow] = await database
      .select({
        entry: timetableEntries,
        periodName: timetablePeriods.name,
        startTime: timetablePeriods.startTime,
        endTime: timetablePeriods.endTime,
        className: classLevels.name,
        streamName: streams.name,
        subjectName: subjects.name,
        absentFirstName: teachers.firstName,
        absentLastName: teachers.lastName,
        roomName: timetableRooms.name,
      })
      .from(timetableEntries)
      .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
      .innerJoin(streams, eq(streams.id, timetableEntries.streamId))
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
      .innerJoin(teachers, eq(teachers.id, timetableEntries.teacherId))
      .leftJoin(timetableRooms, eq(timetableRooms.id, timetableEntries.roomId))
      .where(
        and(
          eq(timetableEntries.schoolId, schoolId),
          eq(timetableEntries.id, input.timetableEntryId),
        ),
      )
      .limit(1);

    if (!entryRow) throw new NotFoundError("Timetable entry not found.");

    const absentTeacherId = input.absentTeacherId || entryRow.entry.teacherId;
    if (input.status === "ASSIGNED" && !input.coverTeacherId) {
      throw new BadRequestError("Select a cover teacher when assigning cover.");
    }
    if (input.coverTeacherId && input.coverTeacherId === absentTeacherId) {
      throw new BadRequestError("Cover teacher cannot be the same as the absent teacher.");
    }

    let coverContact = null;
    if (input.coverTeacherId) {
      const [coverTeacher] = await database
        .select({
          id: teachers.id,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          email: users.email,
          phone: users.phone,
        })
        .from(teachers)
        .leftJoin(users, eq(users.id, teachers.userId))
        .where(
          and(
            eq(teachers.schoolId, schoolId),
            eq(teachers.id, input.coverTeacherId),
          ),
        )
        .limit(1);
      if (!coverTeacher) throw new NotFoundError("Cover teacher not found.");
      coverContact = coverTeacher;

      // Ensure cover teacher is not teaching another class in this exact slot
      const [busyEntry] = await database
        .select({ id: timetableEntries.id })
        .from(timetableEntries)
        .where(
          and(
            eq(timetableEntries.schoolId, schoolId),
            eq(timetableEntries.versionId, entryRow.entry.versionId),
            eq(timetableEntries.dayOfWeek, entryRow.entry.dayOfWeek),
            eq(timetableEntries.periodId, entryRow.entry.periodId),
            eq(timetableEntries.teacherId, input.coverTeacherId),
          ),
        )
        .limit(1);
      if (busyEntry) {
        throw new ConflictError(
          "Selected cover teacher already has a scheduled lesson during this period.",
        );
      }
    }

    const [existing] = await database
      .select()
      .from(timetableSubstitutions)
      .where(
        and(
          eq(timetableSubstitutions.schoolId, schoolId),
          eq(timetableSubstitutions.date, input.date),
          eq(timetableSubstitutions.timetableEntryId, input.timetableEntryId),
        ),
      )
      .limit(1);

    let saved;
    const now = new Date();
    if (existing) {
      const [updated] = await database
        .update(timetableSubstitutions)
        .set({
          absentTeacherId,
          coverTeacherId:
            input.status === "NO_COVER_NEEDED" ? null : input.coverTeacherId || null,
          roomId: input.roomId === undefined ? existing.roomId : input.roomId,
          status: input.status,
          reason: input.reason ?? existing.reason,
          notes: input.notes ?? existing.notes,
          assignedById: actor?.id || null,
          notifiedAt:
            input.status === "ASSIGNED" && input.notifyTeacher !== false
              ? now
              : existing.notifiedAt,
          updatedAt: now,
        })
        .where(eq(timetableSubstitutions.id, existing.id))
        .returning();
      saved = updated;
    } else {
      const [created] = await database
        .insert(timetableSubstitutions)
        .values({
          id: randomUUID(),
          schoolId,
          date: input.date,
          timetableEntryId: input.timetableEntryId,
          absentTeacherId,
          coverTeacherId:
            input.status === "NO_COVER_NEEDED" ? null : input.coverTeacherId || null,
          roomId: input.roomId ?? entryRow.entry.roomId ?? null,
          status: input.status,
          reason: input.reason || null,
          notes: input.notes || null,
          assignedById: actor?.id || null,
          notifiedAt:
            input.status === "ASSIGNED" && input.notifyTeacher !== false
              ? now
              : null,
        })
        .returning();
      saved = created;
    }

    if (
      saved.status === "ASSIGNED" &&
      coverContact &&
      input.notifyTeacher !== false
    ) {
      const streamLabel = `${entryRow.className} · ${entryRow.streamName}`;
      const coverName = fullNameOf(coverContact);
      const absentName = fullNameOf({
        firstName: entryRow.absentFirstName,
        lastName: entryRow.absentLastName,
      });
      const timeRange = `${String(entryRow.startTime).slice(0, 5)}–${String(entryRow.endTime).slice(0, 5)}`;

      if (coverContact.email) {
        await sendSubstitutionAssignedEmail({
          to: coverContact.email,
          coverTeacherName: coverName,
          absentTeacherName: absentName,
          date: input.date,
          periodName: entryRow.periodName,
          timeRange,
          streamLabel,
          subjectName: entryRow.subjectName,
          roomName: entryRow.roomName,
          reason: input.reason,
        });
      }
      if (coverContact.phone) {
        await sendSubstitutionAssignedSms({
          to: coverContact.phone,
          coverTeacherName: coverName,
          date: input.date,
          periodName: entryRow.periodName,
          streamLabel,
          subjectName: entryRow.subjectName,
          roomName: entryRow.roomName,
        });
      }
    }

    await recordAudit({
      schoolId,
      actorId: actor?.id || null,
      action: "TIMETABLE_SUBSTITUTION_UPDATED",
      entityType: "timetable_substitutions",
      entityId: saved.id,
      metadata: {
        date: saved.date,
        status: saved.status,
        coverTeacherId: saved.coverTeacherId,
      },
    });

    return saved;
  }

  static async listChangeLogs(schoolId, { versionId = null, limit = 50 } = {}) {
    const database = getDatabase();
    const conditions = [eq(timetableChangeLogs.schoolId, schoolId)];
    if (versionId) conditions.push(eq(timetableChangeLogs.versionId, versionId));

    const rows = await database
      .select({
        log: timetableChangeLogs,
        versionName: timetableVersions.name,
        changedByName: users.fullName,
      })
      .from(timetableChangeLogs)
      .innerJoin(
        timetableVersions,
        eq(timetableVersions.id, timetableChangeLogs.versionId),
      )
      .leftJoin(users, eq(users.id, timetableChangeLogs.changedById))
      .where(and(...conditions))
      .orderBy(desc(timetableChangeLogs.changedAt))
      .limit(Math.min(200, Number(limit) || 50));

    return rows.map((r) => ({
      ...r.log,
      versionName: r.versionName,
      changedByName: r.changedByName || "System",
    }));
  }

  static async getReports(
    schoolId,
    { termId = null, versionId = null } = {},
  ) {
    const database = getDatabase();
    const version = await resolveDefaultVersionForTerm(
      database,
      schoolId,
      termId,
      versionId,
    );
    const settings = await ensureDefaultSettings(database, schoolId);
    const periods = await ensureDefaultPeriods(database, schoolId);
    const rooms = await this.listRooms(schoolId);
    const activeLessonPeriodsCount =
      periods.filter((p) => !p.dayOfWeek && p.type === "LESSON" && p.isActive)
        .length * (settings.daysOfWeek?.length || 5);

    const ctx = version ? await loadVersionContext(database, schoolId, version.id) : null;
    const entries = ctx?.entries || [];
    const validation = ctx ? validateTimetableVersion(ctx) : null;

    // 1. Teacher loads
    const teacherRows = await database
      .select({
        id: teachers.id,
        firstName: teachers.firstName,
        middleName: teachers.middleName,
        lastName: teachers.lastName,
        employeeNumber: teachers.employeeNumber,
      })
      .from(teachers)
      .where(eq(teachers.schoolId, schoolId))
      .orderBy(asc(teachers.firstName), asc(teachers.lastName));

    const subRows = await database
      .select()
      .from(timetableSubstitutions)
      .where(eq(timetableSubstitutions.schoolId, schoolId));

    const teacherLoads = teacherRows.map((t) => {
      const teacherEntries = entries.filter((e) => e.teacherId === t.id);
      const byDay = {};
      for (const day of settings.daysOfWeek || WEEKDAYS.slice(0, 5)) {
        byDay[day] = teacherEntries.filter((e) => e.dayOfWeek === day).length;
      }
      const assignedCovers = subRows.filter(
        (s) => s.coverTeacherId === t.id && s.status === "ASSIGNED",
      ).length;
      const absentCount = subRows.filter((s) => s.absentTeacherId === t.id).length;
      return {
        teacherId: t.id,
        teacherName: fullNameOf(t),
        employeeNumber: t.employeeNumber,
        weeklyLessons: teacherEntries.length,
        byDay,
        assignedCovers,
        absentLessonsRecorded: absentCount,
        exceedsMaxDaily: Object.values(byDay).some(
          (count) => count > Number(settings.maxLessonsPerTeacherPerDay ?? 6),
        ),
      };
    });

    // 2. Room usage
    const roomUtilization = rooms.map((r) => {
      const bookedSlots = entries.filter((e) => e.roomId === r.id).length;
      const utilizationPercent =
        activeLessonPeriodsCount > 0
          ? Math.round((bookedSlots / activeLessonPeriodsCount) * 1000) / 10
          : 0;
      return {
        roomId: r.id,
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        bookedSlots,
        totalAvailableSlots: activeLessonPeriodsCount,
        utilizationPercent,
      };
    });

    return {
      version: version || null,
      summary: {
        totalScheduledLessons: entries.length,
        hardConflictCount: validation?.hardConflictCount ?? 0,
        softWarningCount: validation?.softWarningCount ?? 0,
        unplacedAllocationCount: validation?.unplacedAllocationCount ?? 0,
        totalSubstitutions: subRows.length,
        assignedSubstitutions: subRows.filter((s) => s.status === "ASSIGNED")
          .length,
        pendingSubstitutions: subRows.filter((s) => s.status === "PENDING")
          .length,
      },
      teacherLoads,
      roomUtilization,
      unplacedAllocations: validation?.unplacedAllocations || [],
    };
  }
}
