export function isActiveEligibleStudent(student) {
  return Boolean(
    student &&
      student.isActive === true &&
      student.lifecycleStatus === "ACTIVE" &&
      !student.isSuspended,
  );
}

export function normalizeTimeHHMM(value) {
  return String(value || "").slice(0, 5);
}

export function timesOverlap(startA, endA, startB, endB) {
  const sA = normalizeTimeHHMM(startA);
  const eA = normalizeTimeHHMM(endA);
  const sB = normalizeTimeHHMM(startB);
  const eB = normalizeTimeHHMM(endB);
  if (!sA || !eA || !sB || !eB) return false;
  return sA < eB && sB < eA;
}

export function detectSessionClashes({
  targetSession,
  candidateSessions = [],
  memberStudentIds = [],
  studentEnrollmentsByActivity = new Map(),
  studentNamesById = new Map(),
}) {
  const warnings = [];
  const memberSet = new Set(memberStudentIds);

  for (const other of candidateSessions) {
    if (!other || other.id === targetSession.id) continue;
    if (other.activityId === targetSession.activityId) continue;
    if (String(other.date).slice(0, 10) !== String(targetSession.date).slice(0, 10)) {
      continue;
    }
    if (
      !timesOverlap(
        targetSession.startTime,
        targetSession.endTime,
        other.startTime,
        other.endTime,
      )
    ) {
      continue;
    }

    const otherMembers = studentEnrollmentsByActivity.get(other.activityId) || [];
    const overlappingStudents = otherMembers
      .filter((sid) => memberSet.has(sid))
      .map((sid) => studentNamesById.get(sid) || "Student");

    if (overlappingStudents.length > 0) {
      warnings.push({
        type: "SESSION_CLASH",
        date: String(other.date).slice(0, 10),
        startTime: normalizeTimeHHMM(other.startTime),
        endTime: normalizeTimeHHMM(other.endTime),
        conflictingActivityId: other.activityId,
        conflictingActivityName: other.activityName || "Another activity",
        studentCount: overlappingStudents.length,
        students: overlappingStudents.slice(0, 5),
        message: `${overlappingStudents.length} ${
          overlappingStudents.length === 1 ? "student has" : "students have"
        } an overlapping session for ${
          other.activityName || "another activity"
        } on ${String(other.date).slice(0, 10)} (${normalizeTimeHHMM(
          other.startTime,
        )}–${normalizeTimeHHMM(other.endTime)}).`,
      });
    }
  }

  return warnings;
}

export function detectMembershipClashes({
  studentId,
  studentName,
  targetSessions = [],
  otherMemberSessions = [],
}) {
  const warnings = [];
  for (const session of targetSessions) {
    for (const other of otherMemberSessions) {
      if (other.activityId === session.activityId) continue;
      if (
        String(other.date).slice(0, 10) !== String(session.date).slice(0, 10)
      ) {
        continue;
      }
      if (
        !timesOverlap(
          session.startTime,
          session.endTime,
          other.startTime,
          other.endTime,
        )
      ) {
        continue;
      }
      warnings.push({
        type: "SESSION_CLASH",
        studentId,
        date: String(session.date).slice(0, 10),
        conflictingActivityId: other.activityId,
        conflictingActivityName: other.activityName || "Another activity",
        message: `${studentName || "Student"} has an overlapping ${
          other.activityName || "activity"
        } session on ${String(session.date).slice(0, 10)} (${normalizeTimeHHMM(
          other.startTime,
        )}–${normalizeTimeHHMM(other.endTime)}).`,
      });
    }
  }
  return warnings;
}

export function checkCapacity({ maxMembers, activeMemberCount, additionalCount = 1 }) {
  if (maxMembers === null || maxMembers === undefined) {
    return { allowed: true, remaining: null };
  }
  const limit = Number(maxMembers);
  const current = Number(activeMemberCount || 0);
  const remaining = Math.max(0, limit - current);
  return {
    allowed: current + additionalCount <= limit,
    remaining,
    limit,
    current,
  };
}

export function summarizeAttendanceRecords(records = []) {
  const totals = { present: 0, absent: 0, excused: 0, total: 0, rate: 0 };
  for (const record of records) {
    if (record.status === "PRESENT") totals.present += 1;
    else if (record.status === "ABSENT") totals.absent += 1;
    else if (record.status === "EXCUSED") totals.excused += 1;
    totals.total += 1;
  }
  const countable = totals.present + totals.absent;
  totals.rate =
    countable > 0 ? Math.round((totals.present / countable) * 1000) / 10 : 0;
  return totals;
}

export function buildReportCardCocurricularSection({
  memberships = [],
  achievements = [],
  attendanceSummary = { present: 0, absent: 0, excused: 0, total: 0, rate: 0 },
}) {
  return {
    sectionTitle: "Co-curricular participation & achievements",
    participations: memberships
      .filter((m) => m.status === "ACTIVE")
      .map((m) => ({
        activityId: m.activityId,
        activityName: m.activityName,
        activityType: m.activityType,
        termName: m.termName,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    achievements: achievements.map((a) => ({
      id: a.id,
      title: a.title,
      level: a.level,
      position: a.position,
      date: a.date,
      activityName: a.activityName || null,
      termName: a.termName || null,
    })),
    attendanceRate: attendanceSummary.rate,
    sessionsAttended: attendanceSummary.present,
    sessionsRecorded: attendanceSummary.total,
  };
}

export function findStudentsWithoutActivity({
  activeStudents = [],
  activeMembershipStudentIds = new Set(),
}) {
  const idSet =
    activeMembershipStudentIds instanceof Set
      ? activeMembershipStudentIds
      : new Set(activeMembershipStudentIds);
  return activeStudents
    .filter((s) => isActiveEligibleStudent(s) && !idSet.has(s.id))
    .map((s) => ({
      id: s.id,
      admissionNo: s.admissionNo || null,
      fullName:
        s.fullName ||
        [s.firstName, s.middleName, s.lastName].filter(Boolean).join(" "),
      className: s.className || null,
      streamName: s.streamName || null,
      classLevelId: s.classLevelId || null,
      streamId: s.streamId || null,
    }));
}
