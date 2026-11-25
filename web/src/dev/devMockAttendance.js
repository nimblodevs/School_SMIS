// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful Attendance v2 mock store and handlers.

import {
  BRANCH_MAIN_ID,
  BRANCH_WEST_ID,
  isoDaysFromToday,
  isoMinutesAgo,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";
import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";

const DEFAULT_POLICY = {
  id: "dev-att-policy-1",
  schoolId: DEV_MOCK_SCHOOL_ID,
  lateAfterTime: "08:15:00",
  minPresentPercent: 85,
  consecutiveAbsenceAlert: 3,
  chronicAbsenceThreshold: 80,
  lockAfterDays: 2,
  lessonAttendanceEnabled: true,
  excusedCountsAsPresent: true,
  notifyParentsOnAbsence: true,
  notifyOnlyAfterSubmit: true,
};

function buildInitialAttendanceState() {
  const today = isoDaysFromToday(0);
  const yesterday = isoDaysFromToday(-1);
  const twoDaysAgo = isoDaysFromToday(-2);
  const fourDaysAgo = isoDaysFromToday(-4);

  const reasons = [
    { id: "dev-ar-sick", schoolId: DEV_MOCK_SCHOOL_ID, code: "SICK", name: "Sick / Medical", isExcusing: true, isSensitive: true, isActive: true },
    { id: "dev-ar-family", schoolId: DEV_MOCK_SCHOOL_ID, code: "FAMILY", name: "Family Emergency", isExcusing: true, isSensitive: true, isActive: true },
    { id: "dev-ar-appt", schoolId: DEV_MOCK_SCHOOL_ID, code: "APPOINTMENT", name: "Medical / Official Appointment", isExcusing: true, isSensitive: false, isActive: true },
    { id: "dev-ar-trans", schoolId: DEV_MOCK_SCHOOL_ID, code: "TRANSPORT", name: "Transport Disruption", isExcusing: false, isSensitive: false, isActive: true },
    { id: "dev-ar-cocurr", schoolId: DEV_MOCK_SCHOOL_ID, code: "CO_CURRICULAR", name: "Co-curricular Event / Trip", isExcusing: true, isSensitive: false, isActive: true },
    { id: "dev-ar-other", schoolId: DEV_MOCK_SCHOOL_ID, code: "OTHER", name: "Other", isExcusing: false, isSensitive: false, isActive: true },
  ];

  const sessions = [
    {
      id: "dev-attses-8n-0",
      schoolId: DEV_MOCK_SCHOOL_ID,
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      date: today,
      type: "DAILY",
      timetableSlotId: null,
      status: "SUBMITTED",
      takenById: "dev-tch-1",
      takenByName: "Daniel Karanja",
      submittedAt: isoMinutesAgo(40),
      lockedAt: null,
    },
    {
      id: "dev-attses-7e-0",
      schoolId: DEV_MOCK_SCHOOL_ID,
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g7",
      streamId: "dev-stream-7e",
      date: today,
      type: "DAILY",
      timetableSlotId: null,
      status: "OPEN",
      takenById: "dev-tch-2",
      takenByName: "Lydia Chebet",
      submittedAt: null,
      lockedAt: null,
    },
    {
      id: "dev-attses-8n-4",
      schoolId: DEV_MOCK_SCHOOL_ID,
      termId: "dev-term-2026-3",
      classLevelId: "dev-cls-g8",
      streamId: "dev-stream-8n",
      date: fourDaysAgo,
      type: "DAILY",
      timetableSlotId: null,
      status: "LOCKED",
      takenById: "dev-tch-1",
      takenByName: "Daniel Karanja",
      submittedAt: fourDaysAgo,
      lockedAt: twoDaysAgo,
    },
  ];

  const records = [
    {
      id: "dev-attrec-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-8n-0",
      studentId: "dev-stu-1",
      date: today,
      status: "PRESENT",
      arrivalTime: null,
      departureTime: null,
      reasonId: null,
      note: null,
      updatedAt: isoMinutesAgo(40),
    },
    {
      id: "dev-attrec-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-8n-0",
      studentId: "dev-stu-3",
      date: today,
      status: "LATE",
      arrivalTime: "08:26:00",
      departureTime: null,
      reasonId: "dev-ar-trans",
      note: "Morning bus delay along Magadi Rd",
      updatedAt: isoMinutesAgo(38),
    },
    {
      id: "dev-attrec-3",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-7e-0",
      studentId: "dev-stu-2",
      date: today,
      status: "PRESENT",
      arrivalTime: null,
      departureTime: null,
      reasonId: null,
      note: null,
      updatedAt: isoMinutesAgo(25),
    },
    {
      id: "dev-attrec-4",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-7e-0",
      studentId: "dev-stu-5",
      date: today,
      status: "ABSENT",
      arrivalTime: null,
      departureTime: null,
      reasonId: "dev-ar-sick",
      note: "Parent called clinic check-up",
      updatedAt: isoMinutesAgo(24),
    },
    {
      id: "dev-attrec-5",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-8n-4",
      studentId: "dev-stu-1",
      date: fourDaysAgo,
      status: "PRESENT",
      arrivalTime: null,
      departureTime: null,
      reasonId: null,
      note: null,
      updatedAt: fourDaysAgo,
    },
    {
      id: "dev-attrec-6",
      schoolId: DEV_MOCK_SCHOOL_ID,
      sessionId: "dev-attses-8n-4",
      studentId: "dev-stu-3",
      date: fourDaysAgo,
      status: "ABSENT",
      arrivalTime: null,
      departureTime: null,
      reasonId: null,
      note: null,
      updatedAt: fourDaysAgo,
    },
  ];

  const absenceRequests = [
    {
      id: "dev-absreq-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      studentId: "dev-stu-2",
      fromDate: isoDaysFromToday(1),
      toDate: isoDaysFromToday(1),
      reasonId: "dev-ar-appt",
      details: "Dental orthodontic follow-up at Karen Hospital",
      submittedById: "dev-user-par-2",
      submittedByName: "Odhiambo Otieno",
      submitterRole: "PARENT",
      status: "PENDING",
      reviewedById: null,
      reviewedAt: null,
      reviewNote: null,
      attachmentUrl: null,
      createdAt: isoMinutesAgo(90),
    },
    {
      id: "dev-absreq-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      studentId: "dev-stu-1",
      fromDate: yesterday,
      toDate: yesterday,
      reasonId: "dev-ar-cocurr",
      details: "Regional Robotics & Coding Exhibition prep",
      submittedById: "dev-user-par-1",
      submittedByName: "Jane Wanjiku",
      submitterRole: "PARENT",
      status: "APPROVED",
      reviewedById: "dev-user-admin-001",
      reviewedAt: yesterday,
      reviewNote: "Verified with Robotics Club patron",
      attachmentUrl: null,
      createdAt: twoDaysAgo,
    },
  ];

  const corrections = [
    {
      id: "dev-attcorr-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      recordId: "dev-attrec-6",
      oldStatus: "ABSENT",
      newStatus: "EXCUSED",
      reason: "Parent submitted hospital outpatient slip after register locked.",
      status: "PENDING",
      requestedById: "dev-tch-1",
      requestedByName: "Daniel Karanja",
      approvedById: null,
      approvedByName: null,
      reviewNote: null,
      requestedAt: isoMinutesAgo(60),
      correctedAt: null,
    },
  ];

  const closures = [
    {
      id: "dev-closure-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      date: isoDaysFromToday(14),
      endDate: isoDaysFromToday(15),
      title: "Mid-Term Break",
      type: "BREAK",
      notes: "Scheduled mid-term break; classes resume Monday.",
      createdAt: isoDaysFromToday(-20),
    },
  ];

  const staffLeaves = [
    {
      id: "dev-leave-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: "dev-tch-3",
      staffId: null,
      startDate: today,
      endDate: isoDaysFromToday(2),
      leaveType: "Annual Leave",
      status: "APPROVED",
    },
  ];

  const staffAttendance = [
    {
      id: "dev-staffatt-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: "dev-tch-1",
      staffId: null,
      date: today,
      status: "PRESENT",
      checkIn: "07:25:00",
      checkOut: null,
      note: null,
      leaveId: null,
    },
    {
      id: "dev-staffatt-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: "dev-tch-2",
      staffId: null,
      date: today,
      status: "PRESENT",
      checkIn: "07:40:00",
      checkOut: null,
      note: null,
      leaveId: null,
    },
    {
      id: "dev-staffatt-3",
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: null,
      staffId: "dev-stf-1",
      date: today,
      status: "PRESENT",
      checkIn: "07:50:00",
      checkOut: null,
      note: null,
      leaveId: null,
    },
  ];

  const alerts = [
    {
      id: "dev-attalert-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      type: "UNSUBMITTED_SESSION",
      status: "OPEN",
      date: today,
      studentId: null,
      streamId: "dev-stream-7e",
      sessionId: "dev-attses-7e-0",
      metricValue: "0",
      thresholdValue: "1",
      message: `Grade 7 · East daily attendance has not been submitted for ${today}.`,
      notifiedRoles: ["TEACHER", "ADMIN"],
      createdAt: isoMinutesAgo(15),
    },
    {
      id: "dev-attalert-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      type: "CONSECUTIVE_ABSENCE",
      status: "OPEN",
      date: today,
      studentId: "dev-stu-5",
      streamId: "dev-stream-7e",
      sessionId: null,
      metricValue: "3",
      thresholdValue: "3",
      message: "Hassan Omar has 3 consecutive unexcused absences (threshold: 3).",
      notifiedRoles: ["PARENT", "TEACHER", "ADMIN"],
      createdAt: isoMinutesAgo(12),
    },
  ];

  const timetableSlots = [
    {
      id: "dev-slot-8n-math",
      streamId: "dev-stream-8n",
      day: "MONDAY",
      startTime: "08:20:00",
      endTime: "09:00:00",
      room: "Room 8N",
      subjectName: "Mathematics",
      subjectCode: "MATH",
      teacherId: "dev-tch-1",
    },
    {
      id: "dev-slot-7e-sci",
      streamId: "dev-stream-7e",
      day: "MONDAY",
      startTime: "09:10:00",
      endTime: "09:50:00",
      room: "Lab 2",
      subjectName: "Integrated Science",
      subjectCode: "SCI",
      teacherId: "dev-tch-2",
    },
  ];

  return {
    policy: { ...DEFAULT_POLICY },
    reasons,
    sessions,
    records,
    absenceRequests,
    corrections,
    closures,
    staffLeaves,
    staffAttendance,
    alerts,
    timetableSlots,
    teacherAssignments: {
      "dev-tch-1": ["dev-stream-8n"],
      "dev-tch-2": ["dev-stream-7e"],
      "dev-tch-3": ["dev-stream-6w"],
    },
  };
}

function ensureAttStore() {
  const store = readStore();
  if (!store.attendanceV2) {
    store.attendanceV2 = buildInitialAttendanceState();
    saveStore(store);
  }
  return { store, att: store.attendanceV2 };
}

function streamLookup(store) {
  const map = new Map();
  for (const cls of store.classes || []) {
    for (const st of cls.streams || []) {
      map.set(st.id, {
        id: st.id,
        name: st.name,
        classLevelId: cls.id,
        className: cls.name,
        label: `${cls.name} · ${st.name}`,
      });
    }
  }
  return map;
}

function calcPct({ present = 0, late = 0, excused = 0, leftEarly = 0, absent = 0, excusedCountsAsPresent = true }) {
  const num = present + late + leftEarly + (excusedCountsAsPresent ? excused : 0);
  const den = present + late + leftEarly + absent + (excusedCountsAsPresent ? excused : 0);
  return den > 0 ? Math.round((num / den) * 1000) / 10 : 0;
}

function decorateSession(store, att, session) {
  const streamsMap = streamLookup(store);
  const sInfo = streamsMap.get(session.streamId);
  const recs = att.records.filter((r) => r.sessionId === session.id);
  const ageDays = Math.round(
    (Date.parse(`${isoDaysFromToday(0)}T00:00:00.000Z`) -
      Date.parse(`${session.date}T00:00:00.000Z`)) /
      86_400_000,
  );
  const isLocked =
    session.status === "LOCKED" ||
    (att.policy.lockAfterDays >= 0 && ageDays > att.policy.lockAfterDays);
  const status = isLocked ? "LOCKED" : session.status;

  return {
    ...session,
    status,
    isLocked,
    lockReason:
      session.status === "LOCKED"
        ? "MANUAL_OR_LOCKED"
        : isLocked
          ? "LOCK_WINDOW_EXPIRED"
          : null,
    className: sInfo?.className || "",
    streamName: sInfo?.streamName || "",
    streamLabel: sInfo?.label || "Stream",
    counts: {
      totalCount: recs.length,
      unmarkedCount: recs.filter((r) => r.status === "UNMARKED").length,
      presentCount: recs.filter((r) => r.status === "PRESENT").length,
      absentCount: recs.filter((r) => r.status === "ABSENT").length,
      lateCount: recs.filter((r) => r.status === "LATE").length,
      excusedCount: recs.filter((r) => r.status === "EXCUSED" || r.status === "LEFT_EARLY").length,
    },
  };
}

function decorateSessionRecords(store, att, sessionId, actor) {
  const reasonMap = new Map(att.reasons.map((r) => [r.id, r]));
  const stuMap = new Map((store.students || []).map((s) => [s.id, s]));
  const isPrivileged = ["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(
    actor?.role || store.currentUser?.role,
  );
  return att.records
    .filter((r) => r.sessionId === sessionId)
    .map((r) => {
      const stu = stuMap.get(r.studentId);
      const reason = r.reasonId ? reasonMap.get(r.reasonId) : null;
      return {
        ...r,
        studentName: stu?.fullName || `${stu?.firstName || ""} ${stu?.lastName || ""}`.trim() || "Student",
        admissionNo: stu?.admissionNo || "",
        lifecycleStatus: stu?.lifecycleStatus || "ACTIVE",
        isSuspended: Boolean(stu?.isSuspended),
        reasonCode: reason?.code || null,
        reasonName: reason?.name || null,
        note: reason?.isSensitive && !isPrivileged ? null : r.note,
      };
    });
}

export const devMockAttendanceV2Api = {
  getRecentSummary({ branchId, date } = {}) {
    const { store, att } = ensureAttStore();
    const targetDate = date || isoDaysFromToday(0);
    const streamsMap = streamLookup(store);
    const stuMap = new Map((store.students || []).map((s) => [s.id, s]));

    const dailySessions = att.sessions.filter(
      (s) => s.date === targetDate && s.type === "DAILY",
    );
    const groups = dailySessions
      .map((session) => {
        const sInfo = streamsMap.get(session.streamId);
        const recs = att.records.filter((r) => {
          if (r.sessionId !== session.id || r.status === "UNMARKED") return false;
          const stu = stuMap.get(r.studentId);
          if (branchId && branchId !== "all" && stu?.branchId !== branchId) {
            return false;
          }
          return true;
        });
        if (recs.length === 0) return null;
        const firstStu = stuMap.get(recs[0].studentId);
        const presentCount = recs.filter((r) => r.status === "PRESENT").length;
        const absentCount = recs.filter((r) => r.status === "ABSENT").length;
        const lateCount = recs.filter((r) => r.status === "LATE").length;
        const excusedCount = recs.filter((r) => r.status === "EXCUSED" || r.status === "LEFT_EARLY").length;
        const totalMarked = recs.length;
        return {
          id: session.streamId,
          streamId: session.streamId,
          className: sInfo?.className || "",
          streamName: sInfo?.streamName || "",
          label: sInfo?.label || "Stream",
          branchId: firstStu?.branchId || BRANCH_MAIN_ID,
          branchName: firstStu?.branchName || "Main Campus · Karen",
          totalMarked,
          presentCount,
          absentCount,
          lateCount,
          excusedCount,
          presentRate: totalMarked > 0 ? Math.round((presentCount / totalMarked) * 1000) / 10 : 0,
          absentRate: totalMarked > 0 ? Math.round((absentCount / totalMarked) * 1000) / 10 : 0,
          lastMarkedAt: session.submittedAt || recs[0].updatedAt,
        };
      })
      .filter(Boolean);

    const totals = groups.reduce(
      (acc, item) => ({
        totalMarked: acc.totalMarked + item.totalMarked,
        presentCount: acc.presentCount + item.presentCount,
        absentCount: acc.absentCount + item.absentCount,
        lateCount: acc.lateCount + item.lateCount,
        excusedCount: acc.excusedCount + item.excusedCount,
      }),
      { totalMarked: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0 },
    );

    return {
      date: targetDate,
      latestRecordedDate: targetDate,
      activeEnrolledCount: (store.students || []).filter((s) => s.isActive && !s.isSuspended).length,
      totals: {
        ...totals,
        presentRate: totals.totalMarked > 0 ? Math.round((totals.presentCount / totals.totalMarked) * 1000) / 10 : 0,
        absentRate: totals.totalMarked > 0 ? Math.round((totals.absentCount / totals.totalMarked) * 1000) / 10 : 0,
      },
      groups,
    };
  },

  meta({ actor } = {}) {
    const { store, att } = ensureAttStore();
    const user = actor || store.currentUser;
    const streamsList = [...streamLookup(store).values()];
    return {
      policy: { ...att.policy },
      reasons: [...att.reasons],
      streams: streamsList,
      terms: [...(store.terms || [])],
      timetableSlots: [...att.timetableSlots],
      teacherAssignment:
        user?.role === "TEACHER"
          ? {
              teacherId: user.id,
              assignedStreamIds: att.teacherAssignments[user.id] || streamsList.map((s) => s.id),
            }
          : null,
    };
  },

  listSessions({ date, streamId, type, status } = {}) {
    const { store, att } = ensureAttStore();
    return att.sessions
      .filter((s) => (!date || s.date === date))
      .filter((s) => (!streamId || s.streamId === streamId))
      .filter((s) => (!type || s.type === type))
      .map((s) => decorateSession(store, att, s))
      .filter((s) => (!status || s.status === status));
  },

  openSession(input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const targetDate = input.date || isoDaysFromToday(0);
    const type = input.type || "DAILY";
    if (type === "LESSON" && !att.policy.lessonAttendanceEnabled) {
      throw new Error("Per-lesson attendance is disabled in this school's attendance policy.");
    }
    const streamsMap = streamLookup(store);
    const streamInfo = streamsMap.get(input.streamId);
    if (!streamInfo) throw new Error("Stream not found.");

    // Check closures & weekends unless overridden
    const day = new Date(`${targetDate}T00:00:00.000Z`).getUTCDay();
    const closure = att.closures.find(
      (c) => targetDate >= c.date && targetDate <= (c.endDate || c.date),
    );
    const user = actor || store.currentUser;
    const isPrivileged = ["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role);

    let session = att.sessions.find(
      (s) =>
        s.streamId === input.streamId &&
        s.date === targetDate &&
        s.type === type &&
        (s.timetableSlotId || null) === (input.timetableSlotId || null),
    );

    if (!session) {
      if ((day === 0 || day === 6 || closure) && !(input.allowNonInstructionalOverride && isPrivileged)) {
        throw new Error(
          closure
            ? `Attendance cannot be opened during closure: ${closure.title}.`
            : "Attendance cannot be opened on a weekend without an administrator override.",
        );
      }

      session = {
        id: `dev-attses-${Date.now()}`,
        schoolId: DEV_MOCK_SCHOOL_ID,
        termId: "dev-term-2026-3",
        classLevelId: streamInfo.classLevelId,
        streamId: streamInfo.id,
        date: targetDate,
        type,
        timetableSlotId: input.timetableSlotId || null,
        status: "OPEN",
        takenById: user?.id || "dev-user-admin-001",
        takenByName: user?.fullName || "Grace Wanjiru",
        submittedAt: null,
        lockedAt: null,
      };
      att.sessions.unshift(session);

      // Populate roster for this stream
      const streamStudents = (store.students || []).filter(
        (s) => s.placement?.streamId === streamInfo.id,
      );
      const rosterStudents = streamStudents.length > 0 ? streamStudents : (store.students || []).slice(0, 4);
      const coCurricularReason = att.reasons.find((r) => r.code === "CO_CURRICULAR");

      for (const stu of rosterStudents) {
        const approvedReq = att.absenceRequests.find(
          (r) =>
            r.studentId === stu.id &&
            r.status === "APPROVED" &&
            targetDate >= r.fromDate &&
            targetDate <= r.toDate,
        );
        const eventMatch = (store.activityEvents || []).find((ev) => {
          if (ev.date !== targetDate) return false;
          return (store.eventParticipants || []).some(
            (ep) =>
              ep.eventId === ev.id &&
              ep.studentId === stu.id &&
              (ep.guardianConsent || ev.type !== "TRIP"),
          );
        });

        let status = "UNMARKED";
        let reasonId = null;
        let note = null;
        if (stu.isSuspended || stu.lifecycleStatus === "SUSPENDED") {
          status = "SUSPENDED";
        } else if (!stu.isActive || ["TRANSFERRED_OUT", "GRADUATED", "WITHDRAWN", "EXPELLED"].includes(stu.lifecycleStatus)) {
          status = "NOT_ENROLLED";
        } else if (approvedReq) {
          status = "EXCUSED";
          reasonId = approvedReq.reasonId;
          note = approvedReq.details;
        } else if (eventMatch) {
          status = "EXCUSED";
          reasonId = coCurricularReason?.id || null;
          note = `Co-curricular: ${eventMatch.title}`;
        }

        att.records.push({
          id: `dev-attrec-${Date.now()}-${stu.id}`,
          schoolId: DEV_MOCK_SCHOOL_ID,
          sessionId: session.id,
          studentId: stu.id,
          date: targetDate,
          status,
          arrivalTime: null,
          departureTime: null,
          reasonId,
          note,
          updatedAt: new Date().toISOString(),
        });
      }
      saveStore(store);
    }

    return {
      session: decorateSession(store, att, session),
      records: decorateSessionRecords(store, att, session.id, user),
    };
  },

  getSession(sessionId, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const session = att.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Attendance session not found.");
    return {
      session: decorateSession(store, att, session),
      records: decorateSessionRecords(store, att, session.id, actor),
    };
  },

  upsertSessionRecords(sessionId, input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const session = att.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Attendance session not found.");
    const decorated = decorateSession(store, att, session);
    const user = actor || store.currentUser;
    const isPrivileged = ["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role);
    if (decorated.isLocked && !isPrivileged) {
      throw new Error("This attendance session is locked. Submit a correction request instead.");
    }

    const now = new Date().toISOString();
    const sessionRecs = att.records.filter((r) => r.sessionId === sessionId);

    if (input.bulkAction === "MARK_ALL_PRESENT") {
      for (const r of sessionRecs) {
        if (!["SUSPENDED", "NOT_ENROLLED", "EXCUSED"].includes(r.status)) {
          r.status = "PRESENT";
          r.updatedAt = now;
        }
      }
    } else if (input.bulkAction === "MARK_REMAINING_ABSENT") {
      for (const r of sessionRecs) {
        if (r.status === "UNMARKED") {
          r.status = "ABSENT";
          r.updatedAt = now;
        }
      }
    }

    for (const item of input.records || []) {
      const target = sessionRecs.find((r) => r.studentId === item.studentId);
      if (!target) continue;
      target.status = item.status;
      if (item.arrivalTime !== undefined) target.arrivalTime = item.arrivalTime || null;
      if (item.departureTime !== undefined) target.departureTime = item.departureTime || null;
      if (item.reasonId !== undefined) target.reasonId = item.reasonId || null;
      if (item.note !== undefined) target.note = item.note || null;
      target.updatedAt = now;
    }

    saveStore(store);
    return {
      session: decorateSession(store, att, session),
      records: decorateSessionRecords(store, att, sessionId, user),
    };
  },

  submitSession(sessionId, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const session = att.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Attendance session not found.");
    if (session.status !== "LOCKED") {
      session.status = "SUBMITTED";
    }
    session.submittedAt = session.submittedAt || new Date().toISOString();
    prependAuditActivity(store, {
      action: "SUBMIT",
      entityType: "ATTENDANCE_SESSION",
      entityId: sessionId,
      description: `Submitted attendance session for ${session.date}`,
    });
    saveStore(store);
    return {
      session: decorateSession(store, att, session),
      records: decorateSessionRecords(store, att, sessionId, actor),
    };
  },

  lockSession(sessionId, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const session = att.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Attendance session not found.");
    session.status = "LOCKED";
    session.lockedAt = new Date().toISOString();
    session.submittedAt = session.submittedAt || session.lockedAt;
    prependAuditActivity(store, {
      action: "LOCK",
      entityType: "ATTENDANCE_SESSION",
      entityId: sessionId,
      description: `Locked attendance session for ${session.date}`,
    });
    saveStore(store);
    return {
      session: decorateSession(store, att, session),
      records: decorateSessionRecords(store, att, sessionId, actor),
    };
  },

  requestCorrection(recordId, input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const rec = att.records.find((r) => r.id === recordId);
    if (!rec) throw new Error("Attendance record not found.");
    const user = actor || store.currentUser;
    const created = {
      id: `dev-attcorr-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      recordId,
      oldStatus: rec.status === "UNMARKED" ? "ABSENT" : rec.status,
      newStatus: input.newStatus,
      reason: input.reason,
      status: "PENDING",
      requestedById: user?.id || "dev-tch-1",
      requestedByName: user?.fullName || "Teacher",
      approvedById: null,
      approvedByName: null,
      reviewNote: null,
      requestedAt: new Date().toISOString(),
      correctedAt: null,
    };
    att.corrections.unshift(created);
    prependAuditActivity(store, {
      action: "CORRECTION_REQUEST",
      entityType: "ATTENDANCE_CORRECTION",
      entityId: created.id,
      description: `Requested correction ${created.oldStatus} → ${created.newStatus}`,
    });
    saveStore(store);
    return created;
  },

  listCorrections({ status } = {}) {
    const { store, att } = ensureAttStore();
    const recMap = new Map(att.records.map((r) => [r.id, r]));
    const sesMap = new Map(att.sessions.map((s) => [s.id, s]));
    const stuMap = new Map((store.students || []).map((s) => [s.id, s]));
    const streamsMap = streamLookup(store);

    return att.corrections
      .filter((c) => !status || c.status === status)
      .map((c) => {
        const rec = recMap.get(c.recordId);
        const ses = rec ? sesMap.get(rec.sessionId) : null;
        const stu = rec ? stuMap.get(rec.studentId) : null;
        const stInfo = ses ? streamsMap.get(ses.streamId) : null;
        return {
          ...c,
          studentId: stu?.id || null,
          studentName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || null,
          date: rec?.date || ses?.date || "",
          streamLabel: stInfo?.label || "",
        };
      });
  },

  reviewCorrection(correctionId, input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const item = att.corrections.find((c) => c.id === correctionId);
    if (!item) throw new Error("Correction request not found.");
    const user = actor || store.currentUser;
    item.status = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    item.approvedById = user?.id || "dev-user-admin-001";
    item.approvedByName = user?.fullName || "Admin";
    item.reviewNote = input.reviewNote || null;
    item.correctedAt = new Date().toISOString();

    if (item.status === "APPROVED") {
      const rec = att.records.find((r) => r.id === item.recordId);
      if (rec) {
        rec.status = item.newStatus;
        rec.updatedAt = item.correctedAt;
      }
    }
    prependAuditActivity(store, {
      action: item.status === "APPROVED" ? "APPROVE" : "REJECT",
      entityType: "ATTENDANCE_CORRECTION",
      entityId: correctionId,
      description: `${item.status} attendance correction (${item.oldStatus} → ${item.newStatus})`,
    });
    saveStore(store);
    return item;
  },

  listReasons({ includeInactive = false } = {}) {
    const { att } = ensureAttStore();
    return includeInactive ? [...att.reasons] : att.reasons.filter((r) => r.isActive);
  },

  createReason(input) {
    const { store, att } = ensureAttStore();
    if (att.reasons.some((r) => r.code === input.code)) {
      throw new Error("An absence reason with that code already exists.");
    }
    const created = {
      id: `dev-ar-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      code: input.code,
      name: input.name,
      isExcusing: input.isExcusing ?? true,
      isSensitive: input.isSensitive ?? false,
      isActive: input.isActive ?? true,
    };
    att.reasons.push(created);
    saveStore(store);
    return created;
  },

  updateReason(reasonId, input) {
    const { store, att } = ensureAttStore();
    const reason = att.reasons.find((r) => r.id === reasonId);
    if (!reason) throw new Error("Absence reason not found.");
    Object.assign(reason, input);
    saveStore(store);
    return reason;
  },

  listAbsenceRequests({ status, studentId } = {}) {
    const { store, att } = ensureAttStore();
    const stuMap = new Map((store.students || []).map((s) => [s.id, s]));
    const reasonMap = new Map(att.reasons.map((r) => [r.id, r]));
    return att.absenceRequests
      .filter((r) => (!status || r.status === status))
      .filter((r) => (!studentId || r.studentId === studentId))
      .map((r) => {
        const stu = stuMap.get(r.studentId);
        const reason = reasonMap.get(r.reasonId);
        return {
          ...r,
          studentName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || null,
          reasonCode: reason?.code || "OTHER",
          reasonName: reason?.name || "Other",
        };
      });
  },

  createAbsenceRequest(input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const user = actor || store.currentUser;
    const created = {
      id: `dev-absreq-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      studentId: input.studentId,
      fromDate: input.fromDate,
      toDate: input.toDate,
      reasonId: input.reasonId,
      details: input.details || null,
      submittedById: user?.id || "dev-user-par-1",
      submittedByName: user?.fullName || "Parent / Staff",
      submitterRole: user?.role || "PARENT",
      status: "PENDING",
      reviewedById: null,
      reviewedAt: null,
      reviewNote: null,
      attachmentUrl: input.attachmentUrl || null,
      createdAt: new Date().toISOString(),
    };
    att.absenceRequests.unshift(created);
    saveStore(store);
    return created;
  },

  reviewAbsenceRequest(requestId, input, { actor } = {}) {
    const { store, att } = ensureAttStore();
    const reqItem = att.absenceRequests.find((r) => r.id === requestId);
    if (!reqItem) throw new Error("Absence request not found.");
    const user = actor || store.currentUser;
    reqItem.status = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    reqItem.reviewedById = user?.id || "dev-user-admin-001";
    reqItem.reviewedAt = new Date().toISOString();
    reqItem.reviewNote = input.reviewNote || null;

    if (reqItem.status === "APPROVED") {
      for (const rec of att.records) {
        const ses = att.sessions.find((s) => s.id === rec.sessionId);
        if (
          rec.studentId === reqItem.studentId &&
          rec.date >= reqItem.fromDate &&
          rec.date <= reqItem.toDate &&
          ses &&
          (ses.status === "OPEN" || ses.status === "SUBMITTED")
        ) {
          rec.status = "EXCUSED";
          rec.reasonId = reqItem.reasonId;
          rec.note = reqItem.details || "Approved absence request";
          rec.updatedAt = reqItem.reviewedAt;
        }
      }
    }

    prependAuditActivity(store, {
      action: reqItem.status === "APPROVED" ? "APPROVE" : "REJECT",
      entityType: "ABSENCE_REQUEST",
      entityId: requestId,
      description: `${reqItem.status} absence request (${reqItem.fromDate} – ${reqItem.toDate})`,
    });
    saveStore(store);
    return reqItem;
  },

  getPolicy() {
    const { att } = ensureAttStore();
    return { ...att.policy };
  },

  updatePolicy(input) {
    const { store, att } = ensureAttStore();
    Object.assign(att.policy, input);
    saveStore(store);
    return { ...att.policy };
  },

  listClosures() {
    const { att } = ensureAttStore();
    return [...att.closures];
  },

  createClosure(input) {
    const { store, att } = ensureAttStore();
    const created = {
      id: `dev-closure-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      date: input.date,
      endDate: input.endDate || null,
      title: input.title,
      type: input.type || "CLOSURE",
      notes: input.notes || null,
      createdAt: new Date().toISOString(),
    };
    att.closures.push(created);
    saveStore(store);
    return created;
  },

  deleteClosure(closureId) {
    const { store, att } = ensureAttStore();
    att.closures = att.closures.filter((c) => c.id !== closureId);
    saveStore(store);
    return { deleted: true, id: closureId };
  },

  getStaffAttendance({ date } = {}) {
    const { store, att } = ensureAttStore();
    const targetDate = date || isoDaysFromToday(0);
    const teachersList = (store.users || []).filter((u) => u.role === "TEACHER");
    const staffList = (store.users || []).filter((u) => u.role === "STAFF");

    const roster = [
      ...teachersList.map((t) => {
        const rec = att.staffAttendance.find(
          (r) => r.teacherId === t.id && r.date === targetDate,
        );
        const leave = att.staffLeaves.find(
          (l) =>
            l.teacherId === t.id &&
            l.status === "APPROVED" &&
            targetDate >= l.startDate &&
            targetDate <= l.endDate,
        );
        return {
          employeeType: "TEACHER",
          teacherId: t.id,
          staffId: null,
          employeeKey: t.profile?.employeeNo || t.id,
          fullName: t.fullName,
          roleLabel: t.profile?.jobTitle || "Teacher",
          branchId: t.branchId,
          status: rec?.status || (leave ? "ON_LEAVE" : "UNMARKED"),
          checkIn: rec?.checkIn || null,
          checkOut: rec?.checkOut || null,
          note: rec?.note || (leave ? `Approved HR leave (${leave.leaveType})` : null),
          leaveId: rec?.leaveId || leave?.id || null,
          autoLeave: Boolean(leave && !rec),
        };
      }),
      ...staffList.map((s) => {
        const rec = att.staffAttendance.find(
          (r) => r.staffId === s.id && r.date === targetDate,
        );
        const leave = att.staffLeaves.find(
          (l) =>
            l.staffId === s.id &&
            l.status === "APPROVED" &&
            targetDate >= l.startDate &&
            targetDate <= l.endDate,
        );
        return {
          employeeType: "STAFF",
          teacherId: null,
          staffId: s.id,
          employeeKey: s.profile?.employeeNo || s.id,
          fullName: s.fullName,
          roleLabel: s.profile?.jobTitle || "Support Staff",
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
  },

  upsertStaffAttendance(input) {
    const { store, att } = ensureAttStore();
    const targetDate = input.date || isoDaysFromToday(0);
    for (const entry of input.entries || []) {
      const existing = att.staffAttendance.find(
        (r) =>
          r.date === targetDate &&
          ((entry.teacherId && r.teacherId === entry.teacherId) ||
            (entry.staffId && r.staffId === entry.staffId)),
      );
      if (existing) {
        existing.status = entry.status;
        if (entry.checkIn !== undefined) existing.checkIn = entry.checkIn || null;
        if (entry.checkOut !== undefined) existing.checkOut = entry.checkOut || null;
        if (entry.note !== undefined) existing.note = entry.note || null;
      } else {
        att.staffAttendance.push({
          id: `dev-staffatt-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
          schoolId: DEV_MOCK_SCHOOL_ID,
          teacherId: entry.teacherId || null,
          staffId: entry.staffId || null,
          date: targetDate,
          status: entry.status,
          checkIn: entry.checkIn || null,
          checkOut: entry.checkOut || null,
          note: entry.note || null,
          leaveId: null,
        });
      }
    }
    saveStore(store);
    return this.getStaffAttendance({ date: targetDate });
  },

  listAlerts({ status } = {}) {
    const { store, att } = ensureAttStore();
    const stuMap = new Map((store.students || []).map((s) => [s.id, s]));
    const streamsMap = streamLookup(store);
    return att.alerts
      .filter((a) => !status || a.status === status)
      .map((a) => ({
        ...a,
        studentName: a.studentId ? stuMap.get(a.studentId)?.fullName || "Student" : null,
        streamLabel: a.streamId ? streamsMap.get(a.streamId)?.label || "Stream" : null,
      }));
  },

  runFollowUpAlerts({ date } = {}) {
    const { store, att } = ensureAttStore();
    const targetDate = date || isoDaysFromToday(0);
    const streamsList = [...streamLookup(store).values()];
    const submittedStreams = new Set(
      att.sessions
        .filter((s) => s.date === targetDate && s.type === "DAILY" && ["SUBMITTED", "LOCKED"].includes(s.status))
        .map((s) => s.streamId),
    );
    let generatedCount = 0;
    for (const stream of streamsList) {
      if (submittedStreams.has(stream.id)) continue;
      const exists = att.alerts.some(
        (a) => a.type === "UNSUBMITTED_SESSION" && a.date === targetDate && a.streamId === stream.id,
      );
      if (!exists) {
        att.alerts.unshift({
          id: `dev-attalert-${Date.now()}-${stream.id}`,
          schoolId: DEV_MOCK_SCHOOL_ID,
          type: "UNSUBMITTED_SESSION",
          status: "OPEN",
          date: targetDate,
          studentId: null,
          streamId: stream.id,
          sessionId: null,
          metricValue: "0",
          thresholdValue: "1",
          message: `${stream.label} daily attendance has not been submitted for ${targetDate}.`,
          notifiedRoles: ["TEACHER", "ADMIN"],
          createdAt: new Date().toISOString(),
        });
        generatedCount += 1;
      }
    }
    saveStore(store);
    return {
      date: targetDate,
      nonInstructionalDay: false,
      generatedCount,
      alerts: this.listAlerts(),
    };
  },

  updateAlertStatus(alertId, { status }) {
    const { store, att } = ensureAttStore();
    const alert = att.alerts.find((a) => a.id === alertId);
    if (!alert) throw new Error("Alert not found.");
    alert.status = status;
    if (status === "ACKNOWLEDGED") alert.acknowledgedAt = new Date().toISOString();
    if (status === "RESOLVED") alert.resolvedAt = new Date().toISOString();
    saveStore(store);
    return alert;
  },

  getStudentHistory(studentId, { fromDate, toDate } = {}) {
    const { store, att } = ensureAttStore();
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    const reasonMap = new Map(att.reasons.map((r) => [r.id, r]));
    const sesMap = new Map(att.sessions.map((s) => [s.id, s]));
    const streamsMap = streamLookup(store);

    const recs = att.records
      .filter((r) => r.studentId === studentId)
      .filter((r) => (!fromDate || r.date >= fromDate))
      .filter((r) => (!toDate || r.date <= toDate))
      .sort((a, b) => b.date.localeCompare(a.date));

    const counts = {
      present: recs.filter((r) => r.status === "PRESENT").length,
      absent: recs.filter((r) => r.status === "ABSENT").length,
      late: recs.filter((r) => r.status === "LATE").length,
      excused: recs.filter((r) => r.status === "EXCUSED").length,
      leftEarly: recs.filter((r) => r.status === "LEFT_EARLY").length,
      suspended: recs.filter((r) => r.status === "SUSPENDED").length,
      unmarked: recs.filter((r) => r.status === "UNMARKED").length,
    };

    return {
      student: {
        id: stu.id,
        fullName: stu.fullName,
        admissionNo: stu.admissionNo,
        lifecycleStatus: stu.lifecycleStatus,
      },
      policy: {
        minPresentPercent: att.policy.minPresentPercent,
        chronicAbsenceThreshold: att.policy.chronicAbsenceThreshold,
        excusedCountsAsPresent: att.policy.excusedCountsAsPresent,
      },
      summary: {
        ...counts,
        totalSessions: recs.length,
        attendancePercent: calcPct({ ...counts, excusedCountsAsPresent: att.policy.excusedCountsAsPresent }),
        currentAbsenceStreak: 0,
        maxAbsenceStreak: 1,
      },
      records: recs.map((r) => {
        const ses = sesMap.get(r.sessionId);
        const stInfo = ses ? streamsMap.get(ses.streamId) : null;
        const reason = r.reasonId ? reasonMap.get(r.reasonId) : null;
        return {
          ...r,
          streamLabel: stInfo?.label || "Class",
          reasonCode: reason?.code || null,
          reasonName: reason?.name || null,
        };
      }),
    };
  },

  getReports({ streamId, fromDate, toDate } = {}) {
    const { store, att } = ensureAttStore();
    const stuMap = new Map((store.students || []).map((s) => [s.id, s]));
    const sesMap = new Map(att.sessions.map((s) => [s.id, s]));
    const streamsMap = streamLookup(store);

    const recs = att.records.filter((r) => {
      if (r.status === "UNMARKED") return false;
      const ses = sesMap.get(r.sessionId);
      if (streamId && ses?.streamId !== streamId) return false;
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      return true;
    });

    const byStudentMap = new Map();
    const byStreamMap = new Map();
    for (const r of recs) {
      const ses = sesMap.get(r.sessionId);
      const stu = stuMap.get(r.studentId);
      const stInfo = ses ? streamsMap.get(ses.streamId) : null;
      const streamLabel = stInfo?.label || "Stream";

      if (!byStudentMap.has(r.studentId)) {
        byStudentMap.set(r.studentId, {
          studentId: r.studentId,
          studentName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || "",
          streamLabel,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
        });
      }
      const stItem = byStudentMap.get(r.studentId);
      stItem.totalMarked += 1;
      if (r.status === "PRESENT") stItem.present += 1;
      if (r.status === "ABSENT") stItem.absent += 1;
      if (r.status === "LATE") stItem.late += 1;
      if (r.status === "EXCUSED") stItem.excused += 1;
      if (r.status === "LEFT_EARLY") stItem.leftEarly += 1;

      if (ses && !byStreamMap.has(ses.streamId)) {
        byStreamMap.set(ses.streamId, {
          streamId: ses.streamId,
          streamLabel,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          leftEarly: 0,
          totalMarked: 0,
        });
      }
      const strItem = ses ? byStreamMap.get(ses.streamId) : null;
      if (strItem) {
        strItem.totalMarked += 1;
        if (r.status === "PRESENT") strItem.present += 1;
        if (r.status === "ABSENT") strItem.absent += 1;
        if (r.status === "LATE") strItem.late += 1;
        if (r.status === "EXCUSED") strItem.excused += 1;
        if (r.status === "LEFT_EARLY") strItem.leftEarly += 1;
      }
    }

    const byStream = [...byStreamMap.values()].map((s) => ({
      ...s,
      attendancePercent: calcPct({ ...s, excusedCountsAsPresent: att.policy.excusedCountsAsPresent }),
    }));
    const byStudent = [...byStudentMap.values()].map((s) => ({
      ...s,
      attendancePercent: calcPct({ ...s, excusedCountsAsPresent: att.policy.excusedCountsAsPresent }),
    }));

    const totals = byStream.reduce(
      (acc, i) => ({
        present: acc.present + i.present,
        absent: acc.absent + i.absent,
        late: acc.late + i.late,
        excused: acc.excused + i.excused,
        leftEarly: acc.leftEarly + i.leftEarly,
        totalMarked: acc.totalMarked + i.totalMarked,
      }),
      { present: 0, absent: 0, late: 0, excused: 0, leftEarly: 0, totalMarked: 0 },
    );

    return {
      policy: { ...att.policy },
      totals: {
        ...totals,
        attendancePercent: calcPct({ ...totals, excusedCountsAsPresent: att.policy.excusedCountsAsPresent }),
      },
      byStream,
      byStudent,
      dailyTrend: [],
    };
  },

  getParentOverview({ actor } = {}) {
    const { store, att } = ensureAttStore();
    const user = actor || store.currentUser;
    let children = store.students || [];
    if (user?.role === "PARENT") {
      const parentRec = (store.parents || []).find((p) => p.userId === user.id) || store.parents?.[0];
      const childIds = new Set(parentRec?.studentIds || []);
      children = children.filter((s) => childIds.has(s.id));
    }
    return {
      children: children.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        admissionNo: c.admissionNo,
        lifecycleStatus: c.lifecycleStatus,
      })),
      reasons: att.reasons.filter((r) => r.isActive),
    };
  },

  markStudentLeftEarlyFromPickup(studentId, releasedAtIso) {
    const { store, att } = ensureAttStore();
    const today = (releasedAtIso || new Date().toISOString()).slice(0, 10);
    const depTime = (releasedAtIso || new Date().toISOString()).slice(11, 19);
    for (const rec of att.records) {
      if (rec.studentId === studentId && rec.date === today) {
        rec.status = "LEFT_EARLY";
        rec.departureTime = depTime;
        rec.updatedAt = new Date().toISOString();
      }
    }
    saveStore(store);
  },
};
