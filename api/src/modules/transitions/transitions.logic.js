import { createHmac, timingSafeEqual } from "node:crypto";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from "../../shared/errors/AppError.js";
import { schoolInitials } from "../../shared/sequences.js";

export const STUDENT_LIFECYCLE_STATUSES = [
  "ACTIVE",
  "SUSPENDED",
  "GRADUATED",
  "TRANSFERRED_OUT",
  "WITHDRAWN",
  "EXPELLED",
];

export const TRANSITION_EVENT_TYPES = [
  "SUSPENSION",
  "EXPULSION",
  "WITHDRAWAL",
  "TRANSFER_OUT",
  "TRANSFER_IN",
  "GRADUATION",
  "REINSTATEMENT",
  "PROMOTION",
  "REPETITION",
  "RE_ADMISSION",
  "REVERSAL",
];

export const EXIT_CLEARANCE_DEPARTMENTS = [
  "FEES",
  "LIBRARY",
  "STORES",
  "BOARDING",
  "TEXTBOOKS",
  "OTHER",
];

export const PROMOTION_DECISIONS = [
  "PROMOTE",
  "REPEAT",
  "GRADUATE",
  "HOLD",
  "EXCLUDE",
];

export const ALLOWED_TRANSITIONS = Object.freeze({
  ACTIVE: new Set([
    "SUSPENDED",
    "TRANSFERRED_OUT",
    "WITHDRAWN",
    "EXPELLED",
    "GRADUATED",
  ]),
  SUSPENDED: new Set(["ACTIVE", "EXPELLED", "WITHDRAWN", "TRANSFERRED_OUT"]),
  WITHDRAWN: new Set(["ACTIVE"]),
  TRANSFERRED_OUT: new Set(["ACTIVE"]),
  GRADUATED: new Set(["ACTIVE"]),
  EXPELLED: new Set(["ACTIVE"]),
});

export function assertTransitionAllowed(
  fromStatus,
  toStatus,
  { isReadmission = false, isAdminReversal = false, reason = "" } = {},
) {
  const from = String(fromStatus || "").toUpperCase();
  const to = String(toStatus || "").toUpperCase();

  if (!STUDENT_LIFECYCLE_STATUSES.includes(from)) {
    throw new ConflictError(`Unknown current student status: ${from}`);
  }
  if (!STUDENT_LIFECYCLE_STATUSES.includes(to)) {
    throw new BadRequestError(`Unknown target student status: ${to}`);
  }
  if (from === to) {
    throw new ConflictError(`Student is already in ${to} status`);
  }

  const allowed = ALLOWED_TRANSITIONS[from];
  if (!allowed || !allowed.has(to)) {
    throw new ConflictError(
      `Transition from ${from} to ${to} is not permitted`,
    );
  }

  if (from === "WITHDRAWN" || from === "TRANSFERRED_OUT") {
    if (!isReadmission) {
      throw new ConflictError(
        `Students in ${from} status can only return to ACTIVE through re-admission`,
      );
    }
  }

  if (from === "GRADUATED" || from === "EXPELLED") {
    if (!isAdminReversal) {
      throw new ConflictError(
        `${from} is a terminal status and can only be reversed by an administrator with a documented reason`,
      );
    }
    if (!String(reason || "").trim()) {
      throw new BadRequestError(
        "A detailed reason is required to reverse a terminal status",
      );
    }
  }
}

export function assertTwoPersonRule(
  initiatorId,
  approverId,
  operationLabel = "action",
) {
  if (!initiatorId || !approverId) {
    throw new BadRequestError(
      `Both initiator and approver are required for ${operationLabel}`,
    );
  }
  if (String(initiatorId) === String(approverId)) {
    throw new ForbiddenError(
      `Two-person approval enforced: the person approving this ${operationLabel} must differ from the initiator`,
    );
  }
}

export function evaluatePromotionProposal({
  averageScore = null,
  subjectAverages = {},
  feeArrears = 0,
  classLevel,
  nextClassLevel = null,
  finalClassLevelId = null,
  rule = null,
}) {
  const arrears = Number(feeArrears || 0);
  const feeClearanceFlag = arrears > 0;
  const isFinalClass = Boolean(
    classLevel?.isFinal ||
      (finalClassLevelId && classLevel?.id === finalClassLevelId),
  );

  if (isFinalClass && rule?.autoGraduateFinalClass !== false) {
    return {
      proposedDecision: "GRADUATE",
      toClassLevelId: null,
      feeClearanceFlag,
      reason: feeClearanceFlag
        ? "Final class candidate for graduation (pending fee arrears flagged)"
        : "Final class candidate for graduation",
    };
  }

  const activeRule = rule && rule.isActive !== false ? rule : null;
  const failureReasons = [];

  if (activeRule && averageScore !== null && averageScore !== undefined) {
    const minAvg = Number(activeRule.minAverage ?? 0);
    if (Number(averageScore) < minAvg) {
      failureReasons.push(
        `Average ${Number(averageScore).toFixed(1)}% is below ${minAvg}%`,
      );
    }
  }

  if (activeRule && Array.isArray(activeRule.requiredSubjects)) {
    for (const req of activeRule.requiredSubjects) {
      const key = req.subjectId || req.subjectCode || req.code || req.name;
      if (!key) continue;
      const score =
        subjectAverages[req.subjectId] ??
        subjectAverages[req.subjectCode] ??
        subjectAverages[req.code] ??
        null;
      if (score !== null && score !== undefined) {
        const minReq = Number(req.minScore ?? activeRule.minAverage ?? 50);
        if (Number(score) < minReq) {
          failureReasons.push(
            `${req.name || req.subjectCode || "Required subject"} (${Number(score).toFixed(1)}%) below ${minReq}%`,
          );
        }
      }
    }
  }

  if (activeRule?.requireFeeClearance && feeClearanceFlag) {
    failureReasons.push(
      `Outstanding fee balance KES ${arrears.toLocaleString("en-US")}`,
    );
  }

  if (failureReasons.length > 0) {
    return {
      proposedDecision: "REPEAT",
      toClassLevelId: classLevel?.id || null,
      feeClearanceFlag,
      reason: failureReasons.join("; "),
    };
  }

  if (!nextClassLevel) {
    return {
      proposedDecision: "HOLD",
      toClassLevelId: null,
      feeClearanceFlag,
      reason: "No next class level configured after this class",
    };
  }

  return {
    proposedDecision: "PROMOTE",
    toClassLevelId: nextClassLevel.id,
    feeClearanceFlag,
    reason: feeClearanceFlag
      ? "Meets academic promotion criteria (fee arrears flagged)"
      : "Meets promotion criteria",
  };
}

export function allocateStreams({
  items = [],
  streamsByClassLevel = new Map(),
  mode = "KEEP",
  manualMap = {},
}) {
  const normalizedMode = String(mode || "KEEP").toUpperCase();
  const roundRobinCounters = new Map();

  const sortedItems = [...items].sort((a, b) =>
    String(a.studentName || a.studentId).localeCompare(
      String(b.studentName || b.studentId),
    ),
  );

  return sortedItems.map((item) => {
    const decision = item.decision || item.proposedDecision;
    if (!["PROMOTE", "REPEAT"].includes(decision)) {
      return {
        ...item,
        toStreamId: null,
      };
    }

    const targetClassId =
      decision === "REPEAT" ? item.fromClassLevelId : item.toClassLevelId;
    const candidateStreams = (
      streamsByClassLevel instanceof Map
        ? streamsByClassLevel.get(targetClassId)
        : streamsByClassLevel?.[targetClassId]
    ) || [];

    if (!candidateStreams.length) {
      return {
        ...item,
        toStreamId: null,
      };
    }

    if (normalizedMode === "MANUAL") {
      const explicitStreamId =
        manualMap[item.id] || manualMap[item.studentId] || item.toStreamId;
      const valid = candidateStreams.find((s) => s.id === explicitStreamId);
      return {
        ...item,
        toStreamId: valid ? valid.id : candidateStreams[0].id,
      };
    }

    if (normalizedMode === "REBALANCE") {
      const idx = roundRobinCounters.get(targetClassId) || 0;
      const chosen = candidateStreams[idx % candidateStreams.length];
      roundRobinCounters.set(targetClassId, idx + 1);
      return {
        ...item,
        toStreamId: chosen.id,
      };
    }

    // KEEP mode: keep same stream ID on repeat, or match stream name in target class
    if (decision === "REPEAT") {
      const sameStream = candidateStreams.find(
        (s) => s.id === item.fromStreamId,
      );
      if (sameStream) {
        return { ...item, toStreamId: sameStream.id };
      }
    }

    const byName = candidateStreams.find(
      (s) =>
        item.fromStreamName &&
        s.name.trim().toLowerCase() ===
          String(item.fromStreamName).trim().toLowerCase(),
    );
    return {
      ...item,
      toStreamId: (byName || candidateStreams[0]).id,
    };
  });
}

export function canRollbackPromotionRun({
  run,
  rollbackWindowHours = 72,
  now = new Date(),
  hasDownstreamInvoices = false,
  hasDownstreamAttendance = false,
}) {
  if (!run || run.status !== "EXECUTED") {
    return {
      allowed: false,
      reason: "Only executed promotion runs can be rolled back.",
    };
  }
  if (!run.executedAt) {
    return {
      allowed: false,
      reason: "Execution timestamp is missing for this promotion run.",
    };
  }
  const windowHours = Number(rollbackWindowHours ?? 72);
  const elapsedHours =
    (now.getTime() - new Date(run.executedAt).getTime()) / (1000 * 60 * 60);
  if (elapsedHours > windowHours) {
    return {
      allowed: false,
      reason: `Rollback window of ${windowHours} hours has expired.`,
    };
  }
  if (hasDownstreamInvoices) {
    return {
      allowed: false,
      reason:
        "Cannot roll back because fee invoices already exist for the newly created enrollments.",
    };
  }
  if (hasDownstreamAttendance) {
    return {
      allowed: false,
      reason:
        "Cannot roll back because attendance records already exist for the newly created enrollments.",
    };
  }
  return { allowed: true, reason: null };
}

export function formatCertificateNo(schoolName, year, seq) {
  const initials = schoolInitials(schoolName || "SCH").slice(0, 5);
  return `CERT-${initials}-${year}-${String(seq).padStart(5, "0")}`;
}

export function formatLeavingCertificateNo(schoolName, year, seq) {
  const initials = schoolInitials(schoolName || "SCH").slice(0, 5);
  return `LC-${initials}-${year}-${String(seq).padStart(5, "0")}`;
}

export function formatTransferLetterNo(schoolName, year, seq) {
  const initials = schoolInitials(schoolName || "SCH").slice(0, 5);
  return `TR-${initials}-${year}-${String(seq).padStart(5, "0")}`;
}

export function buildTransitionReportSummary({
  changes = [],
  transfersIn = [],
  pendingClearancesCount = 0,
}) {
  const byType = {
    PROMOTION: 0,
    REPETITION: 0,
    GRADUATION: 0,
    TRANSFER_OUT: 0,
    TRANSFER_IN: 0,
    SUSPENSION: 0,
    WITHDRAWAL: 0,
    EXPULSION: 0,
    REINSTATEMENT: 0,
    RE_ADMISSION: 0,
    REVERSAL: 0,
  };

  for (const row of changes) {
    if (row?.type && Object.hasOwn(byType, row.type)) {
      byType[row.type] += 1;
    }
  }

  return {
    promoted: byType.PROMOTION,
    repeated: byType.REPETITION,
    graduated: byType.GRADUATION,
    transferredOut: byType.TRANSFER_OUT,
    transferredIn: Math.max(byType.TRANSFER_IN, transfersIn.length),
    suspended: byType.SUSPENSION,
    withdrawn: byType.WITHDRAWAL,
    expelled: byType.EXPULSION,
    reinstated: byType.REINSTATEMENT,
    readmitted: byType.RE_ADMISSION,
    reversed: byType.REVERSAL,
    pendingClearances: Number(pendingClearancesCount || 0),
    totalEvents: changes.length,
    byType,
  };
}

export const VERIFIABLE_DOCUMENT_TYPES = Object.freeze([
  "transfer-in",
  "transfer-out",
  "exit-clearance",
  "graduation-certificate",
  "leaving-certificate",
]);

function fnv1aHash32(input, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, "0");
}

export function computeDocumentVerificationCode({
  templateType = "",
  referenceNo = "",
  schoolCode = "",
} = {}) {
  const ref = String(referenceNo || "").trim().toUpperCase();
  if (!ref) return "";
  const type = String(templateType || "").trim().toLowerCase();
  const school = String(schoolCode || "").trim().toUpperCase();
  const digest = fnv1aHash32(`${type}|${ref}|${school}`, 0x811c9dc5);
  return `SMIS-${digest}`;
}

function canonicalSignatureInput({
  templateType = "",
  referenceNo = "",
  recordId = "",
  schoolId = "",
}) {
  return [
    String(templateType || "").trim().toLowerCase(),
    String(referenceNo || "").trim().toUpperCase(),
    String(recordId || "").trim(),
    String(schoolId || "").trim(),
  ].join("|");
}

export function signVerificationPayload(payload, secret) {
  const ref = String(payload?.referenceNo || "").trim();
  if (!ref || !secret || !payload?.recordId || !payload?.schoolId) {
    return null;
  }
  return createHmac("sha256", String(secret))
    .update(canonicalSignatureInput(payload))
    .digest("base64url")
    .slice(0, 24);
}

export function verifyVerificationSignature(payload, signature, secret) {
  const expected = signVerificationPayload(payload, secret);
  const provided = String(signature || "").trim();
  if (!expected || !provided) return false;
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

export function buildVerificationPath({
  referenceNo = "",
  templateType = "",
  schoolCode = "",
  signature = "",
} = {}) {
  const params = new URLSearchParams();
  if (referenceNo) params.set("code", String(referenceNo).trim());
  if (templateType) params.set("type", String(templateType).trim());
  if (schoolCode) params.set("school", String(schoolCode).trim());
  if (signature) params.set("sig", String(signature).trim());
  const qs = params.toString();
  return qs ? `/verify-document?${qs}` : "/verify-document";
}

