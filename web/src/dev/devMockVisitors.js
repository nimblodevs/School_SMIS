// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful development mock handlers for the Visitor Management module.

import {
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";
import { devMockAttendanceV2Api } from "./devMockAttendance.js";

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
}

function getActor(store) {
  return store.currentUser || { id: "dev-user-admin-001", role: "ADMIN" };
}

function canViewFullId(actor) {
  return ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(actor?.role);
}

function maskId(idNumber) {
  const clean = String(idNumber || "").trim();
  if (!clean) return null;
  if (clean.length <= 4) return "*".repeat(clean.length);
  return `${"*".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

function formatIdForActor(idNumber, actor) {
  const clean = String(idNumber || "").trim();
  if (!clean) return { idNumber: null, maskedIdNumber: null, idNumberMasked: false };
  const masked = maskId(clean);
  if (canViewFullId(actor)) {
    return { idNumber: clean, maskedIdNumber: masked, idNumberMasked: false };
  }
  return { idNumber: masked, maskedIdNumber: masked, idNumberMasked: true };
}

function isAdminOrManager(actor) {
  return ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(actor?.role);
}

function isGateOperator(actor) {
  return (
    ["SUPER_ADMIN", "ADMIN", "MANAGER", "BRANCH_ADMIN"].includes(actor?.role) ||
    (actor?.role === "STAFF" &&
      Array.isArray(actor?.modulePermissions) &&
      actor.modulePermissions.includes("VISITORS"))
  );
}

function assertRoleAllowed(store, allowedCheck, message = "Permission denied.") {
  const actor = getActor(store);
  if (!allowedCheck(actor)) {
    throw new Error(message);
  }
  return actor;
}

function normalizeId(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function syncLifecycle(store, { runRetention = false } = {}) {
  const settings = store.visitorSettings || {
    noShowWindowMinutes: 60,
    retentionDays: 365,
    eodFlagHour: 18,
    badgePrefix: "VIS",
    nextBadgeSequence: 45,
  };
  const now = new Date();
  let noShowMarked = 0;
  let eodFlagged = 0;

  for (const visit of store.visits) {
    if (visit.status === "EXPECTED" && visit.expectedAt) {
      const expMs = new Date(visit.expectedAt).getTime();
      if (!Number.isNaN(expMs) && expMs + settings.noShowWindowMinutes * 60_000 <= now.getTime()) {
        visit.status = "NO_SHOW";
        visit.noShowMarkedAt = now.toISOString();
        visit.updatedAt = now.toISOString();
        noShowMarked += 1;
      }
    }
    if (visit.status === "CHECKED_IN" && visit.checkInAt && !visit.flaggedUnclosedAt) {
      const checkInDate = new Date(visit.checkInAt);
      const cutoff = new Date(checkInDate);
      cutoff.setUTCHours(settings.eodFlagHour, 0, 0, 0);
      if (cutoff.getTime() <= checkInDate.getTime()) {
        cutoff.setUTCDate(cutoff.getUTCDate() + 1);
      }
      if (now.getTime() >= cutoff.getTime()) {
        visit.flaggedUnclosedAt = now.toISOString();
        visit.updatedAt = now.toISOString();
        eodFlagged += 1;
      }
    }
  }

  let retentionPruned = 0;
  if (runRetention) {
    const cutoffMs = now.getTime() - settings.retentionDays * 86_400_000;
    const before = store.visits.length;
    store.visits = store.visits.filter(
      (v) =>
        v.status === "CHECKED_IN" ||
        new Date(v.createdAt || v.checkInAt || now).getTime() >= cutoffMs,
    );
    retentionPruned = before - store.visits.length;
  }

  return { noShowMarked, eodFlagged, retentionPruned };
}

function decorateVisit(store, visit, actor) {
  const visitor = store.visitors.find((v) => v.id === visit.visitorId);
  const purpose = store.visitPurposes.find((p) => p.id === visit.purposeId);
  const hostStaff = visit.hostStaffId
    ? store.users.find((u) => u.id === visit.hostStaffId)
    : null;
  const hostStudent = visit.hostStudentId
    ? store.students.find((s) => s.id === visit.hostStudentId)
    : null;
  const idView = formatIdForActor(visitor?.idNumber, actor);
  const checkedInUser = visit.checkedInBy
    ? store.users.find((u) => u.id === visit.checkedInBy)
    : null;
  const checkedOutUser = visit.checkedOutBy
    ? store.users.find((u) => u.id === visit.checkedOutBy)
    : null;

  return {
    ...visit,
    visitorName: visitor?.fullName || "Visitor",
    visitorPhone: visitor?.phone || null,
    visitorEmail: visitor?.email || null,
    visitorCompany: visitor?.company || null,
    visitorIdType: visitor?.idType || "NATIONAL_ID",
    visitorIdNumber: idView.idNumber,
    visitorIdNumberMasked: idView.maskedIdNumber,
    idNumberMasked: idView.idNumberMasked,
    visitorBlacklisted: Boolean(visitor?.isBlacklisted),
    purposeName: purpose?.name || "OTHER",
    purposeLabel: purpose?.label || "Other",
    hostName: hostStaff?.fullName || null,
    hostRole: hostStaff?.role || null,
    hostStudentName: hostStudent
      ? [hostStudent.firstName, hostStudent.middleName, hostStudent.lastName]
          .filter(Boolean)
          .join(" ")
      : null,
    hostStudentAdmissionNo: hostStudent?.admissionNo || null,
    checkedInByName: checkedInUser?.fullName || null,
    checkedOutByName: checkedOutUser?.fullName || null,
  };
}

function serializeVisitor(visitor, actor) {
  const idView = formatIdForActor(visitor.idNumber, actor);
  return {
    ...visitor,
    idNumber: idView.idNumber,
    maskedIdNumber: idView.maskedIdNumber,
    idNumberMasked: idView.idNumberMasked,
  };
}

function serializeGuardian(guardian, actor) {
  const idView = formatIdForActor(guardian.idNumber, actor);
  return {
    ...guardian,
    idNumber: idView.idNumber,
    maskedIdNumber: idView.maskedIdNumber,
    idNumberMasked: idView.idNumberMasked,
  };
}

function resolveOrCreateVisitor(store, input, actor) {
  if (input.visitorId) {
    const existing = store.visitors.find((v) => v.id === input.visitorId);
    if (!existing) throw new Error("Visitor record not found.");
    return existing;
  }
  const normalized = normalizeId(input.idNumber);
  const existing = store.visitors.find(
    (v) => normalizeId(v.idNumber) === normalized,
  );
  if (existing) return existing;

  const created = {
    id: uid("dev-vis"),
    schoolId: store.school.id,
    fullName: input.fullName.trim(),
    idType: input.idType || "NATIONAL_ID",
    idNumber: normalized,
    phone: input.phone.trim(),
    email: input.email || null,
    company: input.company || null,
    photoUrl: input.photoUrl || null,
    isBlacklisted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.visitors.unshift(created);
  prependAuditActivity(store, {
    action: "CREATE",
    entityType: "VISITOR",
    entityId: created.id,
    description: `Registered visitor ${created.fullName}`,
    actorId: actor.id,
  });
  return created;
}

function allocateBadge(store, requestedBadge) {
  if (requestedBadge && String(requestedBadge).trim()) {
    return String(requestedBadge).trim().toUpperCase();
  }
  const settings = store.visitorSettings;
  const seq = Number(settings.nextBadgeSequence || 1);
  const badge = `${settings.badgePrefix || "VIS"}-${String(seq).padStart(4, "0")}`;
  settings.nextBadgeSequence = seq + 1;
  return badge;
}

export const devMockVisitorsApi = {
  getMetadata() {
    const store = readStore();
    const actor = getActor(store);
    const isParent = actor?.role === "PARENT";
    return {
      purposes: store.visitPurposes,
      hosts: isParent
        ? []
        : store.users
            .filter(
              (u) =>
                u.isActive !== false &&
                ["ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER", "STAFF"].includes(
                  u.role,
                ),
            )
            .map((u) => ({
              id: u.id,
              fullName: u.fullName,
              email: u.email,
              role: u.role,
              branchId: u.branchId,
            })),
      students: isParent
        ? []
        : store.students
            .filter((s) => s.isActive && s.lifecycleStatus === "ACTIVE")
            .map((s) => ({
              id: s.id,
              fullName: [s.firstName, s.middleName, s.lastName]
                .filter(Boolean)
                .join(" "),
              admissionNo: s.admissionNo,
            })),
      settings: {
        noShowWindowMinutes: store.visitorSettings.noShowWindowMinutes,
        retentionDays: store.visitorSettings.retentionDays,
        eodFlagHour: store.visitorSettings.eodFlagHour,
        badgePrefix: store.visitorSettings.badgePrefix,
      },
      capabilities: {
        canViewFullId: canViewFullId(actor),
        canManageBlacklist: isAdminOrManager(actor),
        canManageSettings: isAdminOrManager(actor),
        isGateOperator: isGateOperator(actor),
      },
    };
  },

  searchVisitors({ search, idNumber, page = 1, pageSize = 25 } = {}) {
    const store = readStore();
    const actor = assertRoleAllowed(
      store,
      (a) => isGateOperator(a) || a?.role === "TEACHER",
      "You do not have access to visitor lookups.",
    );
    let rows = [...store.visitors];
    if (idNumber) {
      const normalized = normalizeId(idNumber);
      rows = rows.filter((v) => normalizeId(v.idNumber) === normalized);
    } else if (search?.trim()) {
      const needle = search.trim().toLowerCase();
      rows = rows.filter((v) =>
        [v.fullName, v.phone, v.idNumber, v.company]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(needle)),
      );
    }
    const start = (page - 1) * pageSize;
    return {
      visitors: rows.slice(start, start + pageSize).map((v) => serializeVisitor(v, actor)),
      pagination: { page, pageSize, total: rows.length },
    };
  },

  createVisitor(body) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isGateOperator);
    const normalized = normalizeId(body.idNumber);
    const existing = store.visitors.find(
      (v) => normalizeId(v.idNumber) === normalized,
    );
    if (existing) {
      return { visitor: serializeVisitor(existing, actor), reused: true };
    }
    const created = resolveOrCreateVisitor(store, body, actor);
    saveStore(store);
    return { visitor: serializeVisitor(created, actor), reused: false };
  },

  updateVisitor(visitorId, body) {
    const store = readStore();
    const actor = assertRoleAllowed(
      store,
      isGateOperator,
      "Only reception or admin staff can update visitor records.",
    );
    const visitor = store.visitors.find((v) => v.id === visitorId);
    if (!visitor) throw new Error("Visitor not found.");
    if (body.idNumber !== undefined) {
      const normalized = normalizeId(body.idNumber);
      const conflict = store.visitors.find(
        (v) => v.id !== visitorId && normalizeId(v.idNumber) === normalized,
      );
      if (conflict) {
        throw new Error("Another visitor already uses that ID number.");
      }
      visitor.idNumber = normalized;
    }
    if (body.fullName !== undefined) visitor.fullName = body.fullName.trim();
    if (body.idType !== undefined) visitor.idType = body.idType;
    if (body.phone !== undefined) visitor.phone = body.phone.trim();
    if (body.email !== undefined) visitor.email = body.email || null;
    if (body.company !== undefined) visitor.company = body.company || null;
    visitor.updatedAt = new Date().toISOString();
    saveStore(store);
    return serializeVisitor(visitor, actor);
  },

  listVisits({
    date,
    fromDate,
    toDate,
    status,
    hostStaffId,
    purposeId,
    search,
    flaggedOnly,
    page = 1,
    pageSize = 30,
  } = {}) {
    const store = readStore();
    const actor = getActor(store);
    if (!isGateOperator(actor) && actor?.role !== "TEACHER") {
      throw new Error("You do not have permission to view visits.");
    }
    syncLifecycle(store);
    saveStore(store);

    let list = store.visits.map((v) => decorateVisit(store, v, actor));
    if (actor?.role === "TEACHER") {
      list = list.filter((v) => v.hostStaffId === actor.id);
    }
    if (status) list = list.filter((v) => v.status === status);
    if (hostStaffId && actor?.role !== "TEACHER") {
      list = list.filter((v) => v.hostStaffId === hostStaffId);
    }
    if (purposeId) list = list.filter((v) => v.purposeId === purposeId);
    if (flaggedOnly) {
      list = list.filter(
        (v) => v.status === "CHECKED_IN" && Boolean(v.flaggedUnclosedAt),
      );
    }
    if (date) {
      list = list.filter((v) => {
        const ref = String(v.checkInAt || v.expectedAt || v.createdAt || "").slice(
          0,
          10,
        );
        return ref === date;
      });
    } else if (fromDate || toDate) {
      list = list.filter((v) => {
        const ref = String(v.checkInAt || v.expectedAt || v.createdAt || "").slice(
          0,
          10,
        );
        if (fromDate && ref < fromDate) return false;
        if (toDate && ref > toDate) return false;
        return true;
      });
    }
    if (search?.trim()) {
      const needle = search.trim().toLowerCase();
      list = list.filter((v) =>
        [
          v.visitorName,
          v.visitorPhone,
          v.visitorCompany,
          v.badgeNumber,
          v.hostName,
          v.purposeLabel,
          v.vehiclePlate,
        ]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(needle)),
      );
    }

    list.sort((a, b) =>
      String(b.checkInAt || b.expectedAt || b.createdAt).localeCompare(
        String(a.checkInAt || a.expectedAt || a.createdAt),
      ),
    );
    const start = (page - 1) * pageSize;
    return {
      visits: list.slice(start, start + pageSize),
      pagination: { page, pageSize, total: list.length },
    };
  },

  listOnSiteVisits() {
    const store = readStore();
    const actor = getActor(store);
    if (!isGateOperator(actor) && actor?.role !== "TEACHER") {
      throw new Error("You do not have permission to view on-site visitors.");
    }
    syncLifecycle(store);
    saveStore(store);

    const isTeacher = actor?.role === "TEACHER";
    const scopedVisits = store.visits.filter(
      (v) => !isTeacher || v.hostStaffId === actor.id,
    );
    const todayKey = new Date().toISOString().slice(0, 10);

    const visits = scopedVisits
      .filter((v) => v.status === "CHECKED_IN")
      .sort((a, b) => String(b.checkInAt).localeCompare(String(a.checkInAt)))
      .map((v) => decorateVisit(store, v, actor));

    const expectedTodayCount = scopedVisits.filter(
      (v) =>
        v.status === "EXPECTED" &&
        String(v.expectedAt || v.createdAt || "").slice(0, 10) === todayKey,
    ).length;

    const checkedOutTodayCount = scopedVisits.filter(
      (v) =>
        v.status === "CHECKED_OUT" &&
        String(v.checkOutAt || v.updatedAt || "").slice(0, 10) === todayKey,
    ).length;

    return {
      visits,
      summary: {
        onSiteCount: visits.length,
        flaggedUnclosedCount: visits.filter((v) =>
          Boolean(v.flaggedUnclosedAt),
        ).length,
        expectedTodayCount,
        checkedOutTodayCount,
      },
    };
  },

  preRegisterVisit(body) {
    const store = readStore();
    const actor = assertRoleAllowed(
      store,
      (a) => isGateOperator(a) || a?.role === "TEACHER",
      "You do not have permission to pre-register visitors.",
    );
    const hostStaffId =
      actor.role === "TEACHER" ? actor.id : body.hostStaffId || null;
    const visitor = resolveOrCreateVisitor(store, body, actor);
    if (visitor.isBlacklisted) {
      throw new Error(
        `Cannot pre-register ${visitor.fullName}: visitor is currently on the school watchlist.`,
      );
    }

    const created = {
      id: uid("dev-vst"),
      schoolId: store.school.id,
      visitorId: visitor.id,
      purposeId: body.purposeId,
      hostStaffId,
      hostStudentId: body.hostStudentId || null,
      status: "EXPECTED",
      expectedAt: new Date(body.expectedAt).toISOString(),
      checkInAt: null,
      checkOutAt: null,
      badgeNumber: null,
      vehiclePlate: body.vehiclePlate || null,
      itemsDeclared: body.itemsDeclared || null,
      notes: body.notes || null,
      denialReason: null,
      flaggedUnclosedAt: null,
      noShowMarkedAt: null,
      hostNotifiedAt: null,
      preRegisteredBy: actor.id,
      checkedInBy: null,
      checkedOutBy: null,
      deniedBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.visits.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "VISIT_PRE_REGISTRATION",
      entityId: created.id,
      description: `Pre-registered visitor ${visitor.fullName}`,
      actorId: actor.id,
    });
    saveStore(store);
    return decorateVisit(store, created, actor);
  },

  walkInCheckIn(body) {
    const store = readStore();
    const actor = assertRoleAllowed(
      store,
      isGateOperator,
      "Only reception or admin staff can check in walk-in visitors.",
    );
    const visitor = resolveOrCreateVisitor(store, body, actor);
    const activeWatchlist = store.visitorBlacklist.find(
      (b) => b.visitorId === visitor.id && !b.removedAt,
    );
    if (visitor.isBlacklisted || activeWatchlist) {
      const reason = activeWatchlist?.reason || "Flagged on school watchlist";
      store.visits.unshift({
        id: uid("dev-vst"),
        schoolId: store.school.id,
        visitorId: visitor.id,
        purposeId: body.purposeId,
        hostStaffId: body.hostStaffId || null,
        hostStudentId: body.hostStudentId || null,
        status: "DENIED",
        expectedAt: null,
        checkInAt: null,
        checkOutAt: null,
        badgeNumber: null,
        vehiclePlate: body.vehiclePlate || null,
        itemsDeclared: body.itemsDeclared || null,
        notes: body.notes || null,
        denialReason: `Blocked: Watchlist match — ${reason}`,
        flaggedUnclosedAt: null,
        noShowMarkedAt: null,
        hostNotifiedAt: null,
        deniedBy: actor.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      prependAuditActivity(store, {
        action: "UPDATE",
        entityType: "VISITOR_BLACKLIST_BLOCK",
        entityId: visitor.id,
        description: `Blocked watchlisted visitor ${visitor.fullName}`,
        actorId: actor.id,
      });
      saveStore(store);
      throw new Error(
        `Check-in blocked: ${visitor.fullName} is on the school watchlist (${reason}). Administrators have been alerted.`,
      );
    }

    const now = new Date().toISOString();
    const badgeNumber = allocateBadge(store, body.badgeNumber);
    const created = {
      id: uid("dev-vst"),
      schoolId: store.school.id,
      visitorId: visitor.id,
      purposeId: body.purposeId,
      hostStaffId: body.hostStaffId || null,
      hostStudentId: body.hostStudentId || null,
      status: "CHECKED_IN",
      expectedAt: null,
      checkInAt: now,
      checkOutAt: null,
      badgeNumber,
      vehiclePlate: body.vehiclePlate || null,
      itemsDeclared: body.itemsDeclared || null,
      notes: body.notes || null,
      denialReason: null,
      flaggedUnclosedAt: null,
      noShowMarkedAt: null,
      hostNotifiedAt: body.hostStaffId ? now : null,
      checkedInBy: actor.id,
      checkedOutBy: null,
      deniedBy: null,
      createdAt: now,
      updatedAt: now,
    };
    store.visits.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "VISIT_CHECK_IN",
      entityId: created.id,
      description: `Checked in ${visitor.fullName} (Badge ${badgeNumber})`,
      actorId: actor.id,
    });
    saveStore(store);
    return decorateVisit(store, created, actor);
  },

  checkInVisit(visitId, body = {}) {
    const store = readStore();
    const actor = getActor(store);
    const visit = store.visits.find((v) => v.id === visitId);
    if (!visit) throw new Error("Visit not found.");
    if (!isGateOperator(actor) && !(actor.role === "TEACHER" && visit.hostStaffId === actor.id)) {
      throw new Error("Permission denied.");
    }
    if (visit.status !== "EXPECTED") {
      throw new Error("Only EXPECTED visits can be checked in.");
    }
    const visitor = store.visitors.find((v) => v.id === visit.visitorId);
    const activeWatchlist = store.visitorBlacklist.find(
      (b) => b.visitorId === visit.visitorId && !b.removedAt,
    );
    if (visitor?.isBlacklisted || activeWatchlist) {
      const reason = activeWatchlist?.reason || "Flagged on school watchlist";
      visit.status = "DENIED";
      visit.denialReason = `Blocked: Watchlist match — ${reason}`;
      visit.deniedBy = actor.id;
      visit.updatedAt = new Date().toISOString();
      saveStore(store);
      throw new Error(
        `Check-in blocked: ${visitor?.fullName || "Visitor"} is on the school watchlist (${reason}).`,
      );
    }

    const now = new Date().toISOString();
    visit.status = "CHECKED_IN";
    visit.checkInAt = now;
    visit.badgeNumber = allocateBadge(store, body.badgeNumber);
    if (body.vehiclePlate !== undefined) visit.vehiclePlate = body.vehiclePlate;
    if (body.itemsDeclared !== undefined) visit.itemsDeclared = body.itemsDeclared;
    if (body.notes !== undefined) visit.notes = body.notes;
    visit.checkedInBy = actor.id;
    visit.hostNotifiedAt = visit.hostStaffId ? now : null;
    visit.updatedAt = now;
    saveStore(store);
    return decorateVisit(store, visit, actor);
  },

  checkOutVisit(visitId, body = {}) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isGateOperator);
    const visit = store.visits.find((v) => v.id === visitId);
    if (!visit) throw new Error("Visit not found.");
    if (visit.status !== "CHECKED_IN") {
      throw new Error("Only CHECKED_IN visits can be checked out.");
    }
    const now = new Date().toISOString();
    visit.status = "CHECKED_OUT";
    visit.checkOutAt = now;
    visit.checkedOutBy = actor.id;
    if (body.notes !== undefined) visit.notes = body.notes;
    visit.updatedAt = now;
    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "VISIT_CHECK_OUT",
      entityId: visit.id,
      description: `Checked out badge ${visit.badgeNumber || ""}`,
      actorId: actor.id,
    });
    saveStore(store);
    return decorateVisit(store, visit, actor);
  },

  denyVisit(visitId, { reason }) {
    const store = readStore();
    const actor = getActor(store);
    const visit = store.visits.find((v) => v.id === visitId);
    if (!visit) throw new Error("Visit not found.");
    if (!isGateOperator(actor) && !(actor.role === "TEACHER" && visit.hostStaffId === actor.id)) {
      throw new Error("Permission denied.");
    }
    visit.status = "DENIED";
    visit.denialReason = reason;
    visit.deniedBy = actor.id;
    visit.updatedAt = new Date().toISOString();
    saveStore(store);
    return decorateVisit(store, visit, actor);
  },

  cancelVisit(visitId) {
    const store = readStore();
    const actor = getActor(store);
    const visit = store.visits.find((v) => v.id === visitId);
    if (!visit) throw new Error("Visit not found.");
    if (!isGateOperator(actor) && !(actor.role === "TEACHER" && visit.hostStaffId === actor.id)) {
      throw new Error("Permission denied.");
    }
    visit.status = "CANCELLED";
    visit.updatedAt = new Date().toISOString();
    saveStore(store);
    return decorateVisit(store, visit, actor);
  },

  runLifecycleJobs({ runRetention = false } = {}) {
    const store = readStore();
    assertRoleAllowed(store, isAdminOrManager);
    const summary = syncLifecycle(store, { runRetention });
    saveStore(store);
    return summary;
  },

  listPurposes() {
    return { purposes: readStore().visitPurposes };
  },

  createPurpose(body) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isAdminOrManager);
    const name = body.name.trim().toUpperCase().replace(/\s+/g, "_");
    if (store.visitPurposes.some((p) => p.name === name)) {
      throw new Error("A visit purpose with that code already exists.");
    }
    const created = {
      id: uid("dev-vp"),
      schoolId: store.school.id,
      name,
      label: body.label.trim(),
      isActive: body.isActive !== false,
      isSystem: false,
      createdAt: new Date().toISOString(),
    };
    store.visitPurposes.push(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "VISIT_PURPOSE",
      entityId: created.id,
      description: `Added visit purpose ${created.label}`,
      actorId: actor.id,
    });
    saveStore(store);
    return created;
  },

  updatePurpose(purposeId, body) {
    const store = readStore();
    assertRoleAllowed(store, isAdminOrManager);
    const purpose = store.visitPurposes.find((p) => p.id === purposeId);
    if (!purpose) throw new Error("Visit purpose not found.");
    if (body.label !== undefined) purpose.label = body.label.trim();
    if (body.isActive !== undefined) purpose.isActive = body.isActive;
    saveStore(store);
    return purpose;
  },

  deletePurpose(purposeId) {
    const store = readStore();
    assertRoleAllowed(store, isAdminOrManager);
    const idx = store.visitPurposes.findIndex((p) => p.id === purposeId);
    if (idx === -1) throw new Error("Visit purpose not found.");
    const purpose = store.visitPurposes[idx];
    if (purpose.isSystem || store.visits.some((v) => v.purposeId === purposeId)) {
      purpose.isActive = false;
      saveStore(store);
      return { deactivated: true, purpose };
    }
    store.visitPurposes.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  listBlacklist({ includeRemoved = false } = {}) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isGateOperator);
    return {
      entries: store.visitorBlacklist
        .filter((entry) => includeRemoved || !entry.removedAt)
        .map((entry) => {
          const visitor = store.visitors.find((v) => v.id === entry.visitorId);
          const addedBy = store.users.find((u) => u.id === entry.addedBy);
          const idView = formatIdForActor(visitor?.idNumber, actor);
          return {
            ...entry,
            visitorName: visitor?.fullName || "Visitor",
            visitorPhone: visitor?.phone || null,
            visitorCompany: visitor?.company || null,
            visitorIdType: visitor?.idType || "NATIONAL_ID",
            visitorIdNumber: idView.idNumber,
            visitorIdNumberMasked: idView.maskedIdNumber,
            idNumberMasked: idView.idNumberMasked,
            addedByName: addedBy?.fullName || null,
          };
        }),
    };
  },

  addToBlacklist(body) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isAdminOrManager);
    const visitor = resolveOrCreateVisitor(store, body, actor);
    if (
      store.visitorBlacklist.some(
        (b) => b.visitorId === visitor.id && !b.removedAt,
      )
    ) {
      throw new Error("Visitor is already active on the blacklist.");
    }
    const entry = {
      id: uid("dev-vbl"),
      schoolId: store.school.id,
      visitorId: visitor.id,
      reason: body.reason.trim(),
      addedBy: actor.id,
      addedAt: new Date().toISOString(),
      removedBy: null,
      removedAt: null,
    };
    visitor.isBlacklisted = true;
    store.visitorBlacklist.unshift(entry);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "VISITOR_BLACKLIST",
      entityId: entry.id,
      description: `Added ${visitor.fullName} to watchlist`,
      actorId: actor.id,
    });
    saveStore(store);
    const idView = formatIdForActor(visitor.idNumber, actor);
    return {
      ...entry,
      visitorName: visitor.fullName,
      visitorPhone: visitor.phone,
      visitorIdType: visitor.idType,
      visitorIdNumber: idView.idNumber,
      visitorIdNumberMasked: idView.maskedIdNumber,
      idNumberMasked: idView.idNumberMasked,
    };
  },

  removeFromBlacklist(entryId) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isAdminOrManager);
    const entry = store.visitorBlacklist.find((b) => b.id === entryId);
    if (!entry) throw new Error("Blacklist entry not found.");
    entry.removedBy = actor.id;
    entry.removedAt = new Date().toISOString();
    const stillActive = store.visitorBlacklist.some(
      (b) => b.visitorId === entry.visitorId && !b.removedAt,
    );
    if (!stillActive) {
      const visitor = store.visitors.find((v) => v.id === entry.visitorId);
      if (visitor) visitor.isBlacklisted = false;
    }
    saveStore(store);
    return entry;
  },

  listStudentGuardians(studentId) {
    const store = readStore();
    const actor = getActor(store);
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student not found.");
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      if (!parent || !parent.studentIds?.includes(studentId)) {
        throw new Error(
          "Parents can only manage authorized guardians for linked children.",
        );
      }
    } else if (!isGateOperator(actor) && actor.role !== "TEACHER") {
      throw new Error("Permission denied.");
    }

    const guardians = store.authorizedGuardians
      .filter((g) => g.studentId === studentId)
      .map((g) => serializeGuardian(g, actor));

    const linkedParents = store.parents
      .filter((p) => p.studentIds?.includes(studentId))
      .map((p) => {
        const idView = formatIdForActor(
          p.nationalIdNumber || p.passportNumber,
          actor,
        );
        return {
          parentId: p.id,
          fullName: p.fullName,
          relation: p.relation || "GUARDIAN",
          phone: p.phone,
          email: p.email,
          idNumber: idView.idNumber,
          idNumberMasked: idView.idNumberMasked,
          canPickUp: true,
          isPrimaryContact: true,
        };
      });

    return {
      student: {
        id: student.id,
        fullName: [student.firstName, student.middleName, student.lastName]
          .filter(Boolean)
          .join(" "),
        admissionNo: student.admissionNo,
      },
      guardians,
      linkedParents,
    };
  },

  createStudentGuardian(studentId, body) {
    const store = readStore();
    const actor = getActor(store);
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      if (!parent || !parent.studentIds?.includes(studentId)) {
        throw new Error("Parents can only add guardians for linked children.");
      }
    } else if (!isGateOperator(actor)) {
      throw new Error("Permission denied.");
    }

    const created = {
      id: uid("dev-ag"),
      schoolId: store.school.id,
      studentId,
      fullName: body.fullName.trim(),
      relationship: body.relationship.trim(),
      idNumber: normalizeId(body.idNumber),
      phone: body.phone.trim(),
      isActive: body.isActive !== false,
      createdBy: actor.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.authorizedGuardians.unshift(created);
    saveStore(store);
    return serializeGuardian(created, actor);
  },

  updateStudentGuardian(studentId, guardianId, body) {
    const store = readStore();
    const actor = getActor(store);
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      if (!parent || !parent.studentIds?.includes(studentId)) {
        throw new Error("Permission denied.");
      }
    } else if (!isGateOperator(actor)) {
      throw new Error("Permission denied.");
    }
    const guardian = store.authorizedGuardians.find(
      (g) => g.id === guardianId && g.studentId === studentId,
    );
    if (!guardian) throw new Error("Authorized guardian not found.");
    if (body.fullName !== undefined) guardian.fullName = body.fullName.trim();
    if (body.relationship !== undefined) {
      guardian.relationship = body.relationship.trim();
    }
    if (body.idNumber !== undefined) guardian.idNumber = normalizeId(body.idNumber);
    if (body.phone !== undefined) guardian.phone = body.phone.trim();
    if (body.isActive !== undefined) guardian.isActive = body.isActive;
    guardian.updatedAt = new Date().toISOString();
    saveStore(store);
    return serializeGuardian(guardian, actor);
  },

  deleteStudentGuardian(studentId, guardianId) {
    const store = readStore();
    const actor = getActor(store);
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      if (!parent || !parent.studentIds?.includes(studentId)) {
        throw new Error("Permission denied.");
      }
    } else if (!isGateOperator(actor)) {
      throw new Error("Permission denied.");
    }
    const guardian = store.authorizedGuardians.find(
      (g) => g.id === guardianId && g.studentId === studentId,
    );
    if (!guardian) throw new Error("Authorized guardian not found.");
    guardian.isActive = false;
    guardian.updatedAt = new Date().toISOString();
    saveStore(store);
    return serializeGuardian(guardian, actor);
  },

  listParentChildren() {
    const store = readStore();
    const actor = getActor(store);
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      const ids = new Set(parent?.studentIds || []);
      return {
        children: store.students
          .filter((s) => ids.has(s.id))
          .map((s) => ({
            id: s.id,
            fullName: [s.firstName, s.middleName, s.lastName]
              .filter(Boolean)
              .join(" "),
            admissionNo: s.admissionNo,
            lifecycleStatus: s.lifecycleStatus,
          })),
      };
    }
    return {
      children: store.students.map((s) => ({
        id: s.id,
        fullName: [s.firstName, s.middleName, s.lastName]
          .filter(Boolean)
          .join(" "),
        admissionNo: s.admissionNo,
        lifecycleStatus: s.lifecycleStatus,
      })),
    };
  },

  listPickups({ studentId, date, page = 1, pageSize = 30 } = {}) {
    const store = readStore();
    const actor = getActor(store);
    if (actor.role === "PARENT") {
      const parent = store.parents.find((p) => p.userId === actor.id);
      if (!studentId || !parent?.studentIds?.includes(studentId)) {
        throw new Error("Permission denied.");
      }
    } else if (!isGateOperator(actor) && actor.role !== "TEACHER") {
      throw new Error("Permission denied.");
    }
    let rows = [...store.studentPickups];
    if (studentId) rows = rows.filter((p) => p.studentId === studentId);
    if (date) {
      rows = rows.filter((p) => String(p.releasedAt).slice(0, 10) === date);
    }
    rows.sort((a, b) => String(b.releasedAt).localeCompare(String(a.releasedAt)));
    const start = (page - 1) * pageSize;
    return {
      pickups: rows.slice(start, start + pageSize).map((p) => {
        const student = store.students.find((s) => s.id === p.studentId);
        const auth = store.users.find((u) => u.id === p.authorizedBy);
        const idView = formatIdForActor(p.pickedUpByIdNumber, actor);
        return {
          ...p,
          pickedUpByIdNumber: idView.idNumber,
          pickedUpByIdNumberMasked: idView.maskedIdNumber,
          idNumberMasked: idView.idNumberMasked,
          studentName: student
            ? [student.firstName, student.middleName, student.lastName]
                .filter(Boolean)
                .join(" ")
            : "Student",
          studentAdmissionNo: student?.admissionNo || null,
          authorizedByName: auth?.fullName || null,
          authorizedByRole: auth?.role || null,
        };
      }),
      pagination: { page, pageSize, total: rows.length },
    };
  },

  createPickup(body) {
    const store = readStore();
    const actor = assertRoleAllowed(
      store,
      (a) => isGateOperator(a) || a?.role === "TEACHER",
    );
    const student = store.students.find((s) => s.id === body.studentId);
    if (!student || !student.isActive || student.lifecycleStatus !== "ACTIVE") {
      throw new Error("Only active enrolled students can be released.");
    }

    let guardian = null;
    if (body.verifiedAgainst === "AUTHORIZED_GUARDIAN") {
      guardian = store.authorizedGuardians.find(
        (g) =>
          g.id === body.authorizedGuardianId &&
          g.studentId === body.studentId &&
          g.isActive,
      );
      if (!guardian) {
        throw new Error(
          "Collector must match an active authorized guardian for this student.",
        );
      }
    } else if (body.verifiedAgainst === "ONE_TIME_AUTHORIZATION") {
      if (!body.parentContacted || !String(body.oneTimeAuthNotes || "").trim()) {
        throw new Error(
          "One-time authorization requires parent contact confirmation and notes.",
        );
      }
    }

    const now = new Date().toISOString();
    const created = {
      id: uid("dev-pkp"),
      schoolId: store.school.id,
      studentId: body.studentId,
      visitId: body.visitId || null,
      reason: body.reason,
      authorizedBy: actor.id,
      pickedUpByName:
        body.verifiedAgainst === "AUTHORIZED_GUARDIAN"
          ? guardian.fullName
          : body.pickedUpByName.trim(),
      pickedUpByRelation:
        body.verifiedAgainst === "AUTHORIZED_GUARDIAN"
          ? guardian.relationship
          : body.pickedUpByRelation.trim(),
      pickedUpByIdNumber:
        body.verifiedAgainst === "AUTHORIZED_GUARDIAN"
          ? guardian.idNumber
          : body.pickedUpByIdNumber
            ? normalizeId(body.pickedUpByIdNumber)
            : null,
      pickedUpByPhone:
        body.verifiedAgainst === "AUTHORIZED_GUARDIAN"
          ? guardian.phone
          : body.pickedUpByPhone || null,
      verifiedAgainst: body.verifiedAgainst,
      authorizedGuardianId: guardian?.id || null,
      oneTimeAuthNotes: body.oneTimeAuthNotes || null,
      parentContacted: true,
      markAttendanceLeftEarly: Boolean(body.markAttendanceLeftEarly),
      parentNotifiedAt: now,
      notificationChannels: [{ type: "SMS", channel: "SMS_STUB", skipped: true }],
      releasedAt: now,
      createdAt: now,
    };
    store.studentPickups.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "STUDENT_PICKUP",
      entityId: created.id,
      description: `Released ${student.firstName} ${student.lastName} to ${created.pickedUpByName}`,
      actorId: actor.id,
    });
    saveStore(store);
    if (created.markAttendanceLeftEarly) {
      devMockAttendanceV2Api.markStudentLeftEarlyFromPickup(
        body.studentId,
        now,
      );
    }

    const idView = formatIdForActor(created.pickedUpByIdNumber, actor);
    return {
      ...created,
      pickedUpByIdNumber: idView.idNumber,
      pickedUpByIdNumberMasked: idView.maskedIdNumber,
      idNumberMasked: idView.idNumberMasked,
      studentName: [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(" "),
      studentAdmissionNo: student.admissionNo,
      authorizedByName: actor.fullName,
    };
  },

  getSettings() {
    const store = readStore();
    assertRoleAllowed(store, (a) => isGateOperator(a) || isAdminOrManager(a));
    return store.visitorSettings;
  },

  updateSettings(body) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isAdminOrManager);
    Object.assign(store.visitorSettings, {
      ...(body.noShowWindowMinutes !== undefined
        ? { noShowWindowMinutes: Number(body.noShowWindowMinutes) }
        : {}),
      ...(body.retentionDays !== undefined
        ? { retentionDays: Number(body.retentionDays) }
        : {}),
      ...(body.eodFlagHour !== undefined
        ? { eodFlagHour: Number(body.eodFlagHour) }
        : {}),
      ...(body.badgePrefix !== undefined
        ? { badgePrefix: body.badgePrefix.trim().toUpperCase() }
        : {}),
      updatedBy: actor.id,
      updatedAt: new Date().toISOString(),
    });
    saveStore(store);
    return store.visitorSettings;
  },

  getReports({ date, fromDate, toDate, purposeId } = {}) {
    const store = readStore();
    const actor = assertRoleAllowed(store, isGateOperator);
    syncLifecycle(store);
    saveStore(store);

    const start = fromDate || date || new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const end = toDate || date || new Date().toISOString().slice(0, 10);
    const decorated = store.visits
      .map((v) => decorateVisit(store, v, actor))
      .filter((v) => {
        const ref = String(v.checkInAt || v.expectedAt || v.createdAt || "").slice(0, 10);
        if (ref < start || ref > end) return false;
        if (purposeId && v.purposeId !== purposeId) return false;
        return true;
      });

    const pickups = store.studentPickups.filter((p) => {
      const ref = String(p.releasedAt || "").slice(0, 10);
      return ref >= start && ref <= end;
    });

    const uniqueIds = new Set(decorated.map((v) => v.visitorId));
    const purposeBuckets = new Map();
    const freqMap = new Map();
    const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      count: 0,
    }));

    let checkedInNow = 0;
    let checkedOutCount = 0;
    let expectedCount = 0;
    let deniedCount = 0;
    let noShowCount = 0;
    let unclosedFlaggedCount = 0;
    let durSum = 0;
    let durCount = 0;

    for (const v of decorated) {
      if (v.status === "CHECKED_IN") checkedInNow += 1;
      if (v.status === "CHECKED_OUT") checkedOutCount += 1;
      if (v.status === "EXPECTED") expectedCount += 1;
      if (v.status === "DENIED") deniedCount += 1;
      if (v.status === "NO_SHOW") noShowCount += 1;
      if (v.status === "CHECKED_IN" && v.flaggedUnclosedAt) unclosedFlaggedCount += 1;

      if (v.checkInAt && v.checkOutAt) {
        const mins = Math.round(
          (new Date(v.checkOutAt).getTime() - new Date(v.checkInAt).getTime()) / 60_000,
        );
        if (mins >= 0) {
          durSum += mins;
          durCount += 1;
        }
      }
      if (v.checkInAt) {
        const h = new Date(v.checkInAt).getUTCHours();
        if (hourBuckets[h]) hourBuckets[h].count += 1;
      }
      const pb = purposeBuckets.get(v.purposeId) || {
        purposeId: v.purposeId,
        purposeName: v.purposeName,
        label: v.purposeLabel,
        count: 0,
      };
      pb.count += 1;
      purposeBuckets.set(v.purposeId, pb);

      const fv = freqMap.get(v.visitorId) || {
        visitorId: v.visitorId,
        fullName: v.visitorName,
        company: v.visitorCompany,
        idNumber: v.visitorIdNumber,
        idNumberMasked: v.idNumberMasked,
        isBlacklisted: v.visitorBlacklisted,
        visitCount: 0,
        lastVisitAt: null,
      };
      fv.visitCount += 1;
      const refTs = v.checkInAt || v.expectedAt || v.createdAt;
      if (!fv.lastVisitAt || refTs > fv.lastVisitAt) fv.lastVisitAt = refTs;
      freqMap.set(v.visitorId, fv);
    }

    const totalVisits = decorated.length;
    const byPurpose = Array.from(purposeBuckets.values())
      .sort((a, b) => b.count - a.count)
      .map((p) => ({
        ...p,
        percentage:
          totalVisits > 0 ? Math.round((p.count / totalVisits) * 1000) / 10 : 0,
      }));
    const activeHours = hourBuckets.filter((h) => h.count > 0);
    const peakHour = activeHours.length
      ? [...activeHours].sort((a, b) => b.count - a.count)[0]
      : null;

    return {
      filters: { fromDate: start, toDate: end },
      summary: {
        totalVisits,
        checkedInNow,
        checkedOutCount,
        expectedCount,
        deniedCount,
        noShowCount,
        cancelledCount: decorated.filter((v) => v.status === "CANCELLED").length,
        unclosedFlaggedCount,
        uniqueVisitors: uniqueIds.size,
        averageDurationMinutes: durCount > 0 ? Math.round(durSum / durCount) : 0,
        pickupCount: pickups.length,
      },
      peakHour,
      peakHours: activeHours,
      hourlyDistribution: hourBuckets.filter((h) => h.hour >= 6 && h.hour <= 20),
      byPurpose,
      frequentVisitors: Array.from(freqMap.values())
        .sort((a, b) => b.visitCount - a.visitCount)
        .slice(0, 10),
      dailyLog: decorated,
    };
  },
};
