import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  attendance,
  attendanceRecords,
  attendanceSessions,
  authorizedGuardians,
  enrollments,
  parents,
  parentStudents,
  studentPickups,
  students,
  users,
  visitorBlacklist,
  visitors,
  visitorSettings,
  visitPurposes,
  visits,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import {
  sendBlacklistAttemptAlertEmail,
  sendStudentPickupNotificationEmail,
  sendVisitorArrivalHostEmail,
} from "../../shared/email.js";
import { sendStudentPickupSms } from "../../shared/sms.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  buildVisitorReportsPayload,
  canViewFullIdNumber,
  DEFAULT_VISIT_PURPOSES,
  formatBadgeNumber,
  formatIdNumberForActor,
  isExpiredExpectedVisit,
  isUnclosedPastEodVisit,
  normalizeIdNumber,
  normalizeRole,
  verifyPickupAuthorization,
} from "./visitors.logic.js";

const GATE_OPERATOR_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "BRANCH_ADMIN",
]);
const ADMIN_MANAGER_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER"]);

function hasVisitorsModuleStaffAccess(actor) {
  return (
    normalizeRole(actor?.role) === "STAFF" &&
    Array.isArray(actor?.modulePermissions) &&
    actor.modulePermissions.includes("VISITORS")
  );
}

function isGateOperator(actor) {
  return (
    GATE_OPERATOR_ROLES.has(normalizeRole(actor?.role)) ||
    hasVisitorsModuleStaffAccess(actor)
  );
}

function isAdminOrManager(actor) {
  return ADMIN_MANAGER_ROLES.has(normalizeRole(actor?.role));
}

function formatStudentName(student) {
  return [student?.firstName, student?.middleName, student?.lastName]
    .filter(Boolean)
    .join(" ");
}

function serializeVisitor(row, actor) {
  if (!row) return null;
  const idView = formatIdNumberForActor(row.idNumber, actor);
  return {
    id: row.id,
    schoolId: row.schoolId,
    fullName: row.fullName,
    idType: row.idType,
    idNumber: idView.idNumber,
    maskedIdNumber: idView.maskedIdNumber,
    idNumberMasked: idView.idNumberMasked,
    phone: row.phone,
    email: row.email || null,
    company: row.company || null,
    photoUrl: row.photoUrl || null,
    isBlacklisted: Boolean(row.isBlacklisted),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeGuardian(row, actor) {
  if (!row) return null;
  const idView = formatIdNumberForActor(row.idNumber, actor);
  return {
    id: row.id,
    schoolId: row.schoolId,
    studentId: row.studentId,
    fullName: row.fullName,
    relationship: row.relationship,
    idNumber: idView.idNumber,
    maskedIdNumber: idView.maskedIdNumber,
    idNumberMasked: idView.idNumberMasked,
    phone: row.phone,
    isActive: Boolean(row.isActive),
    createdBy: row.createdBy || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function ensureSettingsAndPurposes(database, schoolId) {
  let [settings] = await database
    .select()
    .from(visitorSettings)
    .where(eq(visitorSettings.schoolId, schoolId))
    .limit(1);

  if (!settings) {
    const [created] = await database
      .insert(visitorSettings)
      .values({
        id: randomUUID(),
        schoolId,
        noShowWindowMinutes: 60,
        retentionDays: 365,
        eodFlagHour: 18,
        badgePrefix: "VIS",
        nextBadgeSequence: 1,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      settings = created;
    } else {
      [settings] = await database
        .select()
        .from(visitorSettings)
        .where(eq(visitorSettings.schoolId, schoolId))
        .limit(1);
    }
  }

  let purposes = await database
    .select()
    .from(visitPurposes)
    .where(eq(visitPurposes.schoolId, schoolId))
    .orderBy(asc(visitPurposes.createdAt), asc(visitPurposes.label));

  if (purposes.length === 0) {
    await database
      .insert(visitPurposes)
      .values(
        DEFAULT_VISIT_PURPOSES.map((item) => ({
          id: randomUUID(),
          schoolId,
          name: item.name,
          label: item.label,
          isActive: true,
          isSystem: item.isSystem,
        })),
      )
      .onConflictDoNothing();

    purposes = await database
      .select()
      .from(visitPurposes)
      .where(eq(visitPurposes.schoolId, schoolId))
      .orderBy(asc(visitPurposes.createdAt), asc(visitPurposes.label));
  }

  return { settings, purposes };
}

async function allocateBadgeNumber(database, schoolId, requestedBadge = null) {
  if (requestedBadge && String(requestedBadge).trim()) {
    return String(requestedBadge).trim().toUpperCase();
  }
  const { settings } = await ensureSettingsAndPurposes(database, schoolId);
  const nextSeq = Number(settings?.nextBadgeSequence || 1);
  const badge = formatBadgeNumber(settings?.badgePrefix || "VIS", nextSeq);
  await database
    .update(visitorSettings)
    .set({
      nextBadgeSequence: nextSeq + 1,
      updatedAt: new Date(),
    })
    .where(eq(visitorSettings.schoolId, schoolId));
  return badge;
}

async function resolveOrCreateVisitor(database, schoolId, input, actor, auditContext) {
  if (input.visitorId) {
    const [existingById] = await database
      .select()
      .from(visitors)
      .where(
        and(eq(visitors.id, input.visitorId), eq(visitors.schoolId, schoolId)),
      )
      .limit(1);
    if (!existingById) {
      throw new NotFoundError("Visitor record not found");
    }
    return existingById;
  }

  const normalizedId = normalizeIdNumber(input.idNumber);
  const [existingByIdNumber] = await database
    .select()
    .from(visitors)
    .where(
      and(
        eq(visitors.schoolId, schoolId),
        sql`upper(btrim(${visitors.idNumber})) = ${normalizedId}`,
      ),
    )
    .limit(1);

  if (existingByIdNumber) {
    return existingByIdNumber;
  }

  const [created] = await database
    .insert(visitors)
    .values({
      id: randomUUID(),
      schoolId,
      fullName: input.fullName.trim(),
      idType: input.idType || "NATIONAL_ID",
      idNumber: normalizedId,
      phone: input.phone.trim(),
      email: input.email || null,
      company: input.company || null,
      photoUrl: input.photoUrl || null,
      isBlacklisted: false,
    })
    .returning();

  await recordAudit({
    action: "CREATE",
    actorId: actor?.id || null,
    schoolId,
    entityType: "VISITOR",
    entityId: created.id,
    ipAddress: auditContext?.ipAddress,
    userAgent: auditContext?.userAgent,
    metadata: {
      fullName: created.fullName,
      idType: created.idType,
      company: created.company,
    },
  });

  return created;
}

async function validateVisitParties(
  database,
  schoolId,
  { purposeId, hostStaffId = null, hostStudentId = null },
) {
  const [purpose] = await database
    .select()
    .from(visitPurposes)
    .where(
      and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
    )
    .limit(1);
  if (!purpose || !purpose.isActive) {
    throw new BadRequestError("Selected visit purpose is invalid or inactive");
  }

  let hostUser = null;
  if (hostStaffId) {
    const [foundHost] = await database
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(and(eq(users.id, hostStaffId), eq(users.schoolId, schoolId)))
      .limit(1);
    if (!foundHost || !foundHost.isActive) {
      throw new BadRequestError("Selected staff host was not found in this school");
    }
    hostUser = foundHost;
  }

  let hostStudent = null;
  if (hostStudentId) {
    const [foundStudent] = await database
      .select({
        id: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        admissionNo: students.admissionNo,
      })
      .from(students)
      .where(and(eq(students.id, hostStudentId), eq(students.schoolId, schoolId)))
      .limit(1);
    if (!foundStudent) {
      throw new BadRequestError("Selected student was not found in this school");
    }
    hostStudent = foundStudent;
  }

  return { purpose, hostUser, hostStudent };
}

async function notifySchoolAdminsOfBlacklistAttempt(
  database,
  schoolId,
  { visitor, reason, actor, attemptTime },
) {
  const adminRows = await database
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(
      and(
        eq(users.schoolId, schoolId),
        eq(users.isActive, true),
        inArray(users.role, ["ADMIN", "MANAGER"]),
      ),
    );

  const idMasked = formatIdNumberForActor(visitor.idNumber, {
    role: "STAFF",
  }).maskedIdNumber;

  for (const admin of adminRows) {
    if (!admin.email) continue;
    await sendBlacklistAttemptAlertEmail({
      to: admin.email,
      adminName: admin.fullName,
      visitorName: visitor.fullName,
      idNumberMasked: idMasked,
      reason,
      attemptedByName: actor?.fullName || actor?.email || "Gate Staff",
      attemptedAt: attemptTime,
    });
  }
}

async function enforceBlacklistCheck(
  database,
  schoolId,
  visitor,
  {
    existingVisit = null,
    purposeId = null,
    hostStaffId = null,
    hostStudentId = null,
    vehiclePlate = null,
    itemsDeclared = null,
    notes = null,
    actor,
    auditContext,
  },
) {
  const [activeWatchlistEntry] = await database
    .select()
    .from(visitorBlacklist)
    .where(
      and(
        eq(visitorBlacklist.schoolId, schoolId),
        eq(visitorBlacklist.visitorId, visitor.id),
        isNull(visitorBlacklist.removedAt),
      ),
    )
    .orderBy(desc(visitorBlacklist.addedAt))
    .limit(1);

  if (!visitor.isBlacklisted && !activeWatchlistEntry) {
    return;
  }

  const now = new Date();
  const reasonText =
    activeWatchlistEntry?.reason || "Visitor flagged on school watchlist";
  const denialReason = `Blocked: Watchlist match — ${reasonText}`;

  let deniedVisitId = existingVisit?.id || null;
  if (existingVisit) {
    await database
      .update(visits)
      .set({
        status: "DENIED",
        denialReason,
        deniedBy: actor?.id || null,
        updatedAt: now,
      })
      .where(
        and(eq(visits.id, existingVisit.id), eq(visits.schoolId, schoolId)),
      );
  } else if (purposeId) {
    deniedVisitId = randomUUID();
    await database.insert(visits).values({
      id: deniedVisitId,
      schoolId,
      visitorId: visitor.id,
      purposeId,
      hostStaffId,
      hostStudentId,
      status: "DENIED",
      vehiclePlate: vehiclePlate || null,
      itemsDeclared: itemsDeclared || null,
      notes: notes || null,
      denialReason,
      deniedBy: actor?.id || null,
    });
  }

  await recordAudit({
    action: "UPDATE",
    actorId: actor?.id || null,
    schoolId,
    entityType: "VISITOR_BLACKLIST_BLOCK",
    entityId: deniedVisitId || visitor.id,
    ipAddress: auditContext?.ipAddress,
    userAgent: auditContext?.userAgent,
    metadata: {
      visitorId: visitor.id,
      visitorName: visitor.fullName,
      reason: reasonText,
      visitId: deniedVisitId,
    },
  });

  await notifySchoolAdminsOfBlacklistAttempt(database, schoolId, {
    visitor,
    reason: reasonText,
    actor,
    attemptTime: now,
  });

  throw new ForbiddenError(
    `Check-in blocked: ${visitor.fullName} is on the school watchlist (${reasonText}). Administrators have been alerted.`,
    { code: "VISITOR_BLACKLISTED" },
  );
}

async function decorateVisits(database, schoolId, visitRows = [], actor = null) {
  if (visitRows.length === 0) return [];
  const visitorIds = Array.from(
    new Set(visitRows.map((v) => v.visitorId).filter(Boolean)),
  );
  const purposeIds = Array.from(
    new Set(visitRows.map((v) => v.purposeId).filter(Boolean)),
  );
  const userIds = Array.from(
    new Set(
      visitRows
        .flatMap((v) => [
          v.hostStaffId,
          v.preRegisteredBy,
          v.checkedInBy,
          v.checkedOutBy,
          v.deniedBy,
        ])
        .filter(Boolean),
    ),
  );
  const studentIds = Array.from(
    new Set(visitRows.map((v) => v.hostStudentId).filter(Boolean)),
  );

  const [visitorRows, purposeRows, userRows, studentRows] = await Promise.all([
    visitorIds.length
      ? database
          .select()
          .from(visitors)
          .where(
            and(
              eq(visitors.schoolId, schoolId),
              inArray(visitors.id, visitorIds),
            ),
          )
      : Promise.resolve([]),
    purposeIds.length
      ? database
          .select()
          .from(visitPurposes)
          .where(
            and(
              eq(visitPurposes.schoolId, schoolId),
              inArray(visitPurposes.id, purposeIds),
            ),
          )
      : Promise.resolve([]),
    userIds.length
      ? database
          .select({
            id: users.id,
            fullName: users.fullName,
            role: users.role,
            email: users.email,
          })
          .from(users)
          .where(and(eq(users.schoolId, schoolId), inArray(users.id, userIds)))
      : Promise.resolve([]),
    studentIds.length
      ? database
          .select({
            id: students.id,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
          })
          .from(students)
          .where(
            and(eq(students.schoolId, schoolId), inArray(students.id, studentIds)),
          )
      : Promise.resolve([]),
  ]);

  const visitorMap = new Map(visitorRows.map((r) => [r.id, r]));
  const purposeMap = new Map(purposeRows.map((r) => [r.id, r]));
  const userMap = new Map(userRows.map((r) => [r.id, r]));
  const studentMap = new Map(studentRows.map((r) => [r.id, r]));

  return visitRows.map((row) => {
    const visitor = visitorMap.get(row.visitorId);
    const purpose = purposeMap.get(row.purposeId);
    const hostStaff = row.hostStaffId ? userMap.get(row.hostStaffId) : null;
    const hostStudent = row.hostStudentId
      ? studentMap.get(row.hostStudentId)
      : null;
    const idView = formatIdNumberForActor(visitor?.idNumber, actor);
    return {
      ...row,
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
      hostStudentName: hostStudent ? formatStudentName(hostStudent) : null,
      hostStudentAdmissionNo: hostStudent?.admissionNo || null,
      checkedInByName: row.checkedInBy
        ? userMap.get(row.checkedInBy)?.fullName || null
        : null,
      checkedOutByName: row.checkedOutBy
        ? userMap.get(row.checkedOutBy)?.fullName || null
        : null,
      deniedByName: row.deniedBy
        ? userMap.get(row.deniedBy)?.fullName || null
        : null,
    };
  });
}

async function assertStudentInSchool(database, schoolId, studentId) {
  const [student] = await database
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);
  if (!student) {
    throw new NotFoundError("Student not found");
  }
  return student;
}

async function assertParentOwnsStudent(database, schoolId, studentId, actor) {
  const [parent] = await database
    .select()
    .from(parents)
    .where(and(eq(parents.schoolId, schoolId), eq(parents.userId, actor.id)))
    .limit(1);
  if (!parent) {
    throw new ForbiddenError("Parent profile not found for this account");
  }
  const [link] = await database
    .select()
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
      "Parents can only access or manage authorized guardians for their own linked children",
    );
  }
  return { parent, link };
}

export class VisitorsService {
  static async syncLifecycleJobs(
    schoolId,
    { runRetention = false, actor = null, auditContext = null } = {},
  ) {
    const database = getDatabase();
    const { settings } = await ensureSettingsAndPurposes(database, schoolId);
    const now = new Date();

    const expectedRows = await database
      .select()
      .from(visits)
      .where(and(eq(visits.schoolId, schoolId), eq(visits.status, "EXPECTED")));

    const expiredIds = expectedRows
      .filter((v) =>
        isExpiredExpectedVisit(v, now, settings?.noShowWindowMinutes ?? 60),
      )
      .map((v) => v.id);

    if (expiredIds.length > 0) {
      await database
        .update(visits)
        .set({
          status: "NO_SHOW",
          noShowMarkedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(visits.schoolId, schoolId), inArray(visits.id, expiredIds)),
        );
    }

    const activeRows = await database
      .select()
      .from(visits)
      .where(
        and(
          eq(visits.schoolId, schoolId),
          eq(visits.status, "CHECKED_IN"),
          isNull(visits.flaggedUnclosedAt),
        ),
      );

    const eodIds = activeRows
      .filter((v) => isUnclosedPastEodVisit(v, now, settings?.eodFlagHour ?? 18))
      .map((v) => v.id);

    if (eodIds.length > 0) {
      await database
        .update(visits)
        .set({
          flaggedUnclosedAt: now,
          updatedAt: now,
        })
        .where(and(eq(visits.schoolId, schoolId), inArray(visits.id, eodIds)));
    }

    let retentionPruned = 0;
    if (runRetention && settings?.retentionDays) {
      const cutoff = new Date(
        now.getTime() - Number(settings.retentionDays) * 86_400_000,
      );
      const deleted = await database
        .delete(visits)
        .where(
          and(
            eq(visits.schoolId, schoolId),
            lt(visits.createdAt, cutoff),
            inArray(visits.status, [
              "CHECKED_OUT",
              "DENIED",
              "NO_SHOW",
              "CANCELLED",
            ]),
          ),
        )
        .returning({ id: visits.id });
      retentionPruned = deleted.length;
    }

    if (
      actor &&
      (expiredIds.length > 0 || eodIds.length > 0 || retentionPruned > 0)
    ) {
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "VISITOR_LIFECYCLE_JOBS",
        entityId: schoolId,
        ipAddress: auditContext?.ipAddress,
        userAgent: auditContext?.userAgent,
        metadata: {
          noShowMarked: expiredIds.length,
          eodFlagged: eodIds.length,
          retentionPruned,
        },
      });
    }

    return {
      noShowMarked: expiredIds.length,
      eodFlagged: eodIds.length,
      retentionPruned,
    };
  }

  static async getMetadata(schoolId, actor) {
    const database = getDatabase();
    const { settings, purposes } = await ensureSettingsAndPurposes(
      database,
      schoolId,
    );

    const isParent = normalizeRole(actor?.role) === "PARENT";
    const [hostRows, studentRows] = isParent
      ? [[], []]
      : await Promise.all([
          database
            .select({
              id: users.id,
              fullName: users.fullName,
              email: users.email,
              role: users.role,
              branchId: users.branchId,
            })
            .from(users)
            .where(
              and(
                eq(users.schoolId, schoolId),
                eq(users.isActive, true),
                inArray(users.role, [
                  "ADMIN",
                  "BRANCH_ADMIN",
                  "MANAGER",
                  "TEACHER",
                  "STAFF",
                ]),
              ),
            )
            .orderBy(asc(users.fullName)),
          database
            .select({
              id: students.id,
              firstName: students.firstName,
              middleName: students.middleName,
              lastName: students.lastName,
              admissionNo: students.admissionNo,
              lifecycleStatus: students.lifecycleStatus,
            })
            .from(students)
            .where(
              and(
                eq(students.schoolId, schoolId),
                eq(students.isActive, true),
                eq(students.lifecycleStatus, "ACTIVE"),
              ),
            )
            .orderBy(asc(students.firstName), asc(students.lastName)),
        ]);

    return {
      purposes,
      hosts: hostRows,
      students: studentRows.map((s) => ({
        id: s.id,
        fullName: formatStudentName(s),
        admissionNo: s.admissionNo || null,
      })),
      settings: {
        noShowWindowMinutes: settings.noShowWindowMinutes,
        retentionDays: settings.retentionDays,
        eodFlagHour: settings.eodFlagHour,
        badgePrefix: settings.badgePrefix,
      },
      capabilities: {
        canViewFullId: canViewFullIdNumber(actor),
        canManageBlacklist: isAdminOrManager(actor),
        canManageSettings: isAdminOrManager(actor),
        isGateOperator: isGateOperator(actor),
      },
    };
  }

  static async searchVisitors(schoolId, actor, query) {
    if (!isGateOperator(actor) && normalizeRole(actor?.role) !== "TEACHER") {
      throw new ForbiddenError("You do not have access to visitor lookups");
    }

    const database = getDatabase();
    const conditions = [eq(visitors.schoolId, schoolId)];

    if (query.idNumber) {
      const normalized = normalizeIdNumber(query.idNumber);
      conditions.push(sql`upper(btrim(${visitors.idNumber})) = ${normalized}`);
    } else if (query.search) {
      const term = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(visitors.fullName, term),
          ilike(visitors.phone, term),
          ilike(visitors.idNumber, term),
          ilike(visitors.company, term),
        ),
      );
    }

    const offset = (query.page - 1) * query.pageSize;
    const rows = await database
      .select()
      .from(visitors)
      .where(and(...conditions))
      .orderBy(desc(visitors.updatedAt), asc(visitors.fullName))
      .limit(query.pageSize)
      .offset(offset);

    const [{ total }] = await database
      .select({ total: sql`count(*)::int` })
      .from(visitors)
      .where(and(...conditions));

    return {
      visitors: rows.map((row) => serializeVisitor(row, actor)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: Number(total || 0),
      },
    };
  }

  static async createVisitor(schoolId, actor, input, auditContext) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError("Only reception or admin staff can register visitors");
    }
    const database = getDatabase();
    const normalizedId = normalizeIdNumber(input.idNumber);
    const [existing] = await database
      .select()
      .from(visitors)
      .where(
        and(
          eq(visitors.schoolId, schoolId),
          sql`upper(btrim(${visitors.idNumber})) = ${normalizedId}`,
        ),
      )
      .limit(1);

    if (existing) {
      return {
        visitor: serializeVisitor(existing, actor),
        reused: true,
      };
    }

    const [created] = await database
      .insert(visitors)
      .values({
        id: randomUUID(),
        schoolId,
        fullName: input.fullName.trim(),
        idType: input.idType || "NATIONAL_ID",
        idNumber: normalizedId,
        phone: input.phone.trim(),
        email: input.email || null,
        company: input.company || null,
        photoUrl: input.photoUrl || null,
        isBlacklisted: false,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISITOR",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { fullName: created.fullName, idType: created.idType },
    });

    return {
      visitor: serializeVisitor(created, actor),
      reused: false,
    };
  }

  static async updateVisitor(schoolId, actor, visitorId, input, auditContext) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError("Only reception or admin staff can update visitor records");
    }
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(visitors)
      .where(and(eq(visitors.id, visitorId), eq(visitors.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Visitor not found");

    const updates = { updatedAt: new Date() };
    if (input.fullName !== undefined) updates.fullName = input.fullName.trim();
    if (input.idType !== undefined) updates.idType = input.idType;
    if (input.idNumber !== undefined) {
      const normalized = normalizeIdNumber(input.idNumber);
      const [conflict] = await database
        .select({ id: visitors.id })
        .from(visitors)
        .where(
          and(
            eq(visitors.schoolId, schoolId),
            sql`upper(btrim(${visitors.idNumber})) = ${normalized}`,
          ),
        )
        .limit(1);
      if (conflict && conflict.id !== visitorId) {
        throw new ConflictError("Another visitor already uses that ID number");
      }
      updates.idNumber = normalized;
    }
    if (input.phone !== undefined) updates.phone = input.phone.trim();
    if (input.email !== undefined) updates.email = input.email;
    if (input.company !== undefined) updates.company = input.company;
    if (input.photoUrl !== undefined) updates.photoUrl = input.photoUrl;

    const [updated] = await database
      .update(visitors)
      .set(updates)
      .where(and(eq(visitors.id, visitorId), eq(visitors.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISITOR",
      entityId: visitorId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { updatedFields: Object.keys(updates) },
    });

    return serializeVisitor(updated, actor);
  }

  static async listVisits(schoolId, actor, query) {
    const database = getDatabase();
    await this.syncLifecycleJobs(schoolId);

    const role = normalizeRole(actor?.role);
    const conditions = [eq(visits.schoolId, schoolId)];

    if (role === "TEACHER") {
      conditions.push(eq(visits.hostStaffId, actor.id));
    } else if (!isGateOperator(actor)) {
      throw new ForbiddenError("You do not have permission to view visits");
    }

    if (query.status) {
      conditions.push(eq(visits.status, query.status));
    }
    if (query.hostStaffId && role !== "TEACHER") {
      conditions.push(eq(visits.hostStaffId, query.hostStaffId));
    }
    if (query.purposeId) {
      conditions.push(eq(visits.purposeId, query.purposeId));
    }
    if (query.flaggedOnly) {
      conditions.push(
        and(
          eq(visits.status, "CHECKED_IN"),
          sql`${visits.flaggedUnclosedAt} IS NOT NULL`,
        ),
      );
    }

    if (query.date) {
      const dayStart = new Date(`${query.date}T00:00:00.000Z`);
      const dayEnd = new Date(`${query.date}T23:59:59.999Z`);
      conditions.push(
        or(
          and(gte(visits.checkInAt, dayStart), lte(visits.checkInAt, dayEnd)),
          and(gte(visits.expectedAt, dayStart), lte(visits.expectedAt, dayEnd)),
          and(
            isNull(visits.checkInAt),
            isNull(visits.expectedAt),
            gte(visits.createdAt, dayStart),
            lte(visits.createdAt, dayEnd),
          ),
        ),
      );
    } else if (query.fromDate || query.toDate) {
      if (query.fromDate) {
        const start = new Date(`${query.fromDate}T00:00:00.000Z`);
        conditions.push(
          gte(
            sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`,
            start,
          ),
        );
      }
      if (query.toDate) {
        const end = new Date(`${query.toDate}T23:59:59.999Z`);
        conditions.push(
          lte(
            sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`,
            end,
          ),
        );
      }
    }

    const rawRows = await database
      .select()
      .from(visits)
      .where(and(...conditions))
      .orderBy(
        desc(sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`),
      );

    let decorated = await decorateVisits(database, schoolId, rawRows, actor);
    if (query.search) {
      const needle = query.search.trim().toLowerCase();
      decorated = decorated.filter((item) =>
        [
          item.visitorName,
          item.visitorPhone,
          item.visitorCompany,
          item.badgeNumber,
          item.hostName,
          item.purposeLabel,
          item.vehiclePlate,
        ]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(needle)),
      );
    }

    const total = decorated.length;
    const offset = (query.page - 1) * query.pageSize;
    const paged = decorated.slice(offset, offset + query.pageSize);

    return {
      visits: paged,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
      },
    };
  }

  static async listOnSiteVisits(schoolId, actor) {
    if (!isGateOperator(actor) && normalizeRole(actor?.role) !== "TEACHER") {
      throw new ForbiddenError("You do not have permission to view on-site visitors");
    }
    const database = getDatabase();
    await this.syncLifecycleJobs(schoolId);

    const role = normalizeRole(actor?.role);
    const baseConditions = [eq(visits.schoolId, schoolId)];
    if (role === "TEACHER") {
      baseConditions.push(eq(visits.hostStaffId, actor.id));
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    const todayStart = new Date(`${todayKey}T00:00:00.000Z`);
    const todayEnd = new Date(`${todayKey}T23:59:59.999Z`);

    const [onSiteRows, expectedTodayRows, checkedOutTodayRows] =
      await Promise.all([
        database
          .select()
          .from(visits)
          .where(and(...baseConditions, eq(visits.status, "CHECKED_IN")))
          .orderBy(desc(visits.checkInAt)),
        database
          .select({ id: visits.id })
          .from(visits)
          .where(
            and(
              ...baseConditions,
              eq(visits.status, "EXPECTED"),
              gte(visits.expectedAt, todayStart),
              lte(visits.expectedAt, todayEnd),
            ),
          ),
        database
          .select({ id: visits.id })
          .from(visits)
          .where(
            and(
              ...baseConditions,
              eq(visits.status, "CHECKED_OUT"),
              gte(visits.checkOutAt, todayStart),
              lte(visits.checkOutAt, todayEnd),
            ),
          ),
      ]);

    const decorated = await decorateVisits(database, schoolId, onSiteRows, actor);
    return {
      visits: decorated,
      summary: {
        onSiteCount: decorated.length,
        flaggedUnclosedCount: decorated.filter((v) =>
          Boolean(v.flaggedUnclosedAt),
        ).length,
        expectedTodayCount: expectedTodayRows.length,
        checkedOutTodayCount: checkedOutTodayRows.length,
      },
    };
  }

  static async preRegisterVisit(schoolId, actor, input, auditContext) {
    const role = normalizeRole(actor?.role);
    if (!isGateOperator(actor) && role !== "TEACHER") {
      throw new ForbiddenError("You do not have permission to pre-register visitors");
    }
    const database = getDatabase();
    await ensureSettingsAndPurposes(database, schoolId);

    const effectiveHostId =
      role === "TEACHER" ? actor.id : input.hostStaffId || null;

    if (role === "TEACHER" && input.hostStaffId && input.hostStaffId !== actor.id) {
      throw new ForbiddenError(
        "Teachers can only pre-register visitors they are hosting themselves",
      );
    }

    await validateVisitParties(database, schoolId, {
      purposeId: input.purposeId,
      hostStaffId: effectiveHostId,
      hostStudentId: input.hostStudentId || null,
    });

    const visitor = await resolveOrCreateVisitor(
      database,
      schoolId,
      input,
      actor,
      auditContext,
    );

    if (visitor.isBlacklisted) {
      throw new ForbiddenError(
        `Cannot pre-register ${visitor.fullName}: visitor is currently on the school watchlist.`,
        { code: "VISITOR_BLACKLISTED" },
      );
    }

    const [created] = await database
      .insert(visits)
      .values({
        id: randomUUID(),
        schoolId,
        visitorId: visitor.id,
        purposeId: input.purposeId,
        hostStaffId: effectiveHostId,
        hostStudentId: input.hostStudentId || null,
        status: "EXPECTED",
        expectedAt: new Date(input.expectedAt),
        vehiclePlate: input.vehiclePlate || null,
        itemsDeclared: input.itemsDeclared || null,
        notes: input.notes || null,
        preRegisteredBy: actor.id,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_PRE_REGISTRATION",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visitor.id,
        expectedAt: created.expectedAt,
        hostStaffId: effectiveHostId,
      },
    });

    const [decorated] = await decorateVisits(database, schoolId, [created], actor);
    return decorated;
  }

  static async walkInCheckIn(schoolId, actor, input, auditContext) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError(
        "Only reception, gate staff, or administrators can check in walk-in visitors",
      );
    }
    const database = getDatabase();
    await ensureSettingsAndPurposes(database, schoolId);

    const { purpose, hostUser } = await validateVisitParties(
      database,
      schoolId,
      {
        purposeId: input.purposeId,
        hostStaffId: input.hostStaffId || null,
        hostStudentId: input.hostStudentId || null,
      },
    );

    const visitor = await resolveOrCreateVisitor(
      database,
      schoolId,
      input,
      actor,
      auditContext,
    );

    await enforceBlacklistCheck(database, schoolId, visitor, {
      purposeId: input.purposeId,
      hostStaffId: input.hostStaffId || null,
      hostStudentId: input.hostStudentId || null,
      vehiclePlate: input.vehiclePlate,
      itemsDeclared: input.itemsDeclared,
      notes: input.notes,
      actor,
      auditContext,
    });

    const badgeNumber = await allocateBadgeNumber(
      database,
      schoolId,
      input.badgeNumber,
    );
    const now = new Date();

    const [created] = await database
      .insert(visits)
      .values({
        id: randomUUID(),
        schoolId,
        visitorId: visitor.id,
        purposeId: input.purposeId,
        hostStaffId: input.hostStaffId || null,
        hostStudentId: input.hostStudentId || null,
        status: "CHECKED_IN",
        checkInAt: now,
        badgeNumber,
        vehiclePlate: input.vehiclePlate || null,
        itemsDeclared: input.itemsDeclared || null,
        notes: input.notes || null,
        checkedInBy: actor.id,
        hostNotifiedAt: hostUser?.email ? now : null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_CHECK_IN",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visitor.id,
        badgeNumber,
        walkIn: true,
        hostStaffId: input.hostStaffId || null,
      },
    });

    if (hostUser?.email) {
      await sendVisitorArrivalHostEmail({
        to: hostUser.email,
        hostName: hostUser.fullName,
        visitorName: visitor.fullName,
        purposeLabel: purpose.label,
        company: visitor.company,
        badgeNumber,
        checkInAt: now,
      });
    }

    const [decorated] = await decorateVisits(database, schoolId, [created], actor);
    return decorated;
  }

  static async checkInExpectedVisit(
    schoolId,
    actor,
    visitId,
    input,
    auditContext,
  ) {
    const database = getDatabase();
    const [visit] = await database
      .select()
      .from(visits)
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .limit(1);
    if (!visit) throw new NotFoundError("Visit not found");

    const role = normalizeRole(actor?.role);
    const isOwnHostedTeacherVisit =
      role === "TEACHER" && visit.hostStaffId === actor.id;
    if (!isGateOperator(actor) && !isOwnHostedTeacherVisit) {
      throw new ForbiddenError(
        "Only reception staff or the assigned host can check in this arrival",
      );
    }

    if (visit.status !== "EXPECTED") {
      throw new BadRequestError(
        `Only EXPECTED visits can be checked in (current status: ${visit.status})`,
      );
    }

    const [visitor] = await database
      .select()
      .from(visitors)
      .where(
        and(eq(visitors.id, visit.visitorId), eq(visitors.schoolId, schoolId)),
      )
      .limit(1);
    if (!visitor) throw new NotFoundError("Visitor not found");

    await enforceBlacklistCheck(database, schoolId, visitor, {
      existingVisit: visit,
      actor,
      auditContext,
    });

    const badgeNumber = await allocateBadgeNumber(
      database,
      schoolId,
      input?.badgeNumber,
    );
    const now = new Date();

    const [purpose] = await database
      .select()
      .from(visitPurposes)
      .where(eq(visitPurposes.id, visit.purposeId))
      .limit(1);

    let hostUser = null;
    if (visit.hostStaffId) {
      const [foundHost] = await database
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.id, visit.hostStaffId))
        .limit(1);
      hostUser = foundHost || null;
    }

    const [updated] = await database
      .update(visits)
      .set({
        status: "CHECKED_IN",
        checkInAt: now,
        badgeNumber,
        vehiclePlate:
          input?.vehiclePlate !== undefined
            ? input.vehiclePlate
            : visit.vehiclePlate,
        itemsDeclared:
          input?.itemsDeclared !== undefined
            ? input.itemsDeclared
            : visit.itemsDeclared,
        notes: input?.notes !== undefined ? input.notes : visit.notes,
        checkedInBy: actor.id,
        hostNotifiedAt: hostUser?.email ? now : visit.hostNotifiedAt,
        updatedAt: now,
      })
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_CHECK_IN",
      entityId: visitId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visitor.id,
        badgeNumber,
        walkIn: false,
      },
    });

    if (hostUser?.email) {
      await sendVisitorArrivalHostEmail({
        to: hostUser.email,
        hostName: hostUser.fullName,
        visitorName: visitor.fullName,
        purposeLabel: purpose?.label || "Visit",
        company: visitor.company,
        badgeNumber,
        checkInAt: now,
      });
    }

    const [decorated] = await decorateVisits(database, schoolId, [updated], actor);
    return decorated;
  }

  static async checkOutVisit(schoolId, actor, visitId, input, auditContext) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError("Only reception staff or administrators can check out visitors");
    }
    const database = getDatabase();
    const [visit] = await database
      .select()
      .from(visits)
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .limit(1);
    if (!visit) throw new NotFoundError("Visit not found");
    if (visit.status !== "CHECKED_IN") {
      throw new BadRequestError(
        `Only CHECKED_IN visits can be checked out (current status: ${visit.status})`,
      );
    }

    const now = new Date();
    const [updated] = await database
      .update(visits)
      .set({
        status: "CHECKED_OUT",
        checkOutAt: now,
        checkedOutBy: actor.id,
        notes: input?.notes !== undefined ? input.notes : visit.notes,
        updatedAt: now,
      })
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_CHECK_OUT",
      entityId: visitId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visit.visitorId,
        badgeNumber: visit.badgeNumber,
        wasFlaggedUnclosed: Boolean(visit.flaggedUnclosedAt),
      },
    });

    const [decorated] = await decorateVisits(database, schoolId, [updated], actor);
    return decorated;
  }

  static async denyVisit(schoolId, actor, visitId, input, auditContext) {
    const database = getDatabase();
    const [visit] = await database
      .select()
      .from(visits)
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .limit(1);
    if (!visit) throw new NotFoundError("Visit not found");

    const role = normalizeRole(actor?.role);
    const isOwnHostedTeacherVisit =
      role === "TEACHER" && visit.hostStaffId === actor.id;
    if (!isGateOperator(actor) && !isOwnHostedTeacherVisit) {
      throw new ForbiddenError(
        "Only reception staff, administrators, or the assigned host can deny an arrival",
      );
    }

    if (!["EXPECTED", "CHECKED_IN"].includes(visit.status)) {
      throw new BadRequestError(
        `Cannot deny a visit in status ${visit.status}`,
      );
    }

    const now = new Date();
    const [updated] = await database
      .update(visits)
      .set({
        status: "DENIED",
        denialReason: input.reason.trim(),
        deniedBy: actor.id,
        updatedAt: now,
      })
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_DENIAL",
      entityId: visitId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visit.visitorId,
        reason: input.reason.trim(),
      },
    });

    const [decorated] = await decorateVisits(database, schoolId, [updated], actor);
    return decorated;
  }

  static async cancelVisit(schoolId, actor, visitId, auditContext) {
    const database = getDatabase();
    const [visit] = await database
      .select()
      .from(visits)
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .limit(1);
    if (!visit) throw new NotFoundError("Visit not found");

    const role = normalizeRole(actor?.role);
    const isOwnHostedTeacherVisit =
      role === "TEACHER" &&
      (visit.hostStaffId === actor.id || visit.preRegisteredBy === actor.id);
    if (!isGateOperator(actor) && !isOwnHostedTeacherVisit) {
      throw new ForbiddenError("You do not have permission to cancel this visit");
    }
    if (visit.status !== "EXPECTED") {
      throw new BadRequestError("Only EXPECTED pre-registrations can be cancelled");
    }

    const [updated] = await database
      .update(visits)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_CANCELLED",
      entityId: visitId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { visitorId: visit.visitorId },
    });

    const [decorated] = await decorateVisits(database, schoolId, [updated], actor);
    return decorated;
  }

  static async listPurposes(schoolId) {
    const database = getDatabase();
    const { purposes } = await ensureSettingsAndPurposes(database, schoolId);
    return { purposes };
  }

  static async createPurpose(schoolId, actor, input, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError("Only Admin or Manager can configure visit purposes");
    }
    const database = getDatabase();
    await ensureSettingsAndPurposes(database, schoolId);
    const normalizedName = input.name.trim().toUpperCase().replace(/\s+/g, "_");

    const [existing] = await database
      .select()
      .from(visitPurposes)
      .where(
        and(
          eq(visitPurposes.schoolId, schoolId),
          sql`upper(btrim(${visitPurposes.name})) = ${normalizedName}`,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictError("A visit purpose with that code already exists");
    }

    const [created] = await database
      .insert(visitPurposes)
      .values({
        id: randomUUID(),
        schoolId,
        name: normalizedName,
        label: input.label.trim(),
        isActive: input.isActive,
        isSystem: false,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_PURPOSE",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { name: created.name, label: created.label },
    });

    return created;
  }

  static async updatePurpose(schoolId, actor, purposeId, input, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError("Only Admin or Manager can update visit purposes");
    }
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(visitPurposes)
      .where(
        and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Visit purpose not found");

    const updates = { updatedAt: new Date() };
    if (input.name !== undefined) {
      updates.name = input.name.trim().toUpperCase().replace(/\s+/g, "_");
    }
    if (input.label !== undefined) updates.label = input.label.trim();
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [updated] = await database
      .update(visitPurposes)
      .set(updates)
      .where(
        and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_PURPOSE",
      entityId: purposeId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { updatedFields: Object.keys(updates) },
    });

    return updated;
  }

  static async deletePurpose(schoolId, actor, purposeId, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError("Only Admin or Manager can delete visit purposes");
    }
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(visitPurposes)
      .where(
        and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Visit purpose not found");

    const [used] = await database
      .select({ id: visits.id })
      .from(visits)
      .where(and(eq(visits.schoolId, schoolId), eq(visits.purposeId, purposeId)))
      .limit(1);

    if (used || existing.isSystem) {
      const [deactivated] = await database
        .update(visitPurposes)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
        )
        .returning();
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "VISIT_PURPOSE_DEACTIVATE",
        entityId: purposeId,
        ipAddress: auditContext?.ipAddress,
        userAgent: auditContext?.userAgent,
        metadata: { name: existing.name },
      });
      return { deactivated: true, purpose: deactivated };
    }

    await database
      .delete(visitPurposes)
      .where(
        and(eq(visitPurposes.id, purposeId), eq(visitPurposes.schoolId, schoolId)),
      );

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "VISIT_PURPOSE",
      entityId: purposeId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { name: existing.name },
    });
    return { deleted: true };
  }

  static async listBlacklist(schoolId, actor, { includeRemoved = false } = {}) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError("You do not have permission to view the watchlist");
    }
    const database = getDatabase();
    const conditions = [eq(visitorBlacklist.schoolId, schoolId)];
    if (!includeRemoved) {
      conditions.push(isNull(visitorBlacklist.removedAt));
    }

    const rows = await database
      .select()
      .from(visitorBlacklist)
      .where(and(...conditions))
      .orderBy(desc(visitorBlacklist.addedAt));

    if (rows.length === 0) return { entries: [] };
    const visitorIds = Array.from(new Set(rows.map((r) => r.visitorId)));
    const userIds = Array.from(
      new Set(rows.flatMap((r) => [r.addedBy, r.removedBy]).filter(Boolean)),
    );

    const [visitorRows, userRows] = await Promise.all([
      database
        .select()
        .from(visitors)
        .where(
          and(eq(visitors.schoolId, schoolId), inArray(visitors.id, visitorIds)),
        ),
      userIds.length
        ? database
            .select({ id: users.id, fullName: users.fullName })
            .from(users)
            .where(and(eq(users.schoolId, schoolId), inArray(users.id, userIds)))
        : Promise.resolve([]),
    ]);

    const visitorMap = new Map(visitorRows.map((v) => [v.id, v]));
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return {
      entries: rows.map((row) => {
        const visitor = visitorMap.get(row.visitorId);
        const idView = formatIdNumberForActor(visitor?.idNumber, actor);
        return {
          ...row,
          visitorName: visitor?.fullName || "Visitor",
          visitorPhone: visitor?.phone || null,
          visitorCompany: visitor?.company || null,
          visitorIdType: visitor?.idType || "NATIONAL_ID",
          visitorIdNumber: idView.idNumber,
          visitorIdNumberMasked: idView.maskedIdNumber,
          idNumberMasked: idView.idNumberMasked,
          addedByName: row.addedBy ? userMap.get(row.addedBy)?.fullName || null : null,
          removedByName: row.removedBy
            ? userMap.get(row.removedBy)?.fullName || null
            : null,
        };
      }),
    };
  }

  static async addToBlacklist(schoolId, actor, input, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError(
        "Only Admin or Manager can add visitors to the blacklist",
      );
    }
    const database = getDatabase();
    const visitor = await resolveOrCreateVisitor(
      database,
      schoolId,
      input,
      actor,
      auditContext,
    );

    const [existingActive] = await database
      .select()
      .from(visitorBlacklist)
      .where(
        and(
          eq(visitorBlacklist.schoolId, schoolId),
          eq(visitorBlacklist.visitorId, visitor.id),
          isNull(visitorBlacklist.removedAt),
        ),
      )
      .limit(1);

    if (existingActive) {
      throw new ConflictError("This visitor is already active on the blacklist");
    }

    const [entry] = await database
      .insert(visitorBlacklist)
      .values({
        id: randomUUID(),
        schoolId,
        visitorId: visitor.id,
        reason: input.reason.trim(),
        addedBy: actor.id,
      })
      .returning();

    await database
      .update(visitors)
      .set({ isBlacklisted: true, updatedAt: new Date() })
      .where(and(eq(visitors.id, visitor.id), eq(visitors.schoolId, schoolId)));

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISITOR_BLACKLIST",
      entityId: entry.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: visitor.id,
        visitorName: visitor.fullName,
        reason: entry.reason,
      },
    });

    const idView = formatIdNumberForActor(visitor.idNumber, actor);
    return {
      ...entry,
      visitorName: visitor.fullName,
      visitorPhone: visitor.phone,
      visitorIdType: visitor.idType,
      visitorIdNumber: idView.idNumber,
      visitorIdNumberMasked: idView.maskedIdNumber,
      idNumberMasked: idView.idNumberMasked,
    };
  }

  static async removeFromBlacklist(schoolId, actor, entryId, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError(
        "Only Admin or Manager can remove entries from the blacklist",
      );
    }
    const database = getDatabase();
    const [entry] = await database
      .select()
      .from(visitorBlacklist)
      .where(
        and(
          eq(visitorBlacklist.id, entryId),
          eq(visitorBlacklist.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!entry) throw new NotFoundError("Blacklist entry not found");
    if (entry.removedAt) {
      return entry;
    }

    const now = new Date();
    const [updated] = await database
      .update(visitorBlacklist)
      .set({
        removedBy: actor.id,
        removedAt: now,
      })
      .where(
        and(
          eq(visitorBlacklist.id, entryId),
          eq(visitorBlacklist.schoolId, schoolId),
        ),
      )
      .returning();

    const [otherActive] = await database
      .select({ id: visitorBlacklist.id })
      .from(visitorBlacklist)
      .where(
        and(
          eq(visitorBlacklist.schoolId, schoolId),
          eq(visitorBlacklist.visitorId, entry.visitorId),
          isNull(visitorBlacklist.removedAt),
        ),
      )
      .limit(1);

    if (!otherActive) {
      await database
        .update(visitors)
        .set({ isBlacklisted: false, updatedAt: now })
        .where(
          and(
            eq(visitors.id, entry.visitorId),
            eq(visitors.schoolId, schoolId),
          ),
        );
    }

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "VISITOR_BLACKLIST",
      entityId: entryId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        visitorId: entry.visitorId,
        reason: entry.reason,
      },
    });

    return updated;
  }

  static async listStudentGuardians(schoolId, actor, studentId) {
    const database = getDatabase();
    const student = await assertStudentInSchool(database, schoolId, studentId);
    const role = normalizeRole(actor?.role);

    if (role === "PARENT") {
      await assertParentOwnsStudent(database, schoolId, studentId, actor);
    } else if (!isGateOperator(actor) && role !== "TEACHER") {
      throw new ForbiddenError(
        "You do not have permission to view authorized guardians",
      );
    }

    const [guardianRows, parentLinkRows] = await Promise.all([
      database
        .select()
        .from(authorizedGuardians)
        .where(
          and(
            eq(authorizedGuardians.schoolId, schoolId),
            eq(authorizedGuardians.studentId, studentId),
          ),
        )
        .orderBy(desc(authorizedGuardians.isActive), asc(authorizedGuardians.fullName)),
      database
        .select({
          parentId: parents.id,
          firstName: parents.firstName,
          middleName: parents.middleName,
          lastName: parents.lastName,
          relation: parents.relation,
          phone: parents.phone,
          email: parents.email,
          nationalIdNumber: parents.nationalIdNumber,
          passportNumber: parents.passportNumber,
          canPickUp: parentStudents.canPickUp,
          isPrimaryContact: parentStudents.isPrimaryContact,
        })
        .from(parentStudents)
        .innerJoin(parents, eq(parents.id, parentStudents.parentId))
        .where(
          and(
            eq(parents.schoolId, schoolId),
            eq(parentStudents.studentId, studentId),
          ),
        ),
    ]);

    return {
      student: {
        id: student.id,
        fullName: formatStudentName(student),
        admissionNo: student.admissionNo || null,
      },
      guardians: guardianRows.map((g) => serializeGuardian(g, actor)),
      linkedParents: parentLinkRows.map((p) => {
        const idView = formatIdNumberForActor(
          p.nationalIdNumber || p.passportNumber,
          actor,
        );
        return {
          parentId: p.parentId,
          fullName: [p.firstName, p.middleName, p.lastName]
            .filter(Boolean)
            .join(" "),
          relation: p.relation || "GUARDIAN",
          phone: p.phone || null,
          email: p.email || null,
          idNumber: idView.idNumber,
          idNumberMasked: idView.idNumberMasked,
          canPickUp: Boolean(p.canPickUp),
          isPrimaryContact: Boolean(p.isPrimaryContact),
        };
      }),
    };
  }

  static async createStudentGuardian(
    schoolId,
    actor,
    studentId,
    input,
    auditContext,
  ) {
    const database = getDatabase();
    await assertStudentInSchool(database, schoolId, studentId);
    const role = normalizeRole(actor?.role);

    if (role === "PARENT") {
      await assertParentOwnsStudent(database, schoolId, studentId, actor);
    } else if (!isGateOperator(actor)) {
      throw new ForbiddenError(
        "Only parents or school reception/admin staff can add authorized guardians",
      );
    }

    const [created] = await database
      .insert(authorizedGuardians)
      .values({
        id: randomUUID(),
        schoolId,
        studentId,
        fullName: input.fullName.trim(),
        relationship: input.relationship.trim(),
        idNumber: normalizeIdNumber(input.idNumber),
        phone: input.phone.trim(),
        isActive: input.isActive !== undefined ? input.isActive : true,
        createdBy: actor.id,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "AUTHORIZED_GUARDIAN",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        studentId,
        fullName: created.fullName,
        relationship: created.relationship,
      },
    });

    return serializeGuardian(created, actor);
  }

  static async updateStudentGuardian(
    schoolId,
    actor,
    studentId,
    guardianId,
    input,
    auditContext,
  ) {
    const database = getDatabase();
    await assertStudentInSchool(database, schoolId, studentId);
    const role = normalizeRole(actor?.role);

    if (role === "PARENT") {
      await assertParentOwnsStudent(database, schoolId, studentId, actor);
    } else if (!isGateOperator(actor)) {
      throw new ForbiddenError(
        "Only parents or school reception/admin staff can update authorized guardians",
      );
    }

    const [existing] = await database
      .select()
      .from(authorizedGuardians)
      .where(
        and(
          eq(authorizedGuardians.id, guardianId),
          eq(authorizedGuardians.studentId, studentId),
          eq(authorizedGuardians.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Authorized guardian not found");

    const updates = { updatedAt: new Date() };
    if (input.fullName !== undefined) updates.fullName = input.fullName.trim();
    if (input.relationship !== undefined) {
      updates.relationship = input.relationship.trim();
    }
    if (input.idNumber !== undefined) {
      updates.idNumber = normalizeIdNumber(input.idNumber);
    }
    if (input.phone !== undefined) updates.phone = input.phone.trim();
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [updated] = await database
      .update(authorizedGuardians)
      .set(updates)
      .where(
        and(
          eq(authorizedGuardians.id, guardianId),
          eq(authorizedGuardians.studentId, studentId),
          eq(authorizedGuardians.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "AUTHORIZED_GUARDIAN",
      entityId: guardianId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { studentId, updatedFields: Object.keys(updates) },
    });

    return serializeGuardian(updated, actor);
  }

  static async deleteStudentGuardian(
    schoolId,
    actor,
    studentId,
    guardianId,
    auditContext,
  ) {
    const database = getDatabase();
    await assertStudentInSchool(database, schoolId, studentId);
    const role = normalizeRole(actor?.role);

    if (role === "PARENT") {
      await assertParentOwnsStudent(database, schoolId, studentId, actor);
    } else if (!isGateOperator(actor)) {
      throw new ForbiddenError(
        "Only parents or school reception/admin staff can remove authorized guardians",
      );
    }

    const [existing] = await database
      .select()
      .from(authorizedGuardians)
      .where(
        and(
          eq(authorizedGuardians.id, guardianId),
          eq(authorizedGuardians.studentId, studentId),
          eq(authorizedGuardians.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Authorized guardian not found");

    const [updated] = await database
      .update(authorizedGuardians)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(authorizedGuardians.id, guardianId),
          eq(authorizedGuardians.studentId, studentId),
          eq(authorizedGuardians.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "AUTHORIZED_GUARDIAN",
      entityId: guardianId,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { studentId, fullName: existing.fullName },
    });

    return serializeGuardian(updated, actor);
  }

  static async listParentChildren(schoolId, actor) {
    const database = getDatabase();
    const role = normalizeRole(actor?.role);

    if (role === "PARENT") {
      const [parent] = await database
        .select()
        .from(parents)
        .where(
          and(eq(parents.schoolId, schoolId), eq(parents.userId, actor.id)),
        )
        .limit(1);
      if (!parent) return { children: [] };

      const rows = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          lifecycleStatus: students.lifecycleStatus,
        })
        .from(parentStudents)
        .innerJoin(students, eq(students.id, parentStudents.studentId))
        .where(
          and(
            eq(parentStudents.parentId, parent.id),
            eq(students.schoolId, schoolId),
          ),
        )
        .orderBy(asc(students.firstName), asc(students.lastName));

      return {
        children: rows.map((s) => ({
          id: s.id,
          fullName: formatStudentName(s),
          admissionNo: s.admissionNo || null,
          lifecycleStatus: s.lifecycleStatus,
        })),
      };
    }

    if (isGateOperator(actor)) {
      const rows = await database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          lifecycleStatus: students.lifecycleStatus,
        })
        .from(students)
        .where(eq(students.schoolId, schoolId))
        .orderBy(asc(students.firstName), asc(students.lastName))
        .limit(50);
      return {
        children: rows.map((s) => ({
          id: s.id,
          fullName: formatStudentName(s),
          admissionNo: s.admissionNo || null,
          lifecycleStatus: s.lifecycleStatus,
        })),
      };
    }

    throw new ForbiddenError("Access denied");
  }

  static async listPickups(schoolId, actor, query) {
    const role = normalizeRole(actor?.role);
    if (role === "PARENT") {
      if (!query.studentId) {
        throw new ForbiddenError("Parents must specify a linked child");
      }
      await assertParentOwnsStudent(
        getDatabase(),
        schoolId,
        query.studentId,
        actor,
      );
    } else if (!isGateOperator(actor) && role !== "TEACHER") {
      throw new ForbiddenError("You do not have permission to view student pickups");
    }

    const database = getDatabase();
    const conditions = [eq(studentPickups.schoolId, schoolId)];
    if (query.studentId) {
      conditions.push(eq(studentPickups.studentId, query.studentId));
    }
    if (query.date) {
      const dayStart = new Date(`${query.date}T00:00:00.000Z`);
      const dayEnd = new Date(`${query.date}T23:59:59.999Z`);
      conditions.push(
        and(
          gte(studentPickups.releasedAt, dayStart),
          lte(studentPickups.releasedAt, dayEnd),
        ),
      );
    }

    const rows = await database
      .select()
      .from(studentPickups)
      .where(and(...conditions))
      .orderBy(desc(studentPickups.releasedAt));

    const total = rows.length;
    const offset = (query.page - 1) * query.pageSize;
    const sliced = rows.slice(offset, offset + query.pageSize);

    if (sliced.length === 0) {
      return {
        pickups: [],
        pagination: { page: query.page, pageSize: query.pageSize, total },
      };
    }

    const studentIds = Array.from(new Set(sliced.map((r) => r.studentId)));
    const authIds = Array.from(new Set(sliced.map((r) => r.authorizedBy)));

    const [studentRows, authRows] = await Promise.all([
      database
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
        })
        .from(students)
        .where(
          and(eq(students.schoolId, schoolId), inArray(students.id, studentIds)),
        ),
      database
        .select({ id: users.id, fullName: users.fullName, role: users.role })
        .from(users)
        .where(and(eq(users.schoolId, schoolId), inArray(users.id, authIds))),
    ]);

    const studentMap = new Map(studentRows.map((s) => [s.id, s]));
    const authMap = new Map(authRows.map((u) => [u.id, u]));

    return {
      pickups: sliced.map((row) => {
        const student = studentMap.get(row.studentId);
        const authorizer = authMap.get(row.authorizedBy);
        const idView = formatIdNumberForActor(row.pickedUpByIdNumber, actor);
        return {
          ...row,
          pickedUpByIdNumber: idView.idNumber,
          pickedUpByIdNumberMasked: idView.maskedIdNumber,
          idNumberMasked: idView.idNumberMasked,
          studentName: student ? formatStudentName(student) : "Student",
          studentAdmissionNo: student?.admissionNo || null,
          authorizedByName: authorizer?.fullName || null,
          authorizedByRole: authorizer?.role || null,
        };
      }),
      pagination: { page: query.page, pageSize: query.pageSize, total },
    };
  }

  static async createPickup(schoolId, actor, input, auditContext) {
    const role = normalizeRole(actor?.role);
    if (!isGateOperator(actor) && role !== "TEACHER") {
      throw new ForbiddenError(
        "Only authorized staff, teachers, or administrators can release students for pickup",
      );
    }

    const database = getDatabase();
    const student = await assertStudentInSchool(
      database,
      schoolId,
      input.studentId,
    );
    if (!student.isActive || student.lifecycleStatus !== "ACTIVE") {
      throw new BadRequestError(
        "Only active enrolled students can be released through student pickup",
      );
    }
    if (student.isSuspended || student.lifecycleStatus === "SUSPENDED") {
      throw new BadRequestError(
        "Suspended students cannot be released through standard early pickup",
      );
    }

    let guardianRecord = null;
    if (input.authorizedGuardianId) {
      const [found] = await database
        .select()
        .from(authorizedGuardians)
        .where(
          and(
            eq(authorizedGuardians.id, input.authorizedGuardianId),
            eq(authorizedGuardians.studentId, input.studentId),
            eq(authorizedGuardians.schoolId, schoolId),
          ),
        )
        .limit(1);
      guardianRecord = found || null;
    }

    const check = verifyPickupAuthorization({
      verifiedAgainst: input.verifiedAgainst,
      authorizedGuardian: guardianRecord,
      oneTimeAuthNotes: input.oneTimeAuthNotes,
      parentContacted: input.parentContacted,
    });
    if (!check.valid) {
      throw new BadRequestError(check.message);
    }

    if (input.visitId) {
      const [linkedVisit] = await database
        .select({ id: visits.id })
        .from(visits)
        .where(
          and(eq(visits.id, input.visitId), eq(visits.schoolId, schoolId)),
        )
        .limit(1);
      if (!linkedVisit) {
        throw new BadRequestError("Linked visit record was not found");
      }
    }

    const collectorName =
      input.verifiedAgainst === "AUTHORIZED_GUARDIAN"
        ? guardianRecord.fullName
        : input.pickedUpByName.trim();
    const collectorRelation =
      input.verifiedAgainst === "AUTHORIZED_GUARDIAN"
        ? guardianRecord.relationship
        : input.pickedUpByRelation.trim();
    const collectorIdNumber =
      input.verifiedAgainst === "AUTHORIZED_GUARDIAN"
        ? guardianRecord.idNumber
        : input.pickedUpByIdNumber
          ? normalizeIdNumber(input.pickedUpByIdNumber)
          : null;
    const collectorPhone =
      input.verifiedAgainst === "AUTHORIZED_GUARDIAN"
        ? guardianRecord.phone
        : input.pickedUpByPhone || null;

    const releasedAt = new Date();

    const parentContacts = await database
      .select({
        parentId: parents.id,
        firstName: parents.firstName,
        lastName: parents.lastName,
        email: parents.email,
        phone: parents.phone,
      })
      .from(parentStudents)
      .innerJoin(parents, eq(parents.id, parentStudents.parentId))
      .where(
        and(
          eq(parents.schoolId, schoolId),
          eq(parentStudents.studentId, input.studentId),
        ),
      );

    const notificationResults = [];
    const studentName = formatStudentName(student);

    for (const parent of parentContacts) {
      const parentName = [parent.firstName, parent.lastName]
        .filter(Boolean)
        .join(" ");
      if (parent.phone) {
        const smsResult = await sendStudentPickupSms({
          to: parent.phone,
          parentName,
          studentName,
          pickedUpByName: collectorName,
          pickedUpByRelation: collectorRelation,
          reason: input.reason,
          releasedAt,
        });
        notificationResults.push({
          type: "SMS",
          to: parent.phone,
          delivered: Boolean(smsResult.delivered),
          skipped: Boolean(smsResult.skipped),
          channel: smsResult.channel,
        });
      }
      if (parent.email) {
        const emailResult = await sendStudentPickupNotificationEmail({
          to: parent.email,
          parentName,
          studentName,
          pickedUpByName: collectorName,
          pickedUpByRelation: collectorRelation,
          reason: input.reason,
          verifiedAgainst: input.verifiedAgainst,
          releasedAt,
        });
        notificationResults.push({
          type: "EMAIL",
          to: parent.email,
          delivered: Boolean(emailResult.delivered),
          skipped: Boolean(emailResult.skipped),
        });
      }
    }

    let attendanceUpdated = false;
    if (input.markAttendanceLeftEarly) {
      const [activeEnrollment] = await database
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.studentId, input.studentId),
            eq(enrollments.status, "ACTIVE"),
          ),
        )
        .orderBy(desc(enrollments.enrolledAt))
        .limit(1);

      if (activeEnrollment) {
        const todayIso = releasedAt.toISOString().slice(0, 10);
        const [existingAttendance] = await database
          .select({ id: attendance.id })
          .from(attendance)
          .where(
            and(
              eq(attendance.studentId, input.studentId),
              eq(attendance.date, todayIso),
            ),
          )
          .limit(1);

        if (existingAttendance) {
          await database
            .update(attendance)
            .set({ status: "LEFT_EARLY", markedById: actor.id })
            .where(eq(attendance.id, existingAttendance.id));
        } else {
          await database.insert(attendance).values({
            id: randomUUID(),
            schoolId,
            studentId: input.studentId,
            enrollmentId: activeEnrollment.id,
            date: todayIso,
            status: "LEFT_EARLY",
            markedById: actor.id,
          });
        }
        const departureTime = releasedAt.toISOString().slice(11, 19);
        const dailySessions = await database
          .select({ id: attendanceSessions.id })
          .from(attendanceSessions)
          .where(
            and(
              eq(attendanceSessions.schoolId, schoolId),
              eq(attendanceSessions.date, todayIso),
              eq(attendanceSessions.type, "DAILY"),
              inArray(attendanceSessions.status, ["OPEN", "SUBMITTED"]),
            ),
          );
        if (dailySessions.length > 0) {
          await database
            .update(attendanceRecords)
            .set({
              status: "LEFT_EARLY",
              departureTime,
              markedById: actor.id,
              updatedAt: releasedAt,
            })
            .where(
              and(
                eq(attendanceRecords.schoolId, schoolId),
                eq(attendanceRecords.studentId, input.studentId),
                inArray(
                  attendanceRecords.sessionId,
                  dailySessions.map((s) => s.id),
                ),
              ),
            );
        }
        attendanceUpdated = true;
      }
    }

    const [created] = await database
      .insert(studentPickups)
      .values({
        id: randomUUID(),
        schoolId,
        studentId: input.studentId,
        visitId: input.visitId || null,
        reason: input.reason,
        authorizedBy: actor.id,
        pickedUpByName: collectorName,
        pickedUpByRelation: collectorRelation,
        pickedUpByIdNumber: collectorIdNumber,
        pickedUpByPhone: collectorPhone,
        verifiedAgainst: input.verifiedAgainst,
        authorizedGuardianId: guardianRecord?.id || null,
        oneTimeAuthNotes: input.oneTimeAuthNotes || null,
        parentContacted:
          input.verifiedAgainst === "AUTHORIZED_GUARDIAN"
            ? Boolean(input.parentContacted)
            : true,
        markAttendanceLeftEarly: Boolean(attendanceUpdated),
        parentNotifiedAt: notificationResults.length > 0 ? releasedAt : null,
        notificationChannels: notificationResults,
        releasedAt,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "STUDENT_PICKUP",
      entityId: created.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: {
        studentId: input.studentId,
        studentName,
        verifiedAgainst: input.verifiedAgainst,
        pickedUpByName: collectorName,
        reason: input.reason,
        attendanceUpdated,
      },
    });

    const idView = formatIdNumberForActor(created.pickedUpByIdNumber, actor);
    return {
      ...created,
      pickedUpByIdNumber: idView.idNumber,
      pickedUpByIdNumberMasked: idView.maskedIdNumber,
      idNumberMasked: idView.idNumberMasked,
      studentName,
      studentAdmissionNo: student.admissionNo || null,
      authorizedByName: actor.fullName || null,
    };
  }

  static async getSettings(schoolId, actor) {
    if (!isAdminOrManager(actor) && !isGateOperator(actor)) {
      throw new ForbiddenError("You do not have permission to view visitor settings");
    }
    const database = getDatabase();
    const { settings } = await ensureSettingsAndPurposes(database, schoolId);
    return settings;
  }

  static async updateSettings(schoolId, actor, input, auditContext) {
    if (!isAdminOrManager(actor)) {
      throw new ForbiddenError("Only Admin or Manager can update visitor policies");
    }
    const database = getDatabase();
    await ensureSettingsAndPurposes(database, schoolId);

    const updates = {
      updatedBy: actor.id,
      updatedAt: new Date(),
    };
    if (input.noShowWindowMinutes !== undefined) {
      updates.noShowWindowMinutes = input.noShowWindowMinutes;
    }
    if (input.retentionDays !== undefined) {
      updates.retentionDays = input.retentionDays;
    }
    if (input.eodFlagHour !== undefined) {
      updates.eodFlagHour = input.eodFlagHour;
    }
    if (input.badgePrefix !== undefined) {
      updates.badgePrefix = input.badgePrefix.trim().toUpperCase();
    }

    const [updated] = await database
      .update(visitorSettings)
      .set(updates)
      .where(eq(visitorSettings.schoolId, schoolId))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "VISITOR_SETTINGS",
      entityId: updated.id,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      metadata: { updatedFields: Object.keys(updates) },
    });

    return updated;
  }

  static async getReports(schoolId, actor, query) {
    if (!isGateOperator(actor)) {
      throw new ForbiddenError("You do not have permission to view visitor reports");
    }
    const database = getDatabase();
    await this.syncLifecycleJobs(schoolId);
    const { purposes } = await ensureSettingsAndPurposes(database, schoolId);

    const fromDate =
      query.fromDate ||
      query.date ||
      new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const toDate =
      query.toDate || query.date || new Date().toISOString().slice(0, 10);

    const startTs = new Date(`${fromDate}T00:00:00.000Z`);
    const endTs = new Date(`${toDate}T23:59:59.999Z`);

    const visitConditions = [
      eq(visits.schoolId, schoolId),
      gte(
        sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`,
        startTs,
      ),
      lte(
        sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`,
        endTs,
      ),
    ];
    if (query.purposeId) {
      visitConditions.push(eq(visits.purposeId, query.purposeId));
    }

    const [visitRows, pickupRows] = await Promise.all([
      database
        .select()
        .from(visits)
        .where(and(...visitConditions))
        .orderBy(
          desc(sql`coalesce(${visits.checkInAt}, ${visits.expectedAt}, ${visits.createdAt})`),
        ),
      database
        .select()
        .from(studentPickups)
        .where(
          and(
            eq(studentPickups.schoolId, schoolId),
            gte(studentPickups.releasedAt, startTs),
            lte(studentPickups.releasedAt, endTs),
          ),
        ),
    ]);

    const decoratedVisits = await decorateVisits(
      database,
      schoolId,
      visitRows,
      actor,
    );

    return buildVisitorReportsPayload({
      visits: decoratedVisits,
      purposes,
      pickups: pickupRows,
      actor,
      fromDate,
      toDate,
    });
  }
}
