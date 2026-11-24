import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  attendance,
  classLevels,
  enrollments,
  schoolBranches,
  streams,
  students,
} from "../../db/schema.js";
import { BadRequestError } from "../../shared/errors/AppError.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeAttendanceDate(dateInput) {
  if (!dateInput) {
    return new Date().toISOString().slice(0, 10);
  }
  const normalized = String(dateInput).trim();
  if (!DATE_PATTERN.test(normalized)) {
    throw new BadRequestError("date must be in YYYY-MM-DD format.");
  }
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== normalized
  ) {
    throw new BadRequestError("date must be a valid calendar date.");
  }
  return normalized;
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

export class AttendanceService {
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

    const attendanceWhere = branchFilter
      ? and(
          eq(attendance.schoolId, schoolId),
          eq(attendance.date, targetDate),
          branchFilter,
        )
      : and(
          eq(attendance.schoolId, schoolId),
          eq(attendance.date, targetDate),
        );

    const latestWhere = branchFilter
      ? and(eq(attendance.schoolId, schoolId), branchFilter)
      : eq(attendance.schoolId, schoolId);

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
    const [groupRows, [latestRow], [studentCountRow]] = await Promise.all([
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
        .where(attendanceWhere)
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
        .select({
          latestDate: sql`max(${attendance.date})`,
        })
        .from(attendance)
        .innerJoin(students, eq(students.id, attendance.studentId))
        .where(latestWhere),
      database
        .select({
          activeEnrolledCount: sql`count(*)::int`,
        })
        .from(students)
        .where(activeStudentWhere),
    ]);

    return buildAttendanceSummaryPayload({
      date: targetDate,
      groups: groupRows,
      latestRecordedDate: latestRow?.latestDate ?? null,
      activeEnrolledCount: studentCountRow?.activeEnrolledCount ?? 0,
    });
  }
}
