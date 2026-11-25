// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful development mock handlers for the Student Transitions module.

import {
  BRANCH_MAIN_ID,
  isoDaysFromToday,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";
import {
  CURRICULUM_LEAVING_PROFILES,
  DOCUMENT_TEMPLATE_SCHEMAS,
  computeDocumentVerificationCode,
  getCurriculumLeavingProfile,
} from "../feature/transitions/transitionDocumentSchema.js";

const DEPARTMENTS = ["FEES", "LIBRARY", "STORES", "BOARDING", "TEXTBOOKS", "OTHER"];
const ALLOWED_TRANSITIONS = {
  ACTIVE: new Set(["SUSPENDED", "TRANSFERRED_OUT", "WITHDRAWN", "EXPELLED", "GRADUATED"]),
  SUSPENDED: new Set(["ACTIVE", "EXPELLED", "WITHDRAWN", "TRANSFERRED_OUT"]),
  WITHDRAWN: new Set(["ACTIVE"]),
  TRANSFERRED_OUT: new Set(["ACTIVE"]),
  GRADUATED: new Set(["ACTIVE"]),
  EXPELLED: new Set(["ACTIVE"]),
};

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function getActor(store) {
  return (
    store.currentUser || {
      id: "dev-user-admin-001",
      fullName: "Grace Wanjiru",
      role: "ADMIN",
    }
  );
}

function getStudentFeeBalance(store, studentId) {
  return (store.invoices || [])
    .filter((inv) => inv.studentId === studentId && Number(inv.balance || 0) > 0)
    .reduce((sum, inv) => sum + Number(inv.balance || 0), 0);
}

function getStudentActiveLoans(store, studentId) {
  return (store.loans || []).filter(
    (loan) =>
      loan.borrowerType === "STUDENT" &&
      loan.borrowerId === studentId &&
      ["ISSUED", "OVERDUE"].includes(loan.status),
  ).length;
}

function ensureTransitionState(store) {
  if (store.transitionState) return store.transitionState;

  const st7 = (store.students || []).find((s) => s.id === "dev-stu-7");
  if (st7 && st7.isSuspended && st7.lifecycleStatus === "ACTIVE") {
    st7.lifecycleStatus = "SUSPENDED";
  }

  const inv4Balance = getStudentFeeBalance(store, "dev-stu-4");

  store.transitionState = {
    settings: {
      finalClassLevelId: "dev-cls-g9",
      transitionFeePolicy: "WARN",
      promotionRollbackWindowHours: 72,
    },
    promotionRules: [
      {
        id: "dev-prul-6",
        classLevelId: "dev-cls-g6",
        minAverage: 50,
        requiredSubjects: [{ subjectCode: "MAT", name: "Mathematics", minScore: 45 }],
        requireFeeClearance: false,
        autoGraduateFinalClass: true,
        isActive: true,
      },
      {
        id: "dev-prul-7",
        classLevelId: "dev-cls-g7",
        minAverage: 55,
        requiredSubjects: [{ subjectCode: "ENG", name: "English", minScore: 50 }],
        requireFeeClearance: false,
        autoGraduateFinalClass: true,
        isActive: true,
      },
      {
        id: "dev-prul-8",
        classLevelId: "dev-cls-g8",
        minAverage: 55,
        requiredSubjects: [],
        requireFeeClearance: true,
        autoGraduateFinalClass: true,
        isActive: true,
      },
      {
        id: "dev-prul-9",
        classLevelId: "dev-cls-g9",
        minAverage: 50,
        requiredSubjects: [],
        requireFeeClearance: false,
        autoGraduateFinalClass: true,
        isActive: true,
      },
    ],
    promotionRuns: [
      {
        id: "dev-prun-1",
        fromAcademicYearId: "dev-ay-2025",
        toAcademicYearId: "dev-ay-2026",
        toTermId: null,
        status: "EXECUTED",
        streamMode: "KEEP",
        notes: "2025 end-of-year batch promotion",
        createdBy: "dev-stf-1",
        createdByName: "Esther Nyambura",
        approvedBy: "dev-user-admin-001",
        approvedByName: "Grace Wanjiru",
        approvedAt: isoDaysFromToday(-181),
        executedBy: "dev-user-admin-001",
        executedAt: isoDaysFromToday(-180),
        rolledBackBy: null,
        rolledBackAt: null,
        rollbackReason: null,
        createdAt: isoDaysFromToday(-182),
        items: [
          {
            id: "dev-pri-1",
            studentId: "dev-stu-1",
            admissionNo: "ADM-2026-0142",
            studentName: "Kamau Wanjiku",
            branchId: BRANCH_MAIN_ID,
            fromClassLevelId: "dev-cls-g7",
            fromClassName: "Grade 7",
            fromStreamId: "dev-stream-7e",
            fromStreamName: "East",
            averageScore: 76.4,
            feeArrears: 17500,
            feeClearanceFlag: true,
            proposedDecision: "PROMOTE",
            decision: "PROMOTE",
            toClassLevelId: "dev-cls-g8",
            toClassName: "Grade 8",
            toStreamId: "dev-stream-8n",
            toStreamName: "North",
            reason: "Meets academic promotion criteria (fee arrears flagged)",
            overriddenBy: null,
            executed: true,
          },
          {
            id: "dev-pri-2",
            studentId: "dev-stu-8",
            admissionNo: "ADM-2024-0049",
            studentName: "Sanaa Naserian",
            branchId: BRANCH_MAIN_ID,
            fromClassLevelId: "dev-cls-g9",
            fromClassName: "Grade 9",
            fromStreamId: "dev-stream-9n",
            fromStreamName: "North",
            averageScore: 81.2,
            feeArrears: 0,
            feeClearanceFlag: false,
            proposedDecision: "GRADUATE",
            decision: "GRADUATE",
            toClassLevelId: null,
            toClassName: null,
            toStreamId: null,
            toStreamName: null,
            reason: "Final class candidate for graduation",
            overriddenBy: null,
            executed: true,
          },
        ],
      },
    ],
    statusChanges: [
      {
        id: "dev-ssc-1",
        studentId: "dev-stu-1",
        type: "PROMOTION",
        fromStatus: "ACTIVE",
        toStatus: "ACTIVE",
        effectiveDate: isoDaysFromToday(-180),
        academicYearId: "dev-ay-2026",
        reason: "End-of-year promotion to Grade 8 North",
        referenceNo: null,
        approvedBy: "dev-user-admin-001",
        createdBy: "dev-stf-1",
        createdAt: isoDaysFromToday(-180),
      },
      {
        id: "dev-ssc-2",
        studentId: "dev-stu-8",
        type: "GRADUATION",
        fromStatus: "ACTIVE",
        toStatus: "GRADUATED",
        effectiveDate: isoDaysFromToday(-60),
        academicYearId: "dev-ay-2025",
        reason: "Completed Grade 9 Junior School pathway",
        referenceNo: "CERT-AGA-2025-00001",
        approvedBy: "dev-user-admin-001",
        createdBy: "dev-user-admin-001",
        createdAt: isoDaysFromToday(-60),
      },
      {
        id: "dev-ssc-3",
        studentId: "dev-stu-7",
        type: "SUSPENSION",
        fromStatus: "ACTIVE",
        toStatus: "SUSPENDED",
        effectiveDate: isoDaysFromToday(-4),
        academicYearId: "dev-ay-2026",
        reason: "Pending parent disciplinary conference",
        referenceNo: "DISC-2026-011",
        approvedBy: "dev-user-admin-001",
        createdBy: "dev-user-admin-001",
        createdAt: isoDaysFromToday(-4),
      },
    ],
    suspensions: [
      {
        id: "dev-susp-1",
        studentId: "dev-stu-7",
        statusChangeId: "dev-ssc-3",
        startDate: isoDaysFromToday(-4),
        endDate: isoDaysFromToday(3),
        conditions: "Guardian must attend disciplinary review before return",
        autoReinstate: true,
        reinstatedAt: null,
        reinstatedBy: null,
        reinstateReason: null,
      },
    ],
    transfersOut: [
      {
        id: "dev-tro-1",
        studentId: "dev-stu-4",
        destinationSchool: "St. Mary's Prep Eldoret",
        reason: "Family relocation to Uasin Gishu County",
        effectiveDate: isoDaysFromToday(7),
        status: "REQUESTED",
        transferLetterNo: null,
        issuedAt: null,
        documentsReleased: false,
        requestedBy: "dev-stf-1",
        approvedBy: null,
        createdAt: isoDaysFromToday(-2),
      },
    ],
    transfersIn: [
      {
        id: "dev-tri-1",
        studentId: null,
        admissionApplicationId: null,
        previousSchool: "Kisumu Day Primary",
        previousClass: "Grade 5",
        previousAdmissionNo: "KDP-2024-318",
        previousResultsSummary: "Mean Grade: Meeting Expectations (71.5%)",
        documentsReceived: ["Transfer Letter", "Term 2 Report Card", "Birth Certificate Copy"],
        placementClassLevelId: "dev-cls-g6",
        placementStreamId: "dev-stream-6e",
        academicYearId: "dev-ay-2026",
        termId: null,
        status: "PENDING_APPROVAL",
        createdAt: isoDaysFromToday(-1),
      },
    ],
    clearances: [
      {
        id: "dev-clr-1",
        studentId: "dev-stu-4",
        transferOutId: "dev-tro-1",
        statusChangeId: null,
        exitType: "TRANSFER_OUT",
        status: "PENDING",
        feeBalanceSnapshot: inv4Balance.toFixed(2),
        completedAt: null,
        waiveReason: null,
        createdAt: isoDaysFromToday(-2),
        items: DEPARTMENTS.map((department) => ({
          id: `dev-clri-${department}`,
          department,
          isCleared: department === "STORES" || department === "OTHER",
          clearedBy: department === "STORES" || department === "OTHER" ? "dev-stf-1" : null,
          clearedAt: department === "STORES" || department === "OTHER" ? isoDaysFromToday(-1) : null,
          notes:
            department === "FEES" && inv4Balance > 0
              ? `Outstanding balance: KES ${inv4Balance.toLocaleString("en-US")}`
              : null,
        })),
      },
    ],
    graduations: [
      {
        id: "dev-grad-1",
        studentId: "dev-stu-8",
        academicYearId: "dev-ay-2025",
        classLevelId: "dev-cls-g9",
        certificateNo: "CERT-AGA-2025-00001",
        ceremonyDate: isoDaysFromToday(-60),
        finalResultsRef: "KPSEA-2025-99401",
        issuedAt: isoDaysFromToday(-60),
      },
    ],
  };

  return store.transitionState;
}

function assertAllowedTransition(from, to, opts = {}) {
  const allowed = ALLOWED_TRANSITIONS[from];
  if (!allowed || !allowed.has(to)) {
    throw new Error(`Transition from ${from} to ${to} is not permitted.`);
  }
  if ((from === "WITHDRAWN" || from === "TRANSFERRED_OUT") && !opts.isReadmission) {
    throw new Error(`Students in ${from} status can only return to ACTIVE through re-admission.`);
  }
  if (from === "GRADUATED" || from === "EXPELLED") {
    if (!opts.isAdminReversal) {
      throw new Error(`${from} is a terminal status and requires an administrator reversal.`);
    }
    if (!String(opts.reason || "").trim()) {
      throw new Error("A detailed reason is required to reverse a terminal status.");
    }
  }
}

function syncAutoSuspensions(store) {
  const state = ensureTransitionState(store);
  const today = todayIso();
  let count = 0;
  for (const s of state.suspensions) {
    if (s.autoReinstate && !s.reinstatedAt && s.endDate <= today) {
      const student = store.students.find((st) => st.id === s.studentId);
      if (student && student.lifecycleStatus === "SUSPENDED") {
        student.lifecycleStatus = "ACTIVE";
        student.isActive = true;
        student.isSuspended = false;
        student.suspensionReason = null;
        s.reinstatedAt = new Date().toISOString();
        s.reinstateReason = `Auto-reinstated on suspension end date (${s.endDate})`;
        state.statusChanges.unshift({
          id: uid("dev-ssc"),
          studentId: student.id,
          type: "REINSTATEMENT",
          fromStatus: "SUSPENDED",
          toStatus: "ACTIVE",
          effectiveDate: s.endDate,
          reason: s.reinstateReason,
          createdAt: new Date().toISOString(),
        });
        count += 1;
      }
    }
  }
  return count;
}

function classNameOf(store, id) {
  return (store.classes || []).find((c) => c.id === id)?.name || "";
}

function streamInfoOf(store, streamId) {
  for (const cls of store.classes || []) {
    const found = (cls.streams || []).find((s) => s.id === streamId);
    if (found) return { classLevelId: cls.id, className: cls.name, streamName: found.name };
  }
  return null;
}

function yearNameOf(store, id) {
  return (store.academicYears || []).find((y) => y.id === id)?.name || "";
}

function schoolLetterhead(store) {
  const s = store.school || {};
  const loc = s.schoolLocation || {};
  return {
    id: s.id || "dev-school-0001",
    schoolName: s.schoolName || s.name || "ACACIA GROVE ACADEMY",
    schoolCode: s.schoolCode || "AGA-001",
    schoolNemisNo: s.schoolNemisNo || "",
    schoolMotto: s.schoolMotto || "",
    officialPhone: s.officialPhone || s.phone || "",
    schoolEmail: s.schoolEmail || s.email || "",
    website: s.website || "",
    headOfficeAddress: s.headOfficeAddress || s.address || "",
    county: loc.county || s.county || "",
    subCounty: loc.subCounty || "",
    logoUrl: s.logoUrl || null,
  };
}

function addStudentTimeline(store, student, entry) {
  student.lifecycleEvents = [
    {
      id: uid("dev-le"),
      createdAt: new Date().toISOString(),
      actorName: getActor(store).fullName || "Grace Wanjiru",
      ...entry,
    },
    ...(student.lifecycleEvents || []),
  ];
}

function buildCurriculumEnrichment(store, stu, classLevelId = null, grad = null) {
  if (!stu) return {};
  const cls = (store.classes || []).find(
    (c) => c.id === (classLevelId || stu.placement?.classLevelId),
  );
  const curriculum = cls?.curriculum || "CBC";
  const profile = getCurriculumLeavingProfile(curriculum);
  const cocurricularItems = (store.activityMemberships || [])
    .filter((m) => m.studentId === stu.id)
    .map((m) => {
      const act = (store.activities || []).find((a) => a.id === m.activityId);
      if (!act) return null;
      return m.role && m.role !== "MEMBER" ? `${act.name} (${m.role})` : act.name;
    })
    .filter(Boolean);
  const certNo = grad?.certificateNo || null;
  const year = grad?.ceremonyDate
    ? String(grad.ceremonyDate).slice(0, 4)
    : String(new Date().getUTCFullYear());
  const leavingCertificateNo = certNo && certNo.startsWith("CERT-")
    ? certNo.replace(/^CERT-/, "LC-")
    : `LC-AGA-${year}-${String(stu.id || "00001").slice(-5).toUpperCase()}`;

  return {
    curriculum,
    dateOfBirth: stu.dateOfBirth || null,
    gender: stu.gender || null,
    admissionDate: stu.admissionDate || null,
    completionDate: grad?.ceremonyDate || null,
    leavingCertificateNo,
    subjectsStudied: profile.defaultSubjects,
    cocurricularSummary: cocurricularItems.length
      ? [...new Set(cocurricularItems)].join(", ")
      : null,
  };
}

export const devMockTransitionsApi = {
  getMetadata() {
    const store = readStore();
    const state = ensureTransitionState(store);
    syncAutoSuspensions(store);
    saveStore(store);

    const byStatus = {};
    for (const s of store.students || []) {
      const key = s.lifecycleStatus || "ACTIVE";
      byStatus[key] = (byStatus[key] || 0) + 1;
    }

    const actor = getActor(store);
    const coApprovers = (store.users || [])
      .filter(
        (u) =>
          u.id !== actor.id &&
          u.isActive !== false &&
          ["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(u.role),
      )
      .map((u) => ({ id: u.id, fullName: u.fullName, role: u.role }));

    const classLevels = (store.classes || []).map((c, idx) => ({
      id: c.id,
      name: c.name,
      curriculum: c.curriculum || "CBC",
      sortOrder: idx + 1,
      isFinal: c.id === state.settings.finalClassLevelId || c.name === "Grade 9",
      streams: c.streams || [],
    }));

    return {
      school: schoolLetterhead(store),
      settings: state.settings,
      academicYears: store.academicYears || [],
      terms: [
        { id: "dev-term-1", academicYearId: "dev-ay-2026", name: "Term 1" },
        { id: "dev-term-2", academicYearId: "dev-ay-2026", name: "Term 2" },
        { id: "dev-term-3", academicYearId: "dev-ay-2026", name: "Term 3" },
        { id: "dev-term-2027-1", academicYearId: "dev-ay-2027", name: "Term 1" },
      ],
      classLevels,
      streams: classLevels.flatMap((c) => c.streams),
      promotionRules: state.promotionRules,
      branches: store.branches || [],
      coApprovers: coApprovers.length
        ? coApprovers
        : [{ id: "dev-user-mgr-001", fullName: "David Kimani", role: "MANAGER" }],
      summary: {
        byStatus,
        pendingClearances: state.clearances.filter((c) => c.status === "PENDING").length,
        pendingTransfersIn: state.transfersIn.filter((t) => t.status === "PENDING_APPROVAL").length,
        activeSuspensions: state.suspensions.filter((s) => !s.reinstatedAt).length,
      },
    };
  },

  getDocumentTemplates() {
    return {
      templates: DOCUMENT_TEMPLATE_SCHEMAS,
      curricula: CURRICULUM_LEAVING_PROFILES,
    };
  },

  updateSettings(body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    Object.assign(state.settings, body);
    saveStore(store);
    return state.settings;
  },

  syncExpiredSuspensions() {
    const store = readStore();
    const reinstated = syncAutoSuspensions(store);
    saveStore(store);
    return { reinstated };
  },

  listPromotionRules() {
    const store = readStore();
    const state = ensureTransitionState(store);
    return state.promotionRules.map((r) => ({
      ...r,
      className: classNameOf(store, r.classLevelId),
    }));
  },

  upsertPromotionRule(body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const existing = state.promotionRules.find((r) => r.classLevelId === body.classLevelId);
    if (existing) {
      Object.assign(existing, body);
      saveStore(store);
      return existing;
    }
    const created = { id: uid("dev-prul"), ...body };
    state.promotionRules.push(created);
    saveStore(store);
    return created;
  },

  deletePromotionRule(ruleId) {
    const store = readStore();
    const state = ensureTransitionState(store);
    state.promotionRules = state.promotionRules.filter((r) => r.id !== ruleId);
    saveStore(store);
    return { id: ruleId };
  },

  listPromotionRuns({ status } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const actor = getActor(store);
    const items = state.promotionRuns
      .filter((r) => !status || status === "all" || r.status === status)
      .map((r) => {
        const counts = { PROMOTE: 0, REPEAT: 0, GRADUATE: 0, HOLD: 0, EXCLUDE: 0, total: r.items.length };
        for (const i of r.items) counts[i.decision] = (counts[i.decision] || 0) + 1;
        return {
          ...r,
          fromAcademicYearName: yearNameOf(store, r.fromAcademicYearId),
          toAcademicYearName: yearNameOf(store, r.toAcademicYearId),
          counts,
          canApprove: r.status === "DRAFT" && r.createdBy !== actor.id,
        };
      });
    return { items, total: items.length, page: 1, pageSize: 20, pageCount: 1 };
  },

  createPromotionRun(body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const actor = getActor(store);
    if (body.fromAcademicYearId === body.toAcademicYearId) {
      throw new Error("Target academic year must differ from closing academic year.");
    }
    const classes = store.classes || [];
    const candidates = (store.students || []).filter(
      (s) =>
        s.lifecycleStatus === "ACTIVE" &&
        s.isActive &&
        s.placement?.academicYearId === body.fromAcademicYearId,
    );
    if (!candidates.length) {
      throw new Error("No active students found in the selected closing academic year.");
    }

    const items = candidates.map((stu, idx) => {
      const fromClsIdx = classes.findIndex((c) => c.id === stu.placement.classLevelId);
      const isFinal =
        stu.placement.classLevelId === state.settings.finalClassLevelId ||
        stu.placement.className === "Grade 9";
      const nextCls = fromClsIdx >= 0 && fromClsIdx + 1 < classes.length ? classes[fromClsIdx + 1] : null;
      const rule = state.promotionRules.find((r) => r.classLevelId === stu.placement.classLevelId);
      const avg = 52 + ((idx * 13) % 35);
      const arrears = getStudentFeeBalance(store, stu.id);
      const feeFlag = arrears > 0;
      let decision = "PROMOTE";
      let toClassLevelId = nextCls?.id || null;
      let toClassName = nextCls?.name || null;
      let toStreamId = nextCls?.streams?.[0]?.id || null;
      let toStreamName = nextCls?.streams?.[0]?.name || null;
      let reason = feeFlag
        ? "Meets promotion criteria (fee arrears flagged)"
        : "Meets promotion criteria";

      if (isFinal) {
        decision = "GRADUATE";
        toClassLevelId = null;
        toClassName = null;
        toStreamId = null;
        toStreamName = null;
        reason = "Final class candidate for graduation";
      } else if (rule && ((avg < rule.minAverage) || (rule.requireFeeClearance && feeFlag))) {
        decision = "REPEAT";
        toClassLevelId = stu.placement.classLevelId;
        toClassName = stu.placement.className;
        toStreamId = stu.placement.streamId;
        toStreamName = stu.placement.streamName;
        reason =
          rule.requireFeeClearance && feeFlag
            ? `Outstanding fee balance KES ${arrears.toLocaleString("en-US")}`
            : `Average ${avg.toFixed(1)}% is below ${rule.minAverage}%`;
      } else if (!nextCls) {
        decision = "HOLD";
        toClassLevelId = null;
        toClassName = null;
        toStreamId = null;
        toStreamName = null;
        reason = "No next class level configured";
      }

      if (decision === "PROMOTE" && nextCls?.streams?.length) {
        if (body.streamMode === "REBALANCE") {
          const st = nextCls.streams[idx % nextCls.streams.length];
          toStreamId = st.id;
          toStreamName = st.name;
        } else {
          const matched = nextCls.streams.find(
            (s) => s.name.toLowerCase() === String(stu.placement.streamName || "").toLowerCase(),
          );
          const chosen = matched || nextCls.streams[0];
          toStreamId = chosen.id;
          toStreamName = chosen.name;
        }
      }

      return {
        id: uid("dev-pri"),
        studentId: stu.id,
        admissionNo: stu.admissionNo,
        studentName: stu.fullName,
        branchId: stu.branchId,
        fromClassLevelId: stu.placement.classLevelId,
        fromClassName: stu.placement.className,
        fromStreamId: stu.placement.streamId,
        fromStreamName: stu.placement.streamName,
        averageScore: avg.toFixed(1),
        feeArrears: arrears.toFixed(2),
        feeClearanceFlag: feeFlag,
        proposedDecision: decision,
        decision,
        toClassLevelId,
        toClassName,
        toStreamId,
        toStreamName,
        reason,
        overriddenBy: null,
        executed: false,
      };
    });

    const run = {
      id: uid("dev-prun"),
      fromAcademicYearId: body.fromAcademicYearId,
      toAcademicYearId: body.toAcademicYearId,
      toTermId: body.toTermId || null,
      status: "DRAFT",
      streamMode: body.streamMode || "KEEP",
      notes: body.notes || null,
      createdBy: actor.id,
      createdByName: actor.fullName,
      approvedBy: null,
      approvedByName: null,
      approvedAt: null,
      executedBy: null,
      executedAt: null,
      rolledBackBy: null,
      rolledBackAt: null,
      rollbackReason: null,
      createdAt: new Date().toISOString(),
      items,
    };

    state.promotionRuns.unshift(run);
    saveStore(store);
    return this.getPromotionRun(run.id);
  },

  getPromotionRun(runId) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run) throw new Error("Promotion run not found.");
    const actor = getActor(store);
    const canRollback = run.status === "EXECUTED" && run.id !== "dev-prun-1";
    return {
      ...run,
      fromAcademicYearName: yearNameOf(store, run.fromAcademicYearId),
      toAcademicYearName: yearNameOf(store, run.toAcademicYearId),
      rollbackEligibility:
        run.status !== "EXECUTED"
          ? { allowed: false, reason: "Not executed yet" }
          : canRollback
            ? { allowed: true, reason: null }
            : { allowed: false, reason: "Rollback window expired or downstream invoices exist." },
      canApprove: run.status === "DRAFT" && run.createdBy !== actor.id,
    };
  },

  overrideRunItem(runId, itemId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run || run.status !== "DRAFT") {
      throw new Error("Only DRAFT runs can be overridden.");
    }
    const item = run.items.find((i) => i.id === itemId);
    if (!item) throw new Error("Run item not found.");
    item.decision = body.decision;
    item.reason = body.reason;
    item.overriddenBy = getActor(store).id;
    if (body.decision === "REPEAT") {
      item.toClassLevelId = item.fromClassLevelId;
      item.toClassName = item.fromClassName;
      item.toStreamId = body.toStreamId || item.fromStreamId;
      item.toStreamName =
        streamInfoOf(store, item.toStreamId)?.streamName || item.fromStreamName;
    } else if (body.decision === "PROMOTE") {
      const clsId = body.toClassLevelId || item.toClassLevelId;
      const cls = (store.classes || []).find((c) => c.id === clsId);
      if (!cls) throw new Error("Select a valid target class.");
      item.toClassLevelId = cls.id;
      item.toClassName = cls.name;
      const chosenStream =
        (cls.streams || []).find((s) => s.id === body.toStreamId) || cls.streams?.[0];
      item.toStreamId = chosenStream?.id || null;
      item.toStreamName = chosenStream?.name || null;
    } else {
      item.toClassLevelId = null;
      item.toClassName = null;
      item.toStreamId = null;
      item.toStreamName = null;
    }
    saveStore(store);
    return item;
  },

  allocateRunStreams(runId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run || run.status !== "DRAFT") throw new Error("Only DRAFT runs can allocate streams.");
    run.streamMode = body.mode || "KEEP";
    const manualMap = Object.fromEntries(
      (body.assignments || []).map((a) => [a.itemId, a.toStreamId]),
    );
    run.items.forEach((item, idx) => {
      if (!["PROMOTE", "REPEAT"].includes(item.decision)) {
        item.toStreamId = null;
        item.toStreamName = null;
        return;
      }
      const cls = (store.classes || []).find(
        (c) => c.id === (item.decision === "REPEAT" ? item.fromClassLevelId : item.toClassLevelId),
      );
      const candidates = cls?.streams || [];
      if (!candidates.length) return;
      if (run.streamMode === "MANUAL" && manualMap[item.id]) {
        const chosen = candidates.find((s) => s.id === manualMap[item.id]) || candidates[0];
        item.toStreamId = chosen.id;
        item.toStreamName = chosen.name;
      } else if (run.streamMode === "REBALANCE") {
        const chosen = candidates[idx % candidates.length];
        item.toStreamId = chosen.id;
        item.toStreamName = chosen.name;
      } else {
        const matched = candidates.find(
          (s) => s.name.toLowerCase() === String(item.fromStreamName || "").toLowerCase(),
        );
        const chosen = matched || candidates[0];
        item.toStreamId = chosen.id;
        item.toStreamName = chosen.name;
      }
    });
    saveStore(store);
    return this.getPromotionRun(runId);
  },

  approvePromotionRun(runId, body = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run || run.status !== "DRAFT") throw new Error("Run must be in DRAFT status.");
    const actor = getActor(store);
    const approverId = body.demoCoApproverId || actor.id;
    if (String(run.createdBy) === String(approverId)) {
      throw new Error(
        "Two-person approval enforced: a different administrator or manager must approve this run.",
      );
    }
    const approver = (store.users || []).find((u) => u.id === approverId);
    run.status = "APPROVED";
    run.approvedBy = approverId;
    run.approvedByName = approver?.fullName || "Co-Approver";
    run.approvedAt = new Date().toISOString();
    if (body.notes) run.notes = body.notes;
    saveStore(store);
    return this.getPromotionRun(runId);
  },

  executePromotionRun(runId) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run) throw new Error("Promotion run not found.");
    if (run.status === "EXECUTED") {
      return { alreadyExecuted: true, processed: 0, run: this.getPromotionRun(runId) };
    }
    if (run.status !== "APPROVED") {
      throw new Error("Promotion run must be APPROVED before execution.");
    }

    const toYearName = yearNameOf(store, run.toAcademicYearId);
    let processed = 0;
    for (const item of run.items) {
      if (item.executed || ["HOLD", "EXCLUDE"].includes(item.decision)) continue;
      const stu = store.students.find((s) => s.id === item.studentId);
      if (!stu) continue;

      if (item.decision === "GRADUATE") {
        const certNo = `CERT-AGA-${new Date().getUTCFullYear()}-${String(state.graduations.length + 1).padStart(5, "0")}`;
        stu.lifecycleStatus = "GRADUATED";
        stu.isActive = false;
        stu.isRepeating = false;
        stu.placements = (stu.placements || []).map((p) =>
          p.status === "ACTIVE" ? { ...p, status: "GRADUATED" } : p,
        );
        stu.placement = null;
        state.graduations.unshift({
          id: uid("dev-grad"),
          studentId: stu.id,
          academicYearId: run.fromAcademicYearId,
          classLevelId: item.fromClassLevelId,
          certificateNo: certNo,
          ceremonyDate: todayIso(),
          finalResultsRef: null,
          issuedAt: new Date().toISOString(),
        });
        state.statusChanges.unshift({
          id: uid("dev-ssc"),
          studentId: stu.id,
          type: "GRADUATION",
          fromStatus: "ACTIVE",
          toStatus: "GRADUATED",
          effectiveDate: todayIso(),
          academicYearId: run.fromAcademicYearId,
          reason: item.reason,
          referenceNo: certNo,
          createdAt: new Date().toISOString(),
        });
        addStudentTimeline(store, stu, {
          eventType: "GRADUATED",
          reason: `${item.reason} (${certNo})`,
        });
      } else {
        stu.placements = (stu.placements || []).map((p) =>
          p.status === "ACTIVE" ? { ...p, status: "COMPLETED" } : p,
        );
        const newPlacement = {
          enrollmentId: uid("dev-enr"),
          academicYearId: run.toAcademicYearId,
          academicYear: toYearName,
          classLevelId: item.toClassLevelId,
          className: item.toClassName,
          streamId: item.toStreamId,
          streamName: item.toStreamName,
          status: "ACTIVE",
          enrolledAt: todayIso(),
        };
        stu.placement = newPlacement;
        stu.placements.unshift(newPlacement);
        stu.isRepeating = item.decision === "REPEAT";
        item.createdEnrollmentId = newPlacement.enrollmentId;
        state.statusChanges.unshift({
          id: uid("dev-ssc"),
          studentId: stu.id,
          type: item.decision === "REPEAT" ? "REPETITION" : "PROMOTION",
          fromStatus: "ACTIVE",
          toStatus: "ACTIVE",
          effectiveDate: todayIso(),
          academicYearId: run.toAcademicYearId,
          reason: item.reason,
          createdAt: new Date().toISOString(),
        });
        addStudentTimeline(store, stu, {
          eventType: item.decision === "REPEAT" ? "REPETITION" : "PROMOTION",
          fromClassName: item.fromClassName,
          fromStreamName: item.fromStreamName,
          toClassName: item.toClassName,
          toStreamName: item.toStreamName,
          toAcademicYear: toYearName,
          reason: item.reason,
        });
      }
      item.executed = true;
      processed += 1;
    }

    run.status = "EXECUTED";
    run.executedBy = getActor(store).id;
    run.executedAt = new Date().toISOString();
    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "PromotionRun",
      entityId: run.id,
      activity: {
        category: "transitions",
        categoryLabel: "Transitions",
        title: "Promotion run executed",
        description: `${processed} students transitioned to ${toYearName}`,
        href: "/transitions",
      },
    });
    saveStore(store);
    return { alreadyExecuted: false, processed, run: this.getPromotionRun(runId) };
  },

  rollbackPromotionRun(runId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const run = state.promotionRuns.find((r) => r.id === runId);
    if (!run || run.status !== "EXECUTED") {
      throw new Error("Only EXECUTED runs can be rolled back.");
    }
    if (run.id === "dev-prun-1") {
      throw new Error("Cannot roll back because fee invoices exist for newly created enrollments.");
    }
    for (const item of run.items) {
      const stu = store.students.find((s) => s.id === item.studentId);
      if (!stu) continue;
      if (item.decision === "GRADUATE") {
        stu.lifecycleStatus = "ACTIVE";
        stu.isActive = true;
        state.graduations = state.graduations.filter((g) => g.studentId !== stu.id);
      } else if (item.createdEnrollmentId) {
        stu.placements = (stu.placements || []).filter(
          (p) => p.enrollmentId !== item.createdEnrollmentId,
        );
        const prev = stu.placements[0];
        if (prev) {
          prev.status = "ACTIVE";
          stu.placement = prev;
        }
        stu.isRepeating = false;
      }
      item.executed = false;
    }
    run.status = "ROLLED_BACK";
    run.rolledBackBy = getActor(store).id;
    run.rolledBackAt = new Date().toISOString();
    run.rollbackReason = body.reason;
    saveStore(store);
    return this.getPromotionRun(runId);
  },

  getStudentStatusHistory(studentId) {
    const store = readStore();
    const state = ensureTransitionState(store);
    syncAutoSuspensions(store);
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");

    const clearances = state.clearances.filter((c) => c.studentId === studentId);
    const stuEnrich = buildCurriculumEnrichment(store, stu);
    return {
      student: {
        id: stu.id,
        admissionNo: stu.admissionNo,
        fullName: stu.fullName,
        className: stu.placement?.className || "",
        ...stuEnrich,
        lifecycleStatus: stu.lifecycleStatus,
        isRepeating: Boolean(stu.isRepeating),
        isActive: stu.isActive,
        isSuspended: Boolean(stu.isSuspended),
        suspensionReason: stu.suspensionReason || null,
        feeBalance: getStudentFeeBalance(store, studentId),
        activeLibraryLoans: getStudentActiveLoans(store, studentId),
      },
      history: state.statusChanges.filter((c) => c.studentId === studentId),
      suspensions: state.suspensions.filter((s) => s.studentId === studentId),
      activeSuspension:
        state.suspensions.find((s) => s.studentId === studentId && !s.reinstatedAt) || null,
      transfersOut: state.transfersOut.filter((t) => t.studentId === studentId),
      transfersIn: state.transfersIn.filter((t) => t.studentId === studentId),
      clearances,
      graduations: state.graduations
        .filter((g) => g.studentId === studentId)
        .map((g) => ({
          ...g,
          academicYearName: yearNameOf(store, g.academicYearId),
          className: classNameOf(store, g.classLevelId),
          ...buildCurriculumEnrichment(store, stu, g.classLevelId, g),
        })),
    };
  },

  suspendStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "SUSPENDED");
    const change = {
      id: uid("dev-ssc"),
      studentId,
      type: "SUSPENSION",
      fromStatus: stu.lifecycleStatus,
      toStatus: "SUSPENDED",
      effectiveDate: body.startDate,
      reason: body.reason,
      referenceNo: body.referenceNo || null,
      createdAt: new Date().toISOString(),
    };
    state.statusChanges.unshift(change);
    const suspension = {
      id: uid("dev-susp"),
      studentId,
      statusChangeId: change.id,
      startDate: body.startDate,
      endDate: body.endDate,
      conditions: body.conditions || null,
      autoReinstate: body.autoReinstate !== false,
      reinstatedAt: null,
    };
    state.suspensions.unshift(suspension);
    stu.lifecycleStatus = "SUSPENDED";
    stu.isSuspended = true;
    stu.suspensionReason = body.reason;
    addStudentTimeline(store, stu, { eventType: "SUSPENDED", reason: body.reason });
    saveStore(store);
    return { student: stu, statusChange: change, suspension };
  },

  reinstateStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "ACTIVE");
    const change = {
      id: uid("dev-ssc"),
      studentId,
      type: "REINSTATEMENT",
      fromStatus: "SUSPENDED",
      toStatus: "ACTIVE",
      effectiveDate: body.effectiveDate || todayIso(),
      reason: body.reason,
      referenceNo: body.referenceNo || null,
      createdAt: new Date().toISOString(),
    };
    state.statusChanges.unshift(change);
    state.suspensions
      .filter((s) => s.studentId === studentId && !s.reinstatedAt)
      .forEach((s) => {
        s.reinstatedAt = new Date().toISOString();
        s.reinstateReason = body.reason;
      });
    stu.lifecycleStatus = "ACTIVE";
    stu.isActive = true;
    stu.isSuspended = false;
    stu.suspensionReason = null;
    addStudentTimeline(store, stu, { eventType: "REINSTATEMENT", reason: body.reason });
    saveStore(store);
    return { student: stu, statusChange: change };
  },

  withdrawStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "WITHDRAWN");
    const change = {
      id: uid("dev-ssc"),
      studentId,
      type: "WITHDRAWAL",
      fromStatus: stu.lifecycleStatus,
      toStatus: "WITHDRAWN",
      effectiveDate: body.effectiveDate,
      reason: body.reason,
      referenceNo: body.referenceNo || null,
      createdAt: new Date().toISOString(),
    };
    state.statusChanges.unshift(change);
    if (body.createClearance !== false) {
      const feeBalance = getStudentFeeBalance(store, studentId);
      state.clearances.unshift({
        id: uid("dev-clr"),
        studentId,
        statusChangeId: change.id,
        transferOutId: null,
        exitType: "WITHDRAWAL",
        status: "PENDING",
        feeBalanceSnapshot: feeBalance.toFixed(2),
        createdAt: new Date().toISOString(),
        items: DEPARTMENTS.map((department) => ({
          id: uid("dev-clri"),
          department,
          isCleared: false,
          notes:
            department === "FEES" && feeBalance > 0
              ? `Outstanding balance: KES ${feeBalance.toLocaleString("en-US")}`
              : null,
        })),
      });
    }
    stu.lifecycleStatus = "WITHDRAWN";
    stu.isActive = false;
    stu.isSuspended = false;
    addStudentTimeline(store, stu, { eventType: "WITHDRAWN", reason: body.reason });
    saveStore(store);
    return { student: stu, statusChange: change };
  },

  expelStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = (store.students || []).find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "EXPELLED");
    const actor = getActor(store);
    if (!body.approvedBy || String(body.approvedBy) === String(actor.id)) {
      throw new Error(
        "Two-person approval enforced: select a different co-approving administrator.",
      );
    }
    const change = {
      id: uid("dev-ssc"),
      studentId,
      type: "EXPULSION",
      fromStatus: stu.lifecycleStatus,
      toStatus: "EXPELLED",
      effectiveDate: body.effectiveDate,
      reason: body.reason,
      referenceNo: body.referenceNo,
      approvedBy: body.approvedBy,
      createdAt: new Date().toISOString(),
    };
    state.statusChanges.unshift(change);
    if (body.createClearance !== false) {
      const feeBalance = getStudentFeeBalance(store, studentId);
      state.clearances.unshift({
        id: uid("dev-clr"),
        studentId,
        statusChangeId: change.id,
        transferOutId: null,
        exitType: "EXPULSION",
        status: "PENDING",
        feeBalanceSnapshot: feeBalance.toFixed(2),
        createdAt: new Date().toISOString(),
        items: DEPARTMENTS.map((department) => ({
          id: uid("dev-clri"),
          department,
          isCleared: false,
          notes:
            department === "FEES" && feeBalance > 0
              ? `Outstanding balance: KES ${feeBalance.toLocaleString("en-US")}`
              : null,
        })),
      });
    }
    stu.lifecycleStatus = "EXPELLED";
    stu.isActive = false;
    stu.isSuspended = false;
    addStudentTimeline(store, stu, {
      eventType: "EXPULSION",
      reason: `${body.referenceNo}: ${body.reason}`,
    });
    saveStore(store);
    return { student: stu, statusChange: change };
  },

  listTransfersOut({ status, search } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const q = String(search || "").trim().toLowerCase();
    const items = state.transfersOut
      .map((t) => {
        const stu = store.students.find((s) => s.id === t.studentId);
        const clearance = state.clearances.find((c) => c.transferOutId === t.id) || null;
        return {
          ...t,
          admissionNo: stu?.admissionNo || "",
          studentName: stu?.fullName || "Student",
          className: stu?.placement?.className || "",
          lifecycleStatus: stu?.lifecycleStatus || "ACTIVE",
          clearance,
          verificationCode: t.transferLetterNo
            ? computeDocumentVerificationCode({
                templateType: "transfer-out",
                referenceNo: t.transferLetterNo,
                schoolCode: school.schoolCode,
              })
            : null,
        };
      })
      .filter((t) => {
        if (status && status !== "all" && t.status !== status) return false;
        if (q && !`${t.studentName} ${t.admissionNo} ${t.destinationSchool}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    return { items, total: items.length, page: 1, pageSize: 25, pageCount: 1 };
  },

  startTransferOut(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "TRANSFERRED_OUT");
    const transfer = {
      id: uid("dev-tro"),
      studentId,
      destinationSchool: body.destinationSchool,
      reason: body.reason,
      effectiveDate: body.effectiveDate,
      status: "REQUESTED",
      transferLetterNo: null,
      documentsReleased: false,
      createdAt: new Date().toISOString(),
    };
    state.transfersOut.unshift(transfer);
    const feeBalance = getStudentFeeBalance(store, studentId);
    const clearance = {
      id: uid("dev-clr"),
      studentId,
      transferOutId: transfer.id,
      exitType: "TRANSFER_OUT",
      status: "PENDING",
      feeBalanceSnapshot: feeBalance.toFixed(2),
      createdAt: new Date().toISOString(),
      items: DEPARTMENTS.map((department) => ({
        id: uid("dev-clri"),
        department,
        isCleared: false,
        notes:
          department === "FEES" && feeBalance > 0
            ? `Outstanding balance: KES ${feeBalance.toLocaleString("en-US")}`
            : null,
      })),
    };
    state.clearances.unshift(clearance);
    saveStore(store);
    return { transfer, clearance };
  },

  approveTransferOut(studentId) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const transfer = state.transfersOut.find(
      (t) => t.studentId === studentId && t.status === "REQUESTED",
    );
    if (!transfer) throw new Error("No pending transfer-out request found.");
    const clearance = state.clearances.find((c) => c.transferOutId === transfer.id);
    if (clearance && !["CLEARED", "WAIVED"].includes(clearance.status)) {
      throw new Error("Exit clearance must be CLEARED or WAIVED before approving transfer out.");
    }
    transfer.status = "APPROVED";
    transfer.approvedBy = getActor(store).id;
    transfer.approvedAt = new Date().toISOString();
    saveStore(store);
    return transfer;
  },

  completeTransferOut(studentId, body = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = store.students.find((s) => s.id === studentId);
    const transfer = state.transfersOut.find(
      (t) => t.studentId === studentId && t.status === "APPROVED",
    );
    if (!stu || !transfer) {
      throw new Error("Transfer out must be approved after clearance before completing.");
    }
    const letterNo =
      body.transferLetterNo ||
      `TR-AGA-${new Date().getUTCFullYear()}-${String(
        state.transfersOut.filter((t) => t.transferLetterNo).length + 1,
      ).padStart(5, "0")}`;
    transfer.status = "COMPLETED";
    transfer.transferLetterNo = letterNo;
    transfer.issuedAt = new Date().toISOString();
    transfer.documentsReleased = body.documentsReleased !== false;
    stu.lifecycleStatus = "TRANSFERRED_OUT";
    stu.isActive = false;
    stu.isSuspended = false;
    state.statusChanges.unshift({
      id: uid("dev-ssc"),
      studentId,
      type: "TRANSFER_OUT",
      fromStatus: "ACTIVE",
      toStatus: "TRANSFERRED_OUT",
      effectiveDate: body.effectiveDate || transfer.effectiveDate,
      reason: transfer.reason,
      referenceNo: letterNo,
      createdAt: new Date().toISOString(),
    });
    addStudentTimeline(store, stu, {
      eventType: "TRANSFER_OUT",
      reason: `Transferred to ${transfer.destinationSchool} (${letterNo})`,
    });
    saveStore(store);
    return { student: stu, transfer };
  },

  listExitClearances({ status, search } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const q = String(search || "").trim().toLowerCase();
    const items = state.clearances
      .map((c) => {
        const stu = store.students.find((s) => s.id === c.studentId);
        const refNo = stu?.admissionNo
          ? `CLR-${stu.admissionNo}`
          : `CLR-${String(c.id || "").slice(-6).toUpperCase()}`;
        return {
          ...c,
          admissionNo: stu?.admissionNo || "",
          studentName: stu?.fullName || "Student",
          className: stu?.placement?.className || "",
          lifecycleStatus: stu?.lifecycleStatus || "ACTIVE",
          verificationCode: computeDocumentVerificationCode({
            templateType: "exit-clearance",
            referenceNo: refNo,
            schoolCode: school.schoolCode,
          }),
        };
      })
      .filter((c) => {
        if (status && status !== "all" && c.status !== status) return false;
        if (q && !`${c.studentName} ${c.admissionNo}`.toLowerCase().includes(q)) return false;
        return true;
      });
    return { items, total: items.length, page: 1, pageSize: 25, pageCount: 1 };
  },

  updateExitClearanceItem(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const clearance = state.clearances.find((c) => c.studentId === studentId);
    if (!clearance) throw new Error("No exit clearance found for student.");
    if (clearance.status === "WAIVED") throw new Error("Clearance already waived.");
    const item = clearance.items.find((i) => i.department === body.department);
    if (!item) throw new Error("Department item not found.");
    item.isCleared = Boolean(body.isCleared);
    item.clearedBy = item.isCleared ? getActor(store).id : null;
    item.clearedAt = item.isCleared ? new Date().toISOString() : null;
    if (body.notes !== undefined) item.notes = body.notes;
    const allCleared = clearance.items.every((i) => i.isCleared);
    clearance.status = allCleared ? "CLEARED" : "PENDING";
    clearance.completedAt = allCleared ? new Date().toISOString() : null;
    saveStore(store);
    return { clearance, item };
  },

  waiveExitClearance(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const clearance = state.clearances.find((c) => c.studentId === studentId);
    if (!clearance) throw new Error("No exit clearance found for student.");
    clearance.status = "WAIVED";
    clearance.waiveReason = body.reason;
    clearance.completedAt = new Date().toISOString();
    saveStore(store);
    return clearance;
  },

  listGraduations({ academicYearId, search } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const q = String(search || "").trim().toLowerCase();
    const items = state.graduations
      .map((g) => {
        const stu = store.students.find((s) => s.id === g.studentId);
        const curriculumEnrichment = buildCurriculumEnrichment(store, stu, g.classLevelId, g);
        return {
          ...g,
          admissionNo: stu?.admissionNo || "",
          studentName: stu?.fullName || "Student",
          lifecycleStatus: stu?.lifecycleStatus || "GRADUATED",
          academicYearName: yearNameOf(store, g.academicYearId),
          className: classNameOf(store, g.classLevelId),
          ...curriculumEnrichment,
          verificationCode: computeDocumentVerificationCode({
            templateType: "graduation-certificate",
            referenceNo: g.certificateNo,
            schoolCode: school.schoolCode,
          }),
          leavingVerificationCode: curriculumEnrichment.leavingCertificateNo
            ? computeDocumentVerificationCode({
                templateType: "leaving-certificate",
                referenceNo: curriculumEnrichment.leavingCertificateNo,
                schoolCode: school.schoolCode,
              })
            : null,
        };
      })
      .filter((g) => {
        if (academicYearId && g.academicYearId !== academicYearId) return false;
        if (q && !`${g.studentName} ${g.admissionNo} ${g.certificateNo}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    return { items, total: items.length, page: 1, pageSize: 25, pageCount: 1 };
  },

  graduateStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "GRADUATED");
    if (!body.skipClearanceCheck) {
      const pending = state.clearances.find(
        (c) => c.studentId === studentId && !["CLEARED", "WAIVED"].includes(c.status),
      );
      if (pending) {
        throw new Error("Complete or waive the student's exit clearance before graduating.");
      }
    }
    const certNo = `CERT-AGA-${new Date().getUTCFullYear()}-${String(state.graduations.length + 1).padStart(5, "0")}`;
    const graduation = {
      id: uid("dev-grad"),
      studentId,
      academicYearId: body.academicYearId,
      classLevelId: stu.placement?.classLevelId || "dev-cls-g9",
      certificateNo: certNo,
      ceremonyDate: body.ceremonyDate || todayIso(),
      finalResultsRef: body.finalResultsRef || null,
      issuedAt: new Date().toISOString(),
    };
    state.graduations.unshift(graduation);
    stu.lifecycleStatus = "GRADUATED";
    stu.isActive = false;
    stu.isSuspended = false;
    state.statusChanges.unshift({
      id: uid("dev-ssc"),
      studentId,
      type: "GRADUATION",
      fromStatus: "ACTIVE",
      toStatus: "GRADUATED",
      effectiveDate: graduation.ceremonyDate,
      academicYearId: body.academicYearId,
      reason: body.reason || "Graduated",
      referenceNo: certNo,
      createdAt: new Date().toISOString(),
    });
    addStudentTimeline(store, stu, { eventType: "GRADUATED", reason: `Graduated (${certNo})` });
    saveStore(store);
    return { student: stu, graduation };
  },

  readmitStudent(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "ACTIVE", { isReadmission: true });
    const streamInfo = streamInfoOf(store, body.streamId);
    const yearName = yearNameOf(store, body.academicYearId);
    const newPlacement = {
      enrollmentId: uid("dev-enr"),
      academicYearId: body.academicYearId,
      academicYear: yearName,
      classLevelId: streamInfo?.classLevelId || "",
      className: streamInfo?.className || "",
      streamId: body.streamId,
      streamName: streamInfo?.streamName || "",
      status: "ACTIVE",
      enrolledAt: body.effectiveDate || todayIso(),
    };
    stu.placement = newPlacement;
    stu.placements = [newPlacement, ...(stu.placements || [])];
    const fromStatus = stu.lifecycleStatus;
    stu.lifecycleStatus = "ACTIVE";
    stu.isActive = true;
    stu.isSuspended = false;
    state.statusChanges.unshift({
      id: uid("dev-ssc"),
      studentId,
      type: "RE_ADMISSION",
      fromStatus,
      toStatus: "ACTIVE",
      effectiveDate: body.effectiveDate || todayIso(),
      academicYearId: body.academicYearId,
      reason: body.reason,
      referenceNo: body.referenceNo || null,
      createdAt: new Date().toISOString(),
    });
    addStudentTimeline(store, stu, { eventType: "RE_ADMISSION", reason: body.reason });
    saveStore(store);
    return { student: stu, enrollment: newPlacement };
  },

  reverseStatus(studentId, body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) throw new Error("Student not found.");
    assertAllowedTransition(stu.lifecycleStatus, "ACTIVE", {
      isAdminReversal: true,
      reason: body.reason,
    });
    const fromStatus = stu.lifecycleStatus;
    stu.lifecycleStatus = "ACTIVE";
    stu.isActive = true;
    stu.isSuspended = false;
    if (body.academicYearId && body.streamId) {
      const streamInfo = streamInfoOf(store, body.streamId);
      const newPlacement = {
        enrollmentId: uid("dev-enr"),
        academicYearId: body.academicYearId,
        academicYear: yearNameOf(store, body.academicYearId),
        classLevelId: streamInfo?.classLevelId || "",
        className: streamInfo?.className || "",
        streamId: body.streamId,
        streamName: streamInfo?.streamName || "",
        status: "ACTIVE",
        enrolledAt: todayIso(),
      };
      stu.placement = newPlacement;
      stu.placements = [newPlacement, ...(stu.placements || [])];
    }
    state.statusChanges.unshift({
      id: uid("dev-ssc"),
      studentId,
      type: "REVERSAL",
      fromStatus,
      toStatus: "ACTIVE",
      effectiveDate: body.effectiveDate || todayIso(),
      reason: body.reason,
      createdAt: new Date().toISOString(),
    });
    addStudentTimeline(store, stu, { eventType: "REVERSAL", reason: body.reason });
    saveStore(store);
    return { student: stu };
  },

  listTransfersIn({ status, search } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const q = String(search || "").trim().toLowerCase();
    const items = state.transfersIn
      .map((t) => {
        const stu = t.studentId ? store.students.find((s) => s.id === t.studentId) : null;
        const refNo = t.previousAdmissionNo
          ? `TI-${t.previousAdmissionNo}`
          : `TI-${String(t.id || "").slice(-6).toUpperCase()}`;
        return {
          ...t,
          placementClassName: classNameOf(store, t.placementClassLevelId),
          placementStreamName: streamInfoOf(store, t.placementStreamId)?.streamName || null,
          academicYearName: yearNameOf(store, t.academicYearId),
          studentName: stu?.fullName || null,
          studentAdmissionNo: stu?.admissionNo || null,
          verificationCode: computeDocumentVerificationCode({
            templateType: "transfer-in",
            referenceNo: refNo,
            schoolCode: school.schoolCode,
          }),
        };
      })
      .filter((t) => {
        if (status && status !== "all" && t.status !== status) return false;
        if (q && !`${t.previousSchool} ${t.previousClass} ${t.previousAdmissionNo || ""}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    return { items, total: items.length, page: 1, pageSize: 25, pageCount: 1 };
  },

  createTransferIn(body) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const created = {
      id: uid("dev-tri"),
      ...body,
      status: "PENDING_APPROVAL",
      createdAt: new Date().toISOString(),
    };
    state.transfersIn.unshift(created);
    saveStore(store);
    return created;
  },

  approveTransferIn(transferInId, body = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const record = state.transfersIn.find((t) => t.id === transferInId);
    if (!record) throw new Error("Transfer-in record not found.");
    if (record.status === "APPROVED") throw new Error("Already approved.");
    Object.assign(record, {
      ...body,
      status: "APPROVED",
      approvedBy: getActor(store).id,
      approvedAt: new Date().toISOString(),
    });
    if (record.studentId) {
      state.statusChanges.unshift({
        id: uid("dev-ssc"),
        studentId: record.studentId,
        type: "TRANSFER_IN",
        fromStatus: "ACTIVE",
        toStatus: "ACTIVE",
        effectiveDate: todayIso(),
        reason: `Transferred in from ${record.previousSchool} (${record.previousClass})`,
        referenceNo: record.previousAdmissionNo || null,
        createdAt: new Date().toISOString(),
      });
    }
    saveStore(store);
    return record;
  },

  getReports({ academicYearId, fromDate, toDate } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const changes = state.statusChanges.filter((c) => {
      if (academicYearId && c.academicYearId && c.academicYearId !== academicYearId) return false;
      if (fromDate && c.effectiveDate < fromDate) return false;
      if (toDate && c.effectiveDate > toDate) return false;
      return true;
    });
    const byType = {};
    for (const c of changes) byType[c.type] = (byType[c.type] || 0) + 1;

    return {
      summary: {
        promoted: byType.PROMOTION || 0,
        repeated: byType.REPETITION || 0,
        graduated: byType.GRADUATION || 0,
        transferredOut: byType.TRANSFER_OUT || 0,
        transferredIn: Math.max(
          byType.TRANSFER_IN || 0,
          state.transfersIn.filter((t) => t.status === "APPROVED").length,
        ),
        suspended: byType.SUSPENSION || 0,
        withdrawn: byType.WITHDRAWAL || 0,
        expelled: byType.EXPULSION || 0,
        reinstated: byType.REINSTATEMENT || 0,
        readmitted: byType.RE_ADMISSION || 0,
        reversed: byType.REVERSAL || 0,
        pendingClearances: state.clearances.filter((c) => c.status === "PENDING").length,
        totalEvents: changes.length,
        byType,
      },
      recentEvents: changes.slice(0, 30).map((c) => {
        const stu = store.students.find((s) => s.id === c.studentId);
        return {
          ...c,
          studentName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || "",
        };
      }),
    };
  },

  getParentTransitions() {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const actor = getActor(store);
    const parent = (store.parents || []).find((p) => p.userId === actor.id) || store.parents?.[0];
    const studentIds = parent?.studentIds || ["dev-stu-1"];
    const children = studentIds
      .map((id) => store.students.find((s) => s.id === id))
      .filter(Boolean)
      .map((stu) => {
        const grad = state.graduations.find((g) => g.studentId === stu.id);
        const stuEnrich = buildCurriculumEnrichment(store, stu, grad?.classLevelId, grad);
        const clearance = state.clearances.find((c) => c.studentId === stu.id) || null;
        const transferOut = state.transfersOut.find((t) => t.studentId === stu.id) || null;
        return {
          id: stu.id,
          admissionNo: stu.admissionNo,
          fullName: stu.fullName,
          className: stu.placement?.className || "",
          ...stuEnrich,
          lifecycleStatus: stu.lifecycleStatus,
          isSuspended: Boolean(stu.isSuspended),
          history: state.statusChanges.filter((c) => c.studentId === stu.id),
          clearance: clearance
            ? {
                ...clearance,
                verificationCode: computeDocumentVerificationCode({
                  templateType: "exit-clearance",
                  referenceNo: `CLR-${stu.admissionNo}`,
                  schoolCode: school.schoolCode,
                }),
              }
            : null,
          transferOut: transferOut
            ? {
                ...transferOut,
                verificationCode: transferOut.transferLetterNo
                  ? computeDocumentVerificationCode({
                      templateType: "transfer-out",
                      referenceNo: transferOut.transferLetterNo,
                      schoolCode: school.schoolCode,
                    })
                  : null,
              }
            : null,
          graduation: grad
            ? {
                ...grad,
                academicYearName: yearNameOf(store, grad.academicYearId),
                className: classNameOf(store, grad.classLevelId),
                ...stuEnrich,
                verificationCode: computeDocumentVerificationCode({
                  templateType: "graduation-certificate",
                  referenceNo: grad.certificateNo,
                  schoolCode: school.schoolCode,
                }),
                leavingVerificationCode: stuEnrich.leavingCertificateNo
                  ? computeDocumentVerificationCode({
                      templateType: "leaving-certificate",
                      referenceNo: stuEnrich.leavingCertificateNo,
                      schoolCode: school.schoolCode,
                    })
                  : null,
              }
            : null,
        };
      });
    return { school, children };
  },

  verifyDocument({ code, type, school: schoolFilter } = {}) {
    const store = readStore();
    const state = ensureTransitionState(store);
    const school = schoolLetterhead(store);
    const cleanCode = String(code || "").trim();
    const normalizedCode = cleanCode.toUpperCase();
    const requestedType = type ? String(type).trim().toLowerCase() : "";
    const isShortCode = /^SMIS-[0-9A-F]{8}$/.test(normalizedCode);

    if (!cleanCode) {
      return {
        valid: false,
        status: "NOT_FOUND",
        message: "Provide a certificate, transfer reference, or SMIS verification code.",
        documentType: requestedType || null,
        referenceNo: "",
        verificationCode: null,
        signatureVerified: null,
      };
    }

    if (
      schoolFilter &&
      String(schoolFilter).trim().toUpperCase() !== String(school.schoolCode || "").trim().toUpperCase()
    ) {
      return {
        valid: false,
        status: "NOT_FOUND",
        message: "No matching transition document was found for the specified school code.",
        documentType: requestedType || null,
        referenceNo: cleanCode,
        verificationCode: isShortCode ? normalizedCode : null,
        signatureVerified: null,
      };
    }

    const schemaById = new Map(DOCUMENT_TEMPLATE_SCHEMAS.map((s) => [s.id, s]));
    const buildResult = ({
      templateType,
      referenceNo,
      stu,
      className,
      curriculum,
      issuedAt,
      valid,
      status,
      message,
      details = {},
    }) => {
      const schema = schemaById.get(templateType);
      return {
        valid,
        status,
        message,
        documentType: templateType,
        documentTitle: schema?.title || "School Transition Document",
        documentCode: schema?.documentCode || "FORM SMIS",
        referenceNo,
        verificationCode: computeDocumentVerificationCode({
          templateType,
          referenceNo,
          schoolCode: school.schoolCode,
        }),
        signatureVerified: null,
        issuedAt,
        school: {
          schoolName: school.schoolName,
          schoolCode: school.schoolCode,
          county: school.county || "",
        },
        student: {
          fullName: stu?.fullName || "Student",
          admissionNo: stu?.admissionNo || null,
          className: className || stu?.placement?.className || null,
          curriculum: curriculum || null,
        },
        details,
      };
    };

    if (
      !requestedType ||
      requestedType === "graduation-certificate" ||
      requestedType === "leaving-certificate"
    ) {
      for (const g of state.graduations) {
        const stu = (store.students || []).find((s) => s.id === g.studentId);
        const enrich = buildCurriculumEnrichment(store, stu, g.classLevelId, g);
        const gradRef = g.certificateNo;
        const lcRef = enrich.leavingCertificateNo || gradRef.replace(/^CERT-/, "LC-");
        const gradCode = computeDocumentVerificationCode({
          templateType: "graduation-certificate",
          referenceNo: gradRef,
          schoolCode: school.schoolCode,
        });
        const lcCode = computeDocumentVerificationCode({
          templateType: "leaving-certificate",
          referenceNo: lcRef,
          schoolCode: school.schoolCode,
        });

        let matchedType = null;
        if (isShortCode) {
          if (normalizedCode === lcCode && (!requestedType || requestedType === "leaving-certificate")) {
            matchedType = "leaving-certificate";
          } else if (
            normalizedCode === gradCode &&
            (!requestedType || requestedType === "graduation-certificate")
          ) {
            matchedType = "graduation-certificate";
          }
        } else if (
          normalizedCode === String(lcRef).toUpperCase() ||
          (requestedType === "leaving-certificate" && normalizedCode === String(gradRef).toUpperCase())
        ) {
          matchedType = "leaving-certificate";
        } else if (
          normalizedCode === String(gradRef).toUpperCase() &&
          (!requestedType || requestedType === "graduation-certificate")
        ) {
          matchedType = "graduation-certificate";
        }

        if (matchedType) {
          const revoked = stu?.lifecycleStatus === "ACTIVE";
          return buildResult({
            templateType: matchedType,
            referenceNo: matchedType === "leaving-certificate" ? lcRef : gradRef,
            stu,
            className: classNameOf(store, g.classLevelId),
            curriculum: enrich.curriculum || "CBC",
            issuedAt: g.ceremonyDate || g.issuedAt,
            valid: !revoked,
            status: revoked ? "REVOKED" : "VERIFIED",
            message: revoked
              ? "This credential has been reversed or superseded in official school records."
              : matchedType === "leaving-certificate"
                ? "Verified authentic School Leaving Certificate issued upon curriculum completion."
                : "Verified authentic Graduation Certificate issued by this institution.",
            details: {
              academicYear: yearNameOf(store, g.academicYearId),
              ceremonyDate: g.ceremonyDate,
              finalResultsRef: g.finalResultsRef || null,
              lifecycleStatus: stu?.lifecycleStatus || "GRADUATED",
            },
          });
        }
      }
    }

    if (!requestedType || requestedType === "transfer-out") {
      for (const t of state.transfersOut) {
        if (!t.transferLetterNo) continue;
        const stu = (store.students || []).find((s) => s.id === t.studentId);
        const codeMatch = isShortCode
          ? normalizedCode ===
            computeDocumentVerificationCode({
              templateType: "transfer-out",
              referenceNo: t.transferLetterNo,
              schoolCode: school.schoolCode,
            })
          : normalizedCode === String(t.transferLetterNo).toUpperCase();
        if (!codeMatch) continue;
        const isCompleted = t.status === "COMPLETED";
        const isRevoked =
          t.status === "CANCELLED" || (isCompleted && stu?.lifecycleStatus === "ACTIVE");
        return buildResult({
          templateType: "transfer-out",
          referenceNo: t.transferLetterNo,
          stu,
          issuedAt: t.issuedAt || t.effectiveDate,
          valid: isCompleted && !isRevoked,
          status: isRevoked ? "REVOKED" : isCompleted ? "VERIFIED" : "PENDING",
          message: isRevoked
            ? "This transfer release letter was cancelled or student status was subsequently reversed."
            : isCompleted
              ? "Verified official Transfer-Out Letter issued upon completed exit clearance."
              : "Transfer-out request exists in school records and is awaiting completion.",
          details: {
            destinationSchool: t.destinationSchool,
            effectiveDate: t.effectiveDate,
            transferStatus: t.status,
            documentsReleased: Boolean(t.documentsReleased),
          },
        });
      }
    }

    if (!requestedType || requestedType === "exit-clearance") {
      const admLookup = normalizedCode.startsWith("CLR-")
        ? normalizedCode.replace(/^CLR-/, "")
        : normalizedCode;
      for (const c of state.clearances) {
        const stu = (store.students || []).find((s) => s.id === c.studentId);
        const refNo = stu?.admissionNo
          ? `CLR-${stu.admissionNo}`
          : `CLR-${String(c.id || "").slice(-6).toUpperCase()}`;
        const codeMatch = isShortCode
          ? normalizedCode ===
            computeDocumentVerificationCode({
              templateType: "exit-clearance",
              referenceNo: refNo,
              schoolCode: school.schoolCode,
            })
          : Boolean(
              stu?.admissionNo &&
                (normalizedCode === refNo.toUpperCase() ||
                  admLookup === String(stu.admissionNo).toUpperCase()),
            );
        if (!codeMatch) continue;
        const isVerified = ["CLEARED", "WAIVED"].includes(c.status);
        return buildResult({
          templateType: "exit-clearance",
          referenceNo: refNo,
          stu,
          issuedAt: c.completedAt || c.createdAt,
          valid: isVerified,
          status: isVerified ? "VERIFIED" : "PENDING",
          message: isVerified
            ? `Verified Exit Clearance record (${c.status}).`
            : "Exit clearance record exists but departmental sign-offs are still pending.",
          details: {
            exitType: c.exitType,
            clearanceStatus: c.status,
            completedAt: c.completedAt || null,
          },
        });
      }
    }

    if (!requestedType || requestedType === "transfer-in") {
      const admLookup = normalizedCode.startsWith("TI-")
        ? normalizedCode.replace(/^TI-/, "")
        : normalizedCode;
      for (const t of state.transfersIn) {
        const stu = t.studentId ? (store.students || []).find((s) => s.id === t.studentId) : null;
        const refNo = t.previousAdmissionNo
          ? `TI-${t.previousAdmissionNo}`
          : `TI-${String(t.id || "").slice(-6).toUpperCase()}`;
        const codeMatch = isShortCode
          ? normalizedCode ===
            computeDocumentVerificationCode({
              templateType: "transfer-in",
              referenceNo: refNo,
              schoolCode: school.schoolCode,
            })
          : normalizedCode === refNo.toUpperCase() ||
            (t.previousAdmissionNo &&
              admLookup === String(t.previousAdmissionNo).toUpperCase()) ||
            (stu?.admissionNo && admLookup === String(stu.admissionNo).toUpperCase());
        if (!codeMatch) continue;
        const isApproved = t.status === "APPROVED";
        const isRejected = t.status === "REJECTED";
        const className = classNameOf(store, t.placementClassLevelId);
        const streamName = streamInfoOf(store, t.placementStreamId)?.streamName || "";
        return buildResult({
          templateType: "transfer-in",
          referenceNo: refNo,
          stu: stu || { fullName: t.studentName || "Incoming Learner", admissionNo: t.previousAdmissionNo },
          className,
          issuedAt: t.approvedAt || t.createdAt,
          valid: isApproved,
          status: isRejected ? "REVOKED" : isApproved ? "VERIFIED" : "PENDING",
          message: isRejected
            ? "This incoming transfer placement application was declined."
            : isApproved
              ? "Verified official Transfer-In Placement Letter."
              : "Incoming transfer placement record is awaiting administrative approval.",
          details: {
            previousSchool: t.previousSchool,
            previousClass: t.previousClass,
            placementClass: streamName ? `${className} — ${streamName}` : className,
            academicYear: yearNameOf(store, t.academicYearId) || null,
            approvalStatus: t.status,
          },
        });
      }
    }

    return {
      valid: false,
      status: "NOT_FOUND",
      message: "No matching transition document was found in institutional records.",
      documentType: requestedType || null,
      referenceNo: cleanCode,
      verificationCode: isShortCode ? normalizedCode : null,
      signatureVerified: null,
    };
  },
};
