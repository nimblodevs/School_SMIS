// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful development mock handlers for the Co-curricular module.

import {
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
}

function getActor(store) {
  return store.currentUser || { id: "dev-user-admin-001", role: "ADMIN" };
}

function isCoordinator(actor) {
  const role = actor?.role;
  if (["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(role)) {
    return true;
  }
  return (
    role === "STAFF" &&
    Array.isArray(actor?.modulePermissions) &&
    actor.modulePermissions.includes("COCURRICULAR")
  );
}

function isAssignedStaff(store, activityId, actor) {
  return store.activityStaff.some(
    (s) =>
      s.activityId === activityId &&
      (s.teacherId === actor?.id || s.staffId === actor?.id),
  );
}

function assertCanManage(store, activityId) {
  const actor = getActor(store);
  if (["STUDENT", "PARENT", "BURSAR"].includes(actor?.role)) {
    throw new Error("You do not have permission to manage activities.");
  }
  if (isCoordinator(actor)) return;
  if (actor?.role === "TEACHER" && isAssignedStaff(store, activityId, actor)) {
    return;
  }
  throw new Error(
    "Only assigned patrons or coaches can manage this activity.",
  );
}

function isEligibleStudent(student) {
  return Boolean(
    student &&
      student.isActive === true &&
      student.lifecycleStatus === "ACTIVE" &&
      !student.isSuspended,
  );
}

function timesOverlap(startA, endA, startB, endB) {
  const sA = String(startA || "").slice(0, 5);
  const eA = String(endA || "").slice(0, 5);
  const sB = String(startB || "").slice(0, 5);
  const eB = String(endB || "").slice(0, 5);
  return Boolean(sA && eA && sB && eB && sA < eB && sB < eA);
}

function summarizeAttendance(records = []) {
  const totals = { present: 0, absent: 0, excused: 0, total: 0, rate: 0 };
  for (const r of records) {
    if (r.status === "PRESENT") totals.present += 1;
    else if (r.status === "ABSENT") totals.absent += 1;
    else if (r.status === "EXCUSED") totals.excused += 1;
    totals.total += 1;
  }
  const countable = totals.present + totals.absent;
  totals.rate =
    countable > 0 ? Math.round((totals.present / countable) * 1000) / 10 : 0;
  return totals;
}

function decorateStaff(store, s) {
  const user = store.users.find(
    (u) => u.id === (s.teacherId || s.staffId),
  );
  return {
    ...s,
    kind: s.teacherId ? "TEACHER" : "STAFF",
    jobTitle: s.teacherId ? "Teacher" : user?.profile?.jobTitle || "Staff",
    fullName: user?.fullName || "Staff Member",
  };
}

function decorateTerms(store, activityId) {
  return store.activityTerms
    .filter((at) => at.activityId === activityId)
    .map((at) => {
      const term = store.terms.find((t) => t.id === at.termId);
      const year = store.academicYears.find((y) => y.id === at.academicYearId);
      return {
        ...at,
        termName: term?.name || "Term",
        academicYearName: year?.name || "",
        startDate: term?.startDate || "",
        endDate: term?.endDate || "",
      };
    });
}

function computeMemberClashes(store, activityId, termId, studentId, studentName) {
  const targetSessions = store.activitySessions.filter(
    (s) => s.activityId === activityId,
  );
  if (!targetSessions.length) return [];
  const otherActivityIds = store.activityMemberships
    .filter(
      (m) =>
        m.studentId === studentId &&
        m.termId === termId &&
        m.status === "ACTIVE" &&
        m.activityId !== activityId,
    )
    .map((m) => m.activityId);
  if (!otherActivityIds.length) return [];

  const warnings = [];
  const otherSessions = store.activitySessions.filter((s) =>
    otherActivityIds.includes(s.activityId),
  );
  for (const session of targetSessions) {
    for (const other of otherSessions) {
      if (
        session.date === other.date &&
        timesOverlap(
          session.startTime,
          session.endTime,
          other.startTime,
          other.endTime,
        )
      ) {
        const otherAct = store.activities.find(
          (a) => a.id === other.activityId,
        );
        warnings.push({
          type: "SESSION_CLASH",
          studentId,
          date: session.date,
          conflictingActivityId: other.activityId,
          conflictingActivityName: otherAct?.name || "Another activity",
          message: `${studentName} has an overlapping ${otherAct?.name || "activity"} session on ${session.date} (${other.startTime}–${other.endTime}).`,
        });
      }
    }
  }
  return warnings;
}

export const devMockCocurricularApi = {
  getMetadata() {
    const store = readStore();
    return {
      academicYears: store.academicYears,
      terms: store.terms,
      classes: store.classes,
      staffCandidates: store.users
        .filter((u) => ["TEACHER", "STAFF"].includes(u.role) && u.isActive)
        .map((u) => ({
          id: u.id,
          kind: u.role,
          teacherId: u.role === "TEACHER" ? u.id : null,
          staffId: u.role === "STAFF" ? u.id : null,
          fullName: u.fullName,
          subtitle:
            u.role === "TEACHER"
              ? "Teacher"
              : u.profile?.jobTitle || u.profile?.department || "Staff",
          email: u.email,
        })),
      students: store.students.filter(isEligibleStudent).map((s) => ({
        id: s.id,
        userId: s.userId || null,
        fullName: s.fullName,
        admissionNo: s.admissionNo,
        classLevelId: s.placement?.classLevelId || null,
        className: s.placement?.className || null,
        streamId: s.placement?.streamId || null,
        streamName: s.placement?.streamName || null,
      })),
    };
  },

  listActivities({
    type,
    termId,
    status,
    search,
    assignedToMe,
    page = 1,
    pageSize = 50,
  } = {}) {
    const store = readStore();
    const actor = getActor(store);
    const coordinator = isCoordinator(actor);
    const q = (search || "").trim().toLowerCase();

    const filtered = store.activities.filter((act) => {
      if (type && act.type !== type) return false;
      if (status && act.status !== status) return false;
      if (
        q &&
        !`${act.name} ${act.description || ""}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (termId) {
        const runsInTerm = store.activityTerms.some(
          (at) => at.activityId === act.id && at.termId === termId,
        );
        if (!runsInTerm) return false;
      }
      if (assignedToMe && !isAssignedStaff(store, act.id, actor)) {
        return false;
      }
      return true;
    });

    const items = filtered
      .slice((page - 1) * pageSize, page * pageSize)
      .map((act) => {
        const minClass = store.classes.find(
          (c) => c.id === act.minClassLevelId,
        );
        const staffList = store.activityStaff
          .filter((s) => s.activityId === act.id)
          .map((s) => decorateStaff(store, s));
        const activeMembersCount = store.activityMemberships.filter(
          (m) =>
            m.activityId === act.id &&
            m.status === "ACTIVE" &&
            (!termId || m.termId === termId),
        ).length;
        return {
          ...act,
          minClassLevelName: minClass?.name || null,
          terms: decorateTerms(store, act.id),
          staff: staffList,
          activeMembersCount,
          sessionsCount: store.activitySessions.filter(
            (s) => s.activityId === act.id,
          ).length,
          eventsCount: store.activityEvents.filter(
            (e) => e.activityId === act.id,
          ).length,
          canManage: coordinator || isAssignedStaff(store, act.id, actor),
        };
      });

    return {
      items,
      total: filtered.length,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(filtered.length / pageSize)),
    };
  },

  getActivity(activityId) {
    const store = readStore();
    const actor = getActor(store);
    const act = store.activities.find((a) => a.id === activityId);
    if (!act) throw new Error("Activity not found.");
    const minClass = store.classes.find((c) => c.id === act.minClassLevelId);

    return {
      ...act,
      minClassLevelName: minClass?.name || null,
      canManage: isCoordinator(actor) || isAssignedStaff(store, activityId, actor),
      isCoordinator: isCoordinator(actor),
      terms: decorateTerms(store, activityId),
      staff: store.activityStaff
        .filter((s) => s.activityId === activityId)
        .map((s) => decorateStaff(store, s)),
      members: store.activityMemberships
        .filter((m) => m.activityId === activityId)
        .map((m) => {
          const stu = store.students.find((s) => s.id === m.studentId);
          const term = store.terms.find((t) => t.id === m.termId);
          return {
            ...m,
            studentName: stu?.fullName || "Student",
            admissionNo: stu?.admissionNo || null,
            className: stu?.placement?.className || null,
            streamName: stu?.placement?.streamName || null,
            termName: term?.name || "Term",
          };
        }),
      sessions: store.activitySessions
        .filter((s) => s.activityId === activityId)
        .map((s) => {
          const term = store.terms.find((t) => t.id === s.termId);
          const attRows = store.activitySessionAttendance.filter(
            (a) => a.sessionId === s.id,
          );
          return {
            ...s,
            termName: term?.name || null,
            attendanceSummary: summarizeAttendance(attRows),
          };
        }),
      events: store.activityEvents
        .filter((e) => e.activityId === activityId)
        .map((e) => {
          const term = store.terms.find((t) => t.id === e.termId);
          const parts = store.eventParticipants.filter(
            (p) => p.eventId === e.id,
          );
          return {
            ...e,
            termName: term?.name || null,
            participantSummary: {
              total: parts.length,
              consented: parts.filter((p) => p.guardianConsent).length,
            },
          };
        }),
      achievements: store.achievements
        .filter((a) => a.activityId === activityId)
        .map((a) => {
          const stu = a.studentId
            ? store.students.find((s) => s.id === a.studentId)
            : null;
          const term = a.termId
            ? store.terms.find((t) => t.id === a.termId)
            : null;
          return {
            ...a,
            studentName: stu?.fullName || null,
            termName: term?.name || null,
          };
        }),
    };
  },

  createActivity(body) {
    const store = readStore();
    const actor = getActor(store);
    if (!isCoordinator(actor)) {
      throw new Error("Only coordinators or administrators can create activities.");
    }
    if (
      store.activities.some(
        (a) => a.name.toLowerCase() === body.name.trim().toLowerCase(),
      )
    ) {
      throw new Error("An activity with this name already exists.");
    }
    const created = {
      id: uid("dev-act"),
      schoolId: store.school.id,
      name: body.name.trim(),
      type: body.type,
      description: body.description || null,
      status: body.status || "ACTIVE",
      maxMembers: body.maxMembers ? Number(body.maxMembers) : null,
      minClassLevelId: body.minClassLevelId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.activities.push(created);
    for (const termId of body.termIds || []) {
      const term = store.terms.find((t) => t.id === termId);
      if (term) {
        store.activityTerms.push({
          id: uid("dev-at"),
          schoolId: store.school.id,
          activityId: created.id,
          academicYearId: term.academicYearId,
          termId: term.id,
        });
      }
    }
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "cocurricular_activity",
      entityId: created.id,
      activity: {
        category: "cocurricular",
        categoryLabel: "Co-curricular",
        title: "Created co-curricular activity",
        description: `${created.name} · ${created.type}`,
        href: `/cocurricular/${created.id}`,
      },
    });
    saveStore(store);
    return created;
  },

  updateActivity(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const act = store.activities.find((a) => a.id === activityId);
    if (!act) throw new Error("Activity not found.");
    Object.assign(act, {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.type !== undefined ? { type: body.type } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.maxMembers !== undefined
        ? { maxMembers: body.maxMembers ? Number(body.maxMembers) : null }
        : {}),
      ...(body.minClassLevelId !== undefined
        ? { minClassLevelId: body.minClassLevelId || null }
        : {}),
      updatedAt: new Date().toISOString(),
    });
    if (Array.isArray(body.termIds)) {
      store.activityTerms = store.activityTerms.filter(
        (at) => at.activityId !== activityId,
      );
      for (const termId of body.termIds) {
        const term = store.terms.find((t) => t.id === termId);
        if (term) {
          store.activityTerms.push({
            id: uid("dev-at"),
            schoolId: store.school.id,
            activityId,
            academicYearId: term.academicYearId,
            termId: term.id,
          });
        }
      }
    }
    saveStore(store);
    return act;
  },

  deleteActivity(activityId) {
    const store = readStore();
    const actor = getActor(store);
    if (!isCoordinator(actor)) {
      throw new Error("Only coordinators or administrators can delete activities.");
    }
    store.activities = store.activities.filter((a) => a.id !== activityId);
    store.activityTerms = store.activityTerms.filter(
      (at) => at.activityId !== activityId,
    );
    store.activityStaff = store.activityStaff.filter(
      (s) => s.activityId !== activityId,
    );
    store.activityMemberships = store.activityMemberships.filter(
      (m) => m.activityId !== activityId,
    );
    saveStore(store);
    return { deleted: true, id: activityId };
  },

  assignStaff(activityId, body) {
    const store = readStore();
    const actor = getActor(store);
    if (!isCoordinator(actor)) {
      throw new Error("Only coordinators can assign patrons or coaches.");
    }
    const duplicate = store.activityStaff.find(
      (s) =>
        s.activityId === activityId &&
        ((body.teacherId && s.teacherId === body.teacherId) ||
          (body.staffId && s.staffId === body.staffId)),
    );
    if (duplicate) {
      throw new Error("This staff member is already assigned to this activity.");
    }
    const created = {
      id: uid("dev-ast"),
      schoolId: store.school.id,
      activityId,
      teacherId: body.teacherId || null,
      staffId: body.staffId || null,
      role: body.role || "PATRON",
      createdAt: new Date().toISOString(),
    };
    store.activityStaff.push(created);
    saveStore(store);
    return decorateStaff(store, created);
  },

  removeStaff(activityId, staffAssignmentId) {
    const store = readStore();
    const actor = getActor(store);
    if (!isCoordinator(actor)) {
      throw new Error("Only coordinators can remove patrons or coaches.");
    }
    store.activityStaff = store.activityStaff.filter(
      (s) => !(s.activityId === activityId && s.id === staffAssignmentId),
    );
    saveStore(store);
    return { deleted: true, id: staffAssignmentId };
  },

  addMember(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const act = store.activities.find((a) => a.id === activityId);
    if (!act || act.status !== "ACTIVE") {
      throw new Error("Cannot add members to an inactive activity.");
    }
    const stu = store.students.find((s) => s.id === body.studentId);
    if (!stu || !isEligibleStudent(stu)) {
      throw new Error(
        "Only active, non-suspended enrolled students can join an activity.",
      );
    }
    if (
      store.activityMemberships.some(
        (m) =>
          m.activityId === activityId &&
          m.studentId === body.studentId &&
          m.termId === body.termId,
      )
    ) {
      throw new Error(
        "This student is already a member of this activity in the selected term.",
      );
    }
    const activeCount = store.activityMemberships.filter(
      (m) =>
        m.activityId === activityId &&
        m.termId === body.termId &&
        m.status === "ACTIVE",
    ).length;
    if (act.maxMembers && activeCount + 1 > act.maxMembers) {
      throw new Error(
        `This activity has reached its maximum capacity of ${act.maxMembers} members for the selected term.`,
      );
    }
    const created = {
      id: uid("dev-mem"),
      schoolId: store.school.id,
      activityId,
      studentId: body.studentId,
      termId: body.termId,
      role: body.role || "MEMBER",
      status: "ACTIVE",
      joinedAt: new Date().toISOString(),
      withdrawnAt: null,
    };
    store.activityMemberships.push(created);
    const warnings = computeMemberClashes(
      store,
      activityId,
      body.termId,
      stu.id,
      stu.fullName,
    );
    saveStore(store);
    return {
      membership: { ...created, studentName: stu.fullName },
      warnings,
    };
  },

  bulkAddMembers(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const act = store.activities.find((a) => a.id === activityId);
    if (!act || act.status !== "ACTIVE") {
      throw new Error("Cannot add members to an inactive activity.");
    }
    const candidates = store.students.filter((s) => {
      if (body.streamId && s.placement?.streamId !== body.streamId) return false;
      if (body.classLevelId && s.placement?.classLevelId !== body.classLevelId)
        return false;
      return true;
    });
    const eligible = candidates.filter(isEligibleStudent);
    const existingSet = new Set(
      store.activityMemberships
        .filter((m) => m.activityId === activityId && m.termId === body.termId)
        .map((m) => m.studentId),
    );
    const toInsert = eligible.filter((s) => !existingSet.has(s.id));
    const activeCount = store.activityMemberships.filter(
      (m) =>
        m.activityId === activityId &&
        m.termId === body.termId &&
        m.status === "ACTIVE",
    ).length;
    if (act.maxMembers && activeCount + toInsert.length > act.maxMembers) {
      throw new Error(
        `Adding ${toInsert.length} students exceeds the activity capacity (${act.maxMembers}).`,
      );
    }
    const warnings = [];
    for (const s of toInsert) {
      store.activityMemberships.push({
        id: uid("dev-mem"),
        schoolId: store.school.id,
        activityId,
        studentId: s.id,
        termId: body.termId,
        role: body.role || "MEMBER",
        status: "ACTIVE",
        joinedAt: new Date().toISOString(),
        withdrawnAt: null,
      });
      warnings.push(
        ...computeMemberClashes(store, activityId, body.termId, s.id, s.fullName),
      );
    }
    saveStore(store);
    return {
      addedCount: toInsert.length,
      skippedAlreadyEnrolled: eligible.length - toInsert.length,
      skippedIneligible: candidates.length - eligible.length,
      warnings,
    };
  },

  updateMember(activityId, membershipId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const mem = store.activityMemberships.find(
      (m) => m.activityId === activityId && m.id === membershipId,
    );
    if (!mem) throw new Error("Activity membership not found.");
    if (body.role !== undefined) mem.role = body.role;
    if (body.status !== undefined) {
      mem.status = body.status;
      mem.withdrawnAt =
        body.status === "WITHDRAWN" ? new Date().toISOString() : null;
    }
    saveStore(store);
    return mem;
  },

  withdrawMember(activityId, membershipId) {
    return this.updateMember(activityId, membershipId, { status: "WITHDRAWN" });
  },

  createSession(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    if (body.endTime <= body.startTime) {
      throw new Error("Session end time must be after start time.");
    }
    const created = {
      id: uid("dev-ses"),
      schoolId: store.school.id,
      activityId,
      termId: body.termId || null,
      date: body.date,
      startTime: String(body.startTime).slice(0, 5),
      endTime: String(body.endTime).slice(0, 5),
      venue: body.venue,
      notes: body.notes || null,
      createdAt: new Date().toISOString(),
    };
    store.activitySessions.unshift(created);
    const memberIds = new Set(
      store.activityMemberships
        .filter((m) => m.activityId === activityId && m.status === "ACTIVE")
        .map((m) => m.studentId),
    );
    const warnings = [];
    for (const other of store.activitySessions) {
      if (other.activityId === activityId || other.date !== created.date) {
        continue;
      }
      if (
        !timesOverlap(
          created.startTime,
          created.endTime,
          other.startTime,
          other.endTime,
        )
      ) {
        continue;
      }
      const overlapping = store.activityMemberships
        .filter(
          (m) =>
            m.activityId === other.activityId &&
            m.status === "ACTIVE" &&
            memberIds.has(m.studentId),
        )
        .map(
          (m) =>
            store.students.find((s) => s.id === m.studentId)?.fullName ||
            "Student",
        );
      if (overlapping.length) {
        const otherAct = store.activities.find(
          (a) => a.id === other.activityId,
        );
        warnings.push({
          type: "SESSION_CLASH",
          date: other.date,
          startTime: other.startTime,
          endTime: other.endTime,
          conflictingActivityId: other.activityId,
          conflictingActivityName: otherAct?.name || "Another activity",
          studentCount: overlapping.length,
          students: overlapping.slice(0, 5),
          message: `${overlapping.length} student(s) have an overlapping session for ${otherAct?.name || "another activity"} on ${other.date} (${other.startTime}–${other.endTime}).`,
        });
      }
    }
    saveStore(store);
    return { session: created, warnings };
  },

  deleteSession(activityId, sessionId) {
    const store = readStore();
    assertCanManage(store, activityId);
    store.activitySessions = store.activitySessions.filter(
      (s) => !(s.activityId === activityId && s.id === sessionId),
    );
    store.activitySessionAttendance = store.activitySessionAttendance.filter(
      (a) => a.sessionId !== sessionId,
    );
    saveStore(store);
    return { deleted: true, id: sessionId };
  },

  getSessionAttendance(sessionId) {
    const store = readStore();
    const session = store.activitySessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Activity session not found.");
    const activity = store.activities.find((a) => a.id === session.activityId);
    const marked = store.activitySessionAttendance.filter(
      (a) => a.sessionId === sessionId,
    );
    const markedMap = new Map(marked.map((m) => [m.studentId, m]));
    const members = store.activityMemberships.filter(
      (m) =>
        m.activityId === session.activityId &&
        m.status === "ACTIVE" &&
        (!session.termId || m.termId === session.termId),
    );
    const roster = members.map((m) => {
      const stu = store.students.find((s) => s.id === m.studentId);
      const record = markedMap.get(m.studentId);
      return {
        studentId: m.studentId,
        studentName: stu?.fullName || "Student",
        admissionNo: stu?.admissionNo || null,
        role: m.role,
        status: record?.status || null,
        markedAt: record?.markedAt || null,
      };
    });
    return {
      session: {
        ...session,
        activityName: activity?.name || "Activity",
        activityType: activity?.type || "CLUB",
      },
      summary: summarizeAttendance(marked),
      roster,
    };
  },

  recordSessionAttendance(sessionId, body) {
    const store = readStore();
    const session = store.activitySessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Activity session not found.");
    assertCanManage(store, session.activityId);
    const now = new Date().toISOString();
    for (const rec of body.records || []) {
      const existing = store.activitySessionAttendance.find(
        (a) => a.sessionId === sessionId && a.studentId === rec.studentId,
      );
      if (existing) {
        existing.status = rec.status;
        existing.markedAt = now;
      } else {
        store.activitySessionAttendance.push({
          id: uid("dev-att"),
          schoolId: store.school.id,
          sessionId,
          studentId: rec.studentId,
          status: rec.status,
          markedAt: now,
        });
      }
    }
    saveStore(store);
    return this.getSessionAttendance(sessionId);
  },

  createEvent(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const created = {
      id: uid("dev-evt"),
      schoolId: store.school.id,
      activityId,
      termId: body.termId || null,
      title: body.title,
      type: body.type,
      date: body.date,
      venue: body.venue,
      opponentOrHost: body.opponentOrHost || null,
      level: body.level || "INTRA_SCHOOL",
      result: body.result || null,
      notes: body.notes || null,
      notifiedAt: body.notify ? new Date().toISOString() : null,
    };
    store.activityEvents.unshift(created);
    saveStore(store);
    return {
      event: created,
      notification: body.notify
        ? { notifiedAt: created.notifiedAt, recipientCount: 4, deliveredCount: 4, skippedCount: 0 }
        : null,
    };
  },

  updateEvent(activityId, eventId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const evt = store.activityEvents.find(
      (e) => e.activityId === activityId && e.id === eventId,
    );
    if (!evt) throw new Error("Event not found.");
    Object.assign(evt, body);
    saveStore(store);
    return evt;
  },

  deleteEvent(activityId, eventId) {
    const store = readStore();
    assertCanManage(store, activityId);
    store.activityEvents = store.activityEvents.filter(
      (e) => !(e.activityId === activityId && e.id === eventId),
    );
    store.eventParticipants = store.eventParticipants.filter(
      (p) => p.eventId !== eventId,
    );
    saveStore(store);
    return { deleted: true, id: eventId };
  },

  notifyEvent(activityId, eventId) {
    const store = readStore();
    assertCanManage(store, activityId);
    const evt = store.activityEvents.find(
      (e) => e.activityId === activityId && e.id === eventId,
    );
    if (!evt) throw new Error("Event not found.");
    evt.notifiedAt = new Date().toISOString();
    const parts = store.eventParticipants.filter((p) => p.eventId === eventId);
    saveStore(store);
    return {
      notifiedAt: evt.notifiedAt,
      recipientCount: Math.max(1, parts.length),
      deliveredCount: Math.max(1, parts.length),
      skippedCount: 0,
    };
  },

  listEventParticipants(eventId) {
    const store = readStore();
    const evt = store.activityEvents.find((e) => e.id === eventId);
    if (!evt) throw new Error("Event not found.");
    const act = store.activities.find((a) => a.id === evt.activityId);
    const parts = store.eventParticipants
      .filter((p) => p.eventId === eventId)
      .map((p) => {
        const stu = store.students.find((s) => s.id === p.studentId);
        return {
          ...p,
          studentName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || null,
        };
      });
    return {
      event: { ...evt, activityName: act?.name || "Activity" },
      participants: parts,
    };
  },

  addEventParticipant(eventId, body) {
    const store = readStore();
    const evt = store.activityEvents.find((e) => e.id === eventId);
    if (!evt) throw new Error("Event not found.");
    assertCanManage(store, evt.activityId);
    const stu = store.students.find((s) => s.id === body.studentId);
    if (!stu || !isEligibleStudent(stu)) {
      throw new Error("Only active students can participate in events.");
    }
    if (
      store.eventParticipants.some(
        (p) => p.eventId === eventId && p.studentId === body.studentId,
      )
    ) {
      throw new Error("Student is already added to this event.");
    }
    const created = {
      id: uid("dev-ep"),
      schoolId: store.school.id,
      eventId,
      studentId: body.studentId,
      roleOrPosition: body.roleOrPosition || null,
      guardianConsent: Boolean(body.guardianConsent),
    };
    store.eventParticipants.push(created);
    saveStore(store);
    return { ...created, studentName: stu.fullName, admissionNo: stu.admissionNo };
  },

  updateEventParticipant(eventId, participantId, body) {
    const store = readStore();
    const evt = store.activityEvents.find((e) => e.id === eventId);
    if (!evt) throw new Error("Event not found.");
    assertCanManage(store, evt.activityId);
    const part = store.eventParticipants.find(
      (p) => p.eventId === eventId && p.id === participantId,
    );
    if (!part) throw new Error("Event participant not found.");
    if (body.roleOrPosition !== undefined)
      part.roleOrPosition = body.roleOrPosition;
    if (body.guardianConsent !== undefined)
      part.guardianConsent = Boolean(body.guardianConsent);
    saveStore(store);
    return part;
  },

  removeEventParticipant(eventId, participantId) {
    const store = readStore();
    const evt = store.activityEvents.find((e) => e.id === eventId);
    if (!evt) throw new Error("Event not found.");
    assertCanManage(store, evt.activityId);
    store.eventParticipants = store.eventParticipants.filter(
      (p) => !(p.eventId === eventId && p.id === participantId),
    );
    saveStore(store);
    return { deleted: true, id: participantId };
  },

  createActivityAchievement(activityId, body) {
    const store = readStore();
    assertCanManage(store, activityId);
    const act = store.activities.find((a) => a.id === activityId);
    const stu = body.studentId
      ? store.students.find((s) => s.id === body.studentId)
      : null;
    const created = {
      id: uid("dev-ach"),
      schoolId: store.school.id,
      studentId: body.studentId || null,
      activityId,
      eventId: body.eventId || null,
      termId: body.termId || null,
      title: body.title,
      level: body.level || "INTRA_SCHOOL",
      position: body.position || null,
      date: body.date,
      notes: body.notes || null,
    };
    store.achievements.unshift(created);
    saveStore(store);
    return {
      ...created,
      studentName: stu?.fullName || null,
      activityName: act?.name || null,
    };
  },

  getStudentActivities(studentId) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student not found.");

    const memberships = store.activityMemberships
      .filter((m) => m.studentId === studentId)
      .map((m) => {
        const act = store.activities.find((a) => a.id === m.activityId);
        const term = store.terms.find((t) => t.id === m.termId);
        return {
          ...m,
          activityName: act?.name || "Activity",
          activityType: act?.type || "CLUB",
          activityStatus: act?.status || "ACTIVE",
          termName: term?.name || "Term",
          academicYearName: term?.academicYearName || "",
        };
      });

    const activeIds = new Set(
      memberships.filter((m) => m.status === "ACTIVE").map((m) => m.activityId),
    );
    const today = new Date().toISOString().slice(0, 10);
    const upcomingSessions = store.activitySessions
      .filter((s) => activeIds.has(s.activityId) && s.date >= today)
      .map((s) => ({
        ...s,
        activityName:
          store.activities.find((a) => a.id === s.activityId)?.name || "",
      }));

    const studentPartMap = new Map(
      store.eventParticipants
        .filter((p) => p.studentId === studentId)
        .map((p) => [p.eventId, p]),
    );
    const events = store.activityEvents
      .filter((e) => studentPartMap.has(e.id) || (activeIds.has(e.activityId) && e.date >= today))
      .map((e) => {
        const part = studentPartMap.get(e.id);
        return {
          ...e,
          activityName:
            store.activities.find((a) => a.id === e.activityId)?.name || "",
          isParticipant: Boolean(part),
          roleOrPosition: part?.roleOrPosition || null,
          guardianConsent: part?.guardianConsent ?? false,
        };
      });

    const attendanceRows = store.activitySessionAttendance
      .filter((a) => a.studentId === studentId)
      .map((a) => {
        const ses = store.activitySessions.find((s) => s.id === a.sessionId);
        const act = ses
          ? store.activities.find((ac) => ac.id === ses.activityId)
          : null;
        return {
          ...a,
          date: ses?.date || "",
          activityId: ses?.activityId || "",
          activityName: act?.name || "",
        };
      });

    const attendanceSummary = summarizeAttendance(attendanceRows);
    const studentAchievements = store.achievements
      .filter((a) => a.studentId === studentId)
      .map((a) => ({
        ...a,
        activityName:
          store.activities.find((ac) => ac.id === a.activityId)?.name || null,
        termName: store.terms.find((t) => t.id === a.termId)?.name || null,
      }));

    return {
      student: {
        id: student.id,
        fullName: student.fullName,
        admissionNo: student.admissionNo,
      },
      memberships,
      upcomingSessions,
      events,
      attendanceSummary,
      attendanceRecords: attendanceRows,
      achievements: studentAchievements,
      reportCardSection: {
        sectionTitle: "Co-curricular participation & achievements",
        participations: memberships.filter((m) => m.status === "ACTIVE"),
        achievements: studentAchievements,
        attendanceRate: attendanceSummary.rate,
        sessionsAttended: attendanceSummary.present,
        sessionsRecorded: attendanceSummary.total,
      },
    };
  },

  listParentChildren() {
    const store = readStore();
    const actor = getActor(store);
    const parent = store.parents.find((p) => p.userId === actor?.id);
    const childIds = parent
      ? parent.studentIds
      : actor?.role === "PARENT"
        ? ["dev-stu-1"]
        : [];
    return store.students
      .filter((s) => childIds.includes(s.id))
      .map((s) => ({
        id: s.id,
        fullName: s.fullName,
        admissionNo: s.admissionNo,
        className: s.placement?.className || null,
        streamName: s.placement?.streamName || null,
      }));
  },

  getParentChildActivities(studentId) {
    return this.getStudentActivities(studentId);
  },

  getPatronDashboard() {
    const store = readStore();
    const actor = getActor(store);
    const coordinator = isCoordinator(actor);
    const list = this.listActivities({
      assignedToMe: !coordinator,
      status: "ACTIVE",
    }).items;
    const activityIds = new Set(list.map((a) => a.id));
    const today = new Date().toISOString().slice(0, 10);
    const markedSet = new Set(
      store.activitySessionAttendance.map((a) => a.sessionId),
    );
    const upcomingSessions = store.activitySessions
      .filter((s) => activityIds.has(s.activityId) && s.date >= today)
      .map((s) => ({
        ...s,
        activityName:
          store.activities.find((a) => a.id === s.activityId)?.name || "",
        hasAttendance: markedSet.has(s.id),
      }));
    const upcomingEvents = store.activityEvents
      .filter((e) => activityIds.has(e.activityId) && e.date >= today)
      .map((e) => ({
        ...e,
        activityName:
          store.activities.find((a) => a.id === e.activityId)?.name || "",
      }));
    return {
      activities: list,
      upcomingSessions,
      upcomingEvents,
      pendingAttendanceCount: upcomingSessions.filter((s) => !s.hasAttendance)
        .length,
    };
  },

  getReports({ termId, activityId, classLevelId } = {}) {
    const store = readStore();
    const activityList = store.activities.filter(
      (a) => !activityId || a.id === activityId,
    );
    const memberships = store.activityMemberships.filter(
      (m) =>
        m.status === "ACTIVE" &&
        (!termId || m.termId === termId) &&
        (!activityId || m.activityId === activityId),
    );
    const sessions = store.activitySessions.filter(
      (s) =>
        (!termId || s.termId === termId) &&
        (!activityId || s.activityId === activityId),
    );
    const sessionActivityMap = new Map(
      store.activitySessions.map((s) => [s.id, s]),
    );
    const attRows = store.activitySessionAttendance.filter((a) => {
      const ses = sessionActivityMap.get(a.sessionId);
      if (!ses) return false;
      if (termId && ses.termId !== termId) return false;
      if (activityId && ses.activityId !== activityId) return false;
      return true;
    });
    const achRows = store.achievements.filter(
      (a) =>
        (!termId || a.termId === termId) &&
        (!activityId || a.activityId === activityId),
    );
    const activeStudents = store.students.filter(
      (s) =>
        isEligibleStudent(s) &&
        (!classLevelId || s.placement?.classLevelId === classLevelId),
    );
    const participatingSet = new Set(memberships.map((m) => m.studentId));

    const byActivity = activityList.map((act) => {
      const actMembers = new Set(
        memberships
          .filter((m) => m.activityId === act.id)
          .map((m) => m.studentId),
      );
      const actAtt = attRows.filter(
        (a) => sessionActivityMap.get(a.sessionId)?.activityId === act.id,
      );
      const summary = summarizeAttendance(actAtt);
      return {
        activityId: act.id,
        name: act.name,
        type: act.type,
        status: act.status,
        maxMembers: act.maxMembers,
        memberCount: actMembers.size,
        sessionsCount: sessions.filter((s) => s.activityId === act.id).length,
        attendanceRate: summary.rate,
        attendanceRecorded: summary.total,
        achievementsCount: achRows.filter((a) => a.activityId === act.id)
          .length,
      };
    });

    const byClass = store.classes
      .filter((c) => !classLevelId || c.id === classLevelId)
      .map((cls) => {
        const clsStudents = activeStudents.filter(
          (s) => s.placement?.classLevelId === cls.id,
        );
        const participating = clsStudents.filter((s) =>
          participatingSet.has(s.id),
        ).length;
        return {
          classLevelId: cls.id,
          className: cls.name,
          totalStudents: clsStudents.length,
          participatingStudents: participating,
          participationRate:
            clsStudents.length > 0
              ? Math.round((participating / clsStudents.length) * 1000) / 10
              : 0,
        };
      });

    const overallAttendance = summarizeAttendance(attRows);
    const studentsWithoutActivity = activeStudents
      .filter((s) => !participatingSet.has(s.id))
      .map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        fullName: s.fullName,
        className: s.placement?.className || null,
        streamName: s.placement?.streamName || null,
        classLevelId: s.placement?.classLevelId || null,
        streamId: s.placement?.streamId || null,
      }));

    return {
      summary: {
        totalActivities: activityList.length,
        activeActivities: activityList.filter((a) => a.status === "ACTIVE")
          .length,
        participatingStudents: participatingSet.size,
        totalActiveStudents: activeStudents.length,
        participationRate:
          activeStudents.length > 0
            ? Math.round(
                (participatingSet.size / activeStudents.length) * 1000,
              ) / 10
            : 0,
        overallAttendanceRate: overallAttendance.rate,
        achievementsCount: achRows.length,
        studentsWithoutActivityCount: studentsWithoutActivity.length,
      },
      byActivity,
      byClass,
      attendance: overallAttendance,
      achievements: achRows.map((a) => ({
        ...a,
        studentName: a.studentId
          ? store.students.find((s) => s.id === a.studentId)?.fullName || null
          : null,
        activityName:
          store.activities.find((ac) => ac.id === a.activityId)?.name || null,
        termName: store.terms.find((t) => t.id === a.termId)?.name || null,
      })),
      studentsWithoutActivity,
    };
  },
};
