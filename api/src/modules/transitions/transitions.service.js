import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { env } from "../../config/env.js";
import {
  getDatabase,
  isDatabaseMocked,
  setDatabaseRlsContext,
} from "../../db/client.js";
import { schoolInitials } from "../../shared/sequences.js";
import {
  academicYears,
  activities,
  activityMemberships,
  attendance,
  classLevels,
  classSubjects,
  enrollments,
  examResults,
  exams,
  exitClearanceItems,
  exitClearances,
  graduationRecords,
  invoices,
  libraryLoans,
  parentStudents,
  parents,
  promotionRules,
  promotionRunItems,
  promotionRuns,
  refreshSessions,
  schoolBranches,
  schools,
  schoolSettings,
  streams,
  students,
  studentStatusChanges,
  subjects,
  suspensions,
  teachers,
  terms,
  transfersIn,
  transfersOut,
  users,
} from "../../db/schema.js";
import { userHasPermission } from "../../middlewares/roleMiddleware.js";
import { recordAudit } from "../../shared/audit.js";
import { sendStudentTransitionNoticeEmail } from "../../shared/email.js";
import { getSchoolLogoUrl } from "../../shared/object-storage.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import { sendStudentTransitionSms } from "../../shared/sms.js";
import {
  allocateStreams,
  assertTransitionAllowed,
  assertTwoPersonRule,
  buildTransitionReportSummary,
  canRollbackPromotionRun,
  computeDocumentVerificationCode,
  evaluatePromotionProposal,
  EXIT_CLEARANCE_DEPARTMENTS,
  formatCertificateNo,
  formatLeavingCertificateNo,
  formatTransferLetterNo,
  signVerificationPayload,
  verifyVerificationSignature,
} from "./transitions.logic.js";
import {
  CURRICULUM_LEAVING_PROFILES,
  DOCUMENT_TEMPLATE_SCHEMAS,
  getCurriculumLeavingProfile,
} from "./transitions.templates.js";

function attachDocumentVerification(
  templateType,
  { recordId, referenceNo, schoolId, schoolCode },
) {
  if (!referenceNo) {
    return { verificationCode: null, verificationSig: null };
  }
  return {
    verificationCode: computeDocumentVerificationCode({
      templateType,
      referenceNo,
      schoolCode,
    }),
    verificationSig: signVerificationPayload(
      { templateType, referenceNo, recordId, schoolId },
      env.DOC_VERIFICATION_SECRET,
    ),
  };
}

async function applySchoolRlsScope(schoolId) {
  if (isDatabaseMocked() || env.NODE_ENV === "test" || !schoolId) return;
  try {
    await setDatabaseRlsContext({ schoolId });
  } catch {
    // Outside request transaction (e.g., direct service unit test)
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function fullNameOf(person) {
  if (!person) return "";
  return [person.firstName, person.middleName, person.lastName]
    .filter(Boolean)
    .join(" ");
}

async function getSchoolInfo(db, schoolId) {
  const [school] = await db
    .select({
      id: schools.id,
      schoolName: schools.schoolName,
      schoolCode: schools.schoolCode,
      schoolNemisNo: schools.schoolNemisNo,
      schoolMotto: schools.schoolMotto,
      officialPhone: schools.officialPhone,
      schoolEmail: schools.schoolEmail,
      website: schools.website,
      headOfficeAddress: schools.headOfficeAddress,
      schoolLocation: schools.schoolLocation,
      logoObjectKey: schools.logoObjectKey,
    })
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);
  if (!school) throw new NotFoundError("School not found");
  let logoUrl = null;
  if (school.logoObjectKey) {
    try {
      logoUrl = await getSchoolLogoUrl(school.logoObjectKey);
    } catch {
      logoUrl = null;
    }
  }
  const loc =
    school.schoolLocation && typeof school.schoolLocation === "object"
      ? school.schoolLocation
      : {};
  return {
    id: school.id,
    schoolName: school.schoolName,
    schoolCode: school.schoolCode,
    schoolNemisNo: school.schoolNemisNo || "",
    schoolMotto: school.schoolMotto || "",
    officialPhone: school.officialPhone || "",
    schoolEmail: school.schoolEmail || "",
    website: school.website || "",
    headOfficeAddress: school.headOfficeAddress || "",
    county: loc.county || "",
    subCounty: loc.subCounty || "",
    logoUrl,
  };
}

async function getOrCreateSettings(db, schoolId) {
  const [existing] = await db
    .select()
    .from(schoolSettings)
    .where(eq(schoolSettings.schoolId, schoolId))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(schoolSettings)
    .values({
      id: randomUUID(),
      schoolId,
      transitionFeePolicy: "WARN",
      promotionRollbackWindowHours: 72,
    })
    .returning();
  return created;
}

async function findStudentScoped(db, schoolId, studentId, actor) {
  const [student] = await db
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);
  if (!student) throw new NotFoundError("Student not found in this school");
  if (actor?.role === "BRANCH_ADMIN" && student.branchId !== actor.branchId) {
    throw new ForbiddenError(
      "Branch administrators can only manage students in their assigned branch",
    );
  }
  return student;
}

async function getTeacherStreamIds(db, schoolId, actor) {
  if (actor?.role !== "TEACHER") return null;
  const [teacher] = await db
    .select({ id: teachers.id })
    .from(teachers)
    .where(and(eq(teachers.userId, actor.id), eq(teachers.schoolId, schoolId)))
    .limit(1);
  if (!teacher) return [];
  const rows = await db
    .selectDistinct({ streamId: classSubjects.streamId })
    .from(classSubjects)
    .where(
      and(
        eq(classSubjects.schoolId, schoolId),
        eq(classSubjects.teacherId, teacher.id),
      ),
    );
  return rows.map((r) => r.streamId);
}

async function getStudentFeeBalance(db, schoolId, studentId) {
  const [row] = await db
    .select({
      totalBalance: sql`coalesce(sum(${invoices.balance}), 0)`,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.schoolId, schoolId),
        eq(invoices.studentId, studentId),
        inArray(invoices.status, ["UNPAID", "PARTIAL"]),
      ),
    );
  return Number(row?.totalBalance || 0);
}

async function getStudentActiveLibraryLoanCount(db, schoolId, studentId) {
  const [row] = await db
    .select({ total: count() })
    .from(libraryLoans)
    .where(
      and(
        eq(libraryLoans.schoolId, schoolId),
        eq(libraryLoans.studentId, studentId),
        inArray(libraryLoans.status, ["ISSUED", "OVERDUE"]),
      ),
    );
  return Number(row?.total || 0);
}

async function revokeUserSessions(tx, userIds, deactivateUsers = false) {
  const cleanIds = [...new Set((userIds || []).filter(Boolean))];
  if (!cleanIds.length) return;
  const now = new Date();
  await tx
    .update(users)
    .set({
      currentSessionId: null,
      ...(deactivateUsers ? { isActive: false } : {}),
    })
    .where(inArray(users.id, cleanIds));
  await tx
    .update(refreshSessions)
    .set({ revokedAt: now, updatedAt: now })
    .where(
      and(
        inArray(refreshSessions.userId, cleanIds),
        isNull(refreshSessions.revokedAt),
      ),
    );
}

async function closeActiveStudentPlacementsAndClubs(
  tx,
  schoolId,
  studentId,
  enrollmentStatus,
) {
  await tx
    .update(enrollments)
    .set({ status: enrollmentStatus })
    .where(
      and(
        eq(enrollments.schoolId, schoolId),
        eq(enrollments.studentId, studentId),
        eq(enrollments.status, "ACTIVE"),
      ),
    );

  await tx
    .update(activityMemberships)
    .set({ status: "WITHDRAWN", withdrawnAt: new Date() })
    .where(
      and(
        eq(activityMemberships.schoolId, schoolId),
        eq(activityMemberships.studentId, studentId),
        eq(activityMemberships.status, "ACTIVE"),
      ),
    );
}

async function notifyStudentGuardians(
  db,
  schoolId,
  student,
  { eventType, effectiveDate, referenceNo, summary },
) {
  const guardians = await db
    .select({
      firstName: parents.firstName,
      lastName: parents.lastName,
      email: parents.email,
      phone: parents.phone,
    })
    .from(parentStudents)
    .innerJoin(parents, eq(parentStudents.parentId, parents.id))
    .where(
      and(
        eq(parentStudents.studentId, student.id),
        eq(parents.schoolId, schoolId),
      ),
    );

  const studentName = fullNameOf(student) || student.admissionNo || "Student";
  const deliveries = [];
  for (const guardian of guardians) {
    const parentName =
      [guardian.firstName, guardian.lastName].filter(Boolean).join(" ") ||
      "Parent / Guardian";
    if (guardian.email) {
      deliveries.push(
        sendStudentTransitionNoticeEmail({
          to: guardian.email,
          parentName,
          studentName,
          eventType,
          effectiveDate,
          referenceNo,
          summary,
        }),
      );
    }
    if (guardian.phone) {
      deliveries.push(
        sendStudentTransitionSms({
          to: guardian.phone,
          parentName,
          studentName,
          eventType,
          effectiveDate,
          referenceNo,
          summary,
        }),
      );
    }
  }
  if (deliveries.length) {
    await Promise.allSettled(deliveries);
  }
}

async function createExitClearanceInTx(
  tx,
  schoolId,
  studentId,
  actorId,
  { statusChangeId = null, transferOutId = null, exitType },
) {
  const feeBalance = await getStudentFeeBalance(tx, schoolId, studentId);
  const activeLoans = await getStudentActiveLibraryLoanCount(
    tx,
    schoolId,
    studentId,
  );
  const clearanceId = randomUUID();
  const [clearance] = await tx
    .insert(exitClearances)
    .values({
      id: clearanceId,
      schoolId,
      studentId,
      statusChangeId,
      transferOutId,
      exitType,
      status: "PENDING",
      feeBalanceSnapshot: feeBalance.toFixed(2),
      createdBy: actorId,
    })
    .returning();

  await tx.insert(exitClearanceItems).values(
    EXIT_CLEARANCE_DEPARTMENTS.map((department) => ({
      id: randomUUID(),
      schoolId,
      clearanceId,
      department,
      isCleared: false,
      notes:
        department === "FEES" && feeBalance > 0
          ? `Outstanding balance: KES ${feeBalance.toLocaleString("en-US")}`
          : department === "LIBRARY" && activeLoans > 0
            ? `${activeLoans} active library loan(s) require return`
            : null,
    })),
  );

  return clearance;
}

async function recomputeClearanceStatus(tx, schoolId, clearanceId) {
  const [clearance] = await tx
    .select()
    .from(exitClearances)
    .where(
      and(
        eq(exitClearances.id, clearanceId),
        eq(exitClearances.schoolId, schoolId),
      ),
    )
    .limit(1);
  if (!clearance || clearance.status === "WAIVED") return clearance;

  const items = await tx
    .select({ isCleared: exitClearanceItems.isCleared })
    .from(exitClearanceItems)
    .where(
      and(
        eq(exitClearanceItems.clearanceId, clearanceId),
        eq(exitClearanceItems.schoolId, schoolId),
      ),
    );
  const allCleared = items.length > 0 && items.every((i) => i.isCleared);
  const nextStatus = allCleared ? "CLEARED" : "PENDING";
  const [updated] = await tx
    .update(exitClearances)
    .set({
      status: nextStatus,
      completedAt: allCleared ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(exitClearances.id, clearanceId))
    .returning();
  return updated;
}

async function nextCertificateSequence(tx, schoolId) {
  const [row] = await tx
    .select({ total: count() })
    .from(graduationRecords)
    .where(eq(graduationRecords.schoolId, schoolId));
  return Number(row?.total || 0) + 1;
}

async function nextTransferLetterSequence(tx, schoolId) {
  const [row] = await tx
    .select({ total: count() })
    .from(transfersOut)
    .where(
      and(
        eq(transfersOut.schoolId, schoolId),
        sql`${transfersOut.transferLetterNo} IS NOT NULL`,
      ),
    );
  return Number(row?.total || 0) + 1;
}

function deriveLeavingCertificateNo(certificateNo, schoolName, year, fallbackSeq = 1) {
  if (certificateNo && String(certificateNo).startsWith("CERT-")) {
    return String(certificateNo).replace(/^CERT-/, "LC-");
  }
  return formatLeavingCertificateNo(
    schoolName,
    year || new Date().getUTCFullYear(),
    fallbackSeq,
  );
}

async function getStudentCurriculumContextMap(db, schoolId, studentIds) {
  const cleanIds = [...new Set((studentIds || []).filter(Boolean))];
  if (!cleanIds.length) return new Map();

  const [enrollmentRows, activityRows] = await Promise.all([
    db
      .select({
        studentId: enrollments.studentId,
        streamId: enrollments.streamId,
        classLevelId: classLevels.id,
        className: classLevels.name,
        curriculum: classLevels.curriculum,
        isFinal: classLevels.isFinal,
      })
      .from(enrollments)
      .innerJoin(streams, eq(streams.id, enrollments.streamId))
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          inArray(enrollments.studentId, cleanIds),
        ),
      ),
    db
      .select({
        studentId: activityMemberships.studentId,
        activityName: activities.name,
        role: activityMemberships.role,
      })
      .from(activityMemberships)
      .innerJoin(activities, eq(activities.id, activityMemberships.activityId))
      .where(
        and(
          eq(activityMemberships.schoolId, schoolId),
          inArray(activityMemberships.studentId, cleanIds),
        ),
      ),
  ]);

  const streamIds = [...new Set(enrollmentRows.map((r) => r.streamId).filter(Boolean))];
  const classSubjectRows = streamIds.length
    ? await db
        .select({
          streamId: classSubjects.streamId,
          subjectName: subjects.name,
          subjectCode: subjects.code,
          curriculum: subjects.curriculum,
        })
        .from(classSubjects)
        .innerJoin(subjects, eq(subjects.id, classSubjects.subjectId))
        .where(
          and(
            eq(classSubjects.schoolId, schoolId),
            inArray(classSubjects.streamId, streamIds),
          ),
        )
    : [];

  const subjectsByStream = new Map();
  for (const row of classSubjectRows) {
    if (!subjectsByStream.has(row.streamId)) {
      subjectsByStream.set(row.streamId, []);
    }
    const existing = subjectsByStream.get(row.streamId);
    if (!existing.some((item) => item.name === row.subjectName)) {
      existing.push({
        name: row.subjectName,
        code: row.subjectCode,
        curriculum: row.curriculum,
      });
    }
  }

  const contextMap = new Map();
  for (const studentId of cleanIds) {
    const stuEnrs = enrollmentRows.filter((r) => r.studentId === studentId);
    const preferredEnr = stuEnrs.find((r) => r.isFinal) || stuEnrs[0] || null;
    const curriculum = preferredEnr?.curriculum || null;
    const subjectNames = [];
    for (const enr of stuEnrs) {
      for (const subj of subjectsByStream.get(enr.streamId) || []) {
        if (!subjectNames.includes(subj.name)) {
          subjectNames.push(subj.name);
        }
      }
    }
    const stuActivities = activityRows
      .filter((a) => a.studentId === studentId)
      .map((a) => (a.role && a.role !== "MEMBER" ? `${a.activityName} (${a.role})` : a.activityName));
    const uniqueActivities = [...new Set(stuActivities)];

    contextMap.set(studentId, {
      curriculum,
      className: preferredEnr?.className || null,
      subjectsStudied: subjectNames,
      cocurricularSummary: uniqueActivities.length
        ? uniqueActivities.join(", ")
        : null,
    });
  }
  return contextMap;
}

export class TransitionsService {
  static async syncExpiredSuspensions(schoolId, dbOrTx = getDatabase()) {
    const today = todayIso();
    const expired = await dbOrTx
      .select({
        suspensionId: suspensions.id,
        studentId: suspensions.studentId,
        endDate: suspensions.endDate,
        reason: studentStatusChanges.reason,
      })
      .from(suspensions)
      .innerJoin(
        students,
        and(
          eq(students.id, suspensions.studentId),
          eq(students.schoolId, suspensions.schoolId),
        ),
      )
      .innerJoin(
        studentStatusChanges,
        eq(studentStatusChanges.id, suspensions.statusChangeId),
      )
      .where(
        and(
          eq(suspensions.schoolId, schoolId),
          eq(suspensions.autoReinstate, true),
          isNull(suspensions.reinstatedAt),
          lte(suspensions.endDate, today),
          eq(students.lifecycleStatus, "SUSPENDED"),
        ),
      );

    if (!expired.length) return { reinstated: 0 };

    const now = new Date();
    for (const row of expired) {
      await dbOrTx
        .update(students)
        .set({
          lifecycleStatus: "ACTIVE",
          isActive: true,
          isSuspended: false,
          suspensionReason: null,
          suspendedAt: null,
          suspendedBy: null,
        })
        .where(
          and(
            eq(students.id, row.studentId),
            eq(students.schoolId, schoolId),
            eq(students.lifecycleStatus, "SUSPENDED"),
          ),
        );

      await dbOrTx
        .update(suspensions)
        .set({
          reinstatedAt: now,
          reinstateReason: `Auto-reinstated on suspension end date (${row.endDate})`,
        })
        .where(eq(suspensions.id, row.suspensionId));

      await dbOrTx.insert(studentStatusChanges).values({
        id: randomUUID(),
        schoolId,
        studentId: row.studentId,
        type: "REINSTATEMENT",
        fromStatus: "SUSPENDED",
        toStatus: "ACTIVE",
        effectiveDate: row.endDate,
        reason: `Auto-reinstated upon expiry of suspension ending ${row.endDate}`,
        metadata: { autoReinstate: true, suspensionId: row.suspensionId },
      });
    }
    return { reinstated: expired.length };
  }

  static async getMetadata(schoolId, actor) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);

    const [
      school,
      settings,
      years,
      termRows,
      classRows,
      streamRows,
      rules,
      branches,
      statusCounts,
      pendingClearancesRow,
      pendingTransfersInRow,
      activeSuspensionsRow,
    ] = await Promise.all([
      getSchoolInfo(db, schoolId),
      getOrCreateSettings(db, schoolId),
      db
        .select()
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId))
        .orderBy(desc(academicYears.isCurrent), desc(academicYears.startDate)),
      db
        .select()
        .from(terms)
        .where(eq(terms.schoolId, schoolId))
        .orderBy(asc(terms.startDate)),
      db
        .select()
        .from(classLevels)
        .where(eq(classLevels.schoolId, schoolId))
        .orderBy(asc(classLevels.sortOrder), asc(classLevels.name)),
      db
        .select()
        .from(streams)
        .where(eq(streams.schoolId, schoolId))
        .orderBy(asc(streams.name)),
      db
        .select()
        .from(promotionRules)
        .where(eq(promotionRules.schoolId, schoolId)),
      db
        .select({ id: schoolBranches.id, name: schoolBranches.name })
        .from(schoolBranches)
        .where(eq(schoolBranches.schoolId, schoolId))
        .orderBy(asc(schoolBranches.name)),
      db
        .select({
          status: students.lifecycleStatus,
          total: count(),
        })
        .from(students)
        .where(
          actor?.role === "BRANCH_ADMIN"
            ? and(
                eq(students.schoolId, schoolId),
                eq(students.branchId, actor.branchId),
              )
            : eq(students.schoolId, schoolId),
        )
        .groupBy(students.lifecycleStatus),
      db
        .select({ total: count() })
        .from(exitClearances)
        .where(
          and(
            eq(exitClearances.schoolId, schoolId),
            eq(exitClearances.status, "PENDING"),
          ),
        ),
      db
        .select({ total: count() })
        .from(transfersIn)
        .where(
          and(
            eq(transfersIn.schoolId, schoolId),
            eq(transfersIn.status, "PENDING_APPROVAL"),
          ),
        ),
      db
        .select({ total: count() })
        .from(suspensions)
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            isNull(suspensions.reinstatedAt),
          ),
        ),
    ]);

    const streamsByClass = new Map();
    for (const s of streamRows) {
      if (!streamsByClass.has(s.classLevelId))
        streamsByClass.set(s.classLevelId, []);
      streamsByClass.get(s.classLevelId).push(s);
    }

    const adminUsers = ["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(actor?.role)
      ? await db
          .select({
            id: users.id,
            fullName: users.fullName,
            role: users.role,
          })
          .from(users)
          .where(
            and(
              eq(users.schoolId, schoolId),
              eq(users.isActive, true),
              inArray(users.role, ["ADMIN", "SUPER_ADMIN", "MANAGER"]),
            ),
          )
          .orderBy(asc(users.fullName))
      : [];

    return {
      school,
      settings,
      academicYears: years,
      terms: termRows,
      classLevels: classRows.map((c) => ({
        ...c,
        streams: streamsByClass.get(c.id) || [],
      })),
      streams: streamRows,
      promotionRules: rules,
      branches,
      coApprovers: adminUsers.filter((u) => u.id !== actor?.id),
      summary: {
        byStatus: Object.fromEntries(
          statusCounts.map((r) => [r.status, Number(r.total)]),
        ),
        pendingClearances: Number(pendingClearancesRow[0]?.total || 0),
        pendingTransfersIn: Number(pendingTransfersInRow[0]?.total || 0),
        activeSuspensions: Number(activeSuspensionsRow[0]?.total || 0),
      },
    };
  }

  static async getDocumentTemplates() {
    return {
      templates: DOCUMENT_TEMPLATE_SCHEMAS,
      curricula: CURRICULUM_LEAVING_PROFILES,
    };
  }

  static async verifyPublicDocument({ code, type, school: schoolCode, sig }) {
    const cleanCode = String(code || "").trim();
    const normalizedCode = cleanCode.toUpperCase();
    const db = getDatabase();

    if (isDatabaseMocked()) {
      return {
        valid: false,
        status: "NOT_FOUND",
        message: "No matching transition document was found in institutional records.",
        documentType: type || null,
        referenceNo: cleanCode,
        verificationCode: /^SMIS-[0-9A-F]{8}$/.test(normalizedCode)
          ? normalizedCode
          : null,
        signatureVerified: sig ? false : null,
      };
    }

    let candidateSchools = [];
    if (schoolCode) {
      candidateSchools = await db
        .select({
          id: schools.id,
          schoolName: schools.schoolName,
          schoolCode: schools.schoolCode,
          schoolLocation: schools.schoolLocation,
        })
        .from(schools)
        .where(ilike(schools.schoolCode, schoolCode.trim()))
        .limit(5);
      if (!candidateSchools.length) {
        return {
          valid: false,
          status: "NOT_FOUND",
          message: "No issuing institution matched the provided verification code.",
          documentType: type || null,
          referenceNo: cleanCode,
          verificationCode: /^SMIS-[0-9A-F]{8}$/.test(normalizedCode)
            ? normalizedCode
            : null,
          signatureVerified: sig ? false : null,
        };
      }
    } else {
      const allSchools = await db
        .select({
          id: schools.id,
          schoolName: schools.schoolName,
          schoolCode: schools.schoolCode,
          schoolLocation: schools.schoolLocation,
        })
        .from(schools)
        .limit(50);

      const refPrefixMatch = normalizedCode.match(/^(?:CERT|LC|TR)-([A-Z0-9]{2,5})-/);
      if (refPrefixMatch) {
        const hint = refPrefixMatch[1];
        const prioritized = allSchools.filter((s) =>
          schoolInitials(s.schoolName || "").toUpperCase().startsWith(hint),
        );
        const rest = allSchools.filter((s) => !prioritized.includes(s));
        candidateSchools = [...prioritized, ...rest];
      } else {
        candidateSchools = allSchools;
      }
    }

    const schemaByType = new Map(
      DOCUMENT_TEMPLATE_SCHEMAS.map((item) => [item.id, item]),
    );
    const isShortVerificationCode = /^SMIS-[0-9A-F]{8}$/.test(normalizedCode);

    const buildPublicResult = ({
      schoolRow,
      templateType,
      referenceNo,
      recordId,
      student,
      className = null,
      curriculum = null,
      issuedAt = null,
      valid,
      status,
      message,
      details = {},
    }) => {
      const schema = schemaByType.get(templateType);
      const verificationCode = computeDocumentVerificationCode({
        templateType,
        referenceNo,
        schoolCode: schoolRow.schoolCode,
      });
      let signatureVerified = null;
      let finalValid = valid;
      let finalStatus = status;
      let finalMessage = message;

      if (sig) {
        signatureVerified = verifyVerificationSignature(
          {
            templateType,
            referenceNo,
            recordId,
            schoolId: schoolRow.id,
          },
          sig,
          env.DOC_VERIFICATION_SECRET,
        );
        if (!signatureVerified) {
          finalValid = false;
          finalStatus = "INVALID";
          finalMessage =
            "Digital verification signature does not match this institutional record. Document details may have been tampered with.";
        }
      }

      const loc =
        schoolRow.schoolLocation && typeof schoolRow.schoolLocation === "object"
          ? schoolRow.schoolLocation
          : {};

      return {
        valid: finalValid,
        status: finalStatus,
        message: finalMessage,
        documentType: templateType,
        documentTitle: schema?.title || "School Transition Document",
        documentCode: schema?.documentCode || "FORM SMIS",
        referenceNo,
        verificationCode,
        signatureVerified,
        issuedAt,
        school: {
          schoolName: schoolRow.schoolName,
          schoolCode: schoolRow.schoolCode,
          county: loc.county || "",
        },
        student: {
          fullName: fullNameOf(student),
          admissionNo: student?.admissionNo || null,
          className,
          curriculum,
        },
        details,
      };
    };

    for (const candidateSchool of candidateSchools) {
      await applySchoolRlsScope(candidateSchool.id);

      // 1. Graduation Certificate or Curriculum Leaving Certificate
      if (
        !type ||
        type === "graduation-certificate" ||
        type === "leaving-certificate"
      ) {
        const certLookup = normalizedCode.startsWith("LC-")
          ? cleanCode.replace(/^LC-/i, "CERT-")
          : cleanCode;
        const gradRows = await db
          .select({
            record: graduationRecords,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
            lifecycleStatus: students.lifecycleStatus,
            academicYearName: academicYears.name,
            className: classLevels.name,
            curriculum: classLevels.curriculum,
          })
          .from(graduationRecords)
          .innerJoin(students, eq(students.id, graduationRecords.studentId))
          .innerJoin(
            academicYears,
            eq(academicYears.id, graduationRecords.academicYearId),
          )
          .leftJoin(
            classLevels,
            eq(classLevels.id, graduationRecords.classLevelId),
          )
          .where(
            isShortVerificationCode
              ? eq(graduationRecords.schoolId, candidateSchool.id)
              : and(
                  eq(graduationRecords.schoolId, candidateSchool.id),
                  ilike(graduationRecords.certificateNo, certLookup),
                ),
          )
          .limit(isShortVerificationCode ? 100 : 1);

        for (const row of gradRows) {
          const leavingRef = deriveLeavingCertificateNo(
            row.record.certificateNo,
            candidateSchool.schoolName,
            row.record.ceremonyDate
              ? Number(String(row.record.ceremonyDate).slice(0, 4))
              : null,
          );
          let resolvedType =
            type ||
            (normalizedCode.startsWith("LC-")
              ? "leaving-certificate"
              : "graduation-certificate");
          let refNo =
            resolvedType === "leaving-certificate"
              ? leavingRef
              : row.record.certificateNo;

          if (isShortVerificationCode) {
            const gradCode = computeDocumentVerificationCode({
              templateType: "graduation-certificate",
              referenceNo: row.record.certificateNo,
              schoolCode: candidateSchool.schoolCode,
            });
            const lcCode = computeDocumentVerificationCode({
              templateType: "leaving-certificate",
              referenceNo: leavingRef,
              schoolCode: candidateSchool.schoolCode,
            });
            if (normalizedCode === lcCode) {
              resolvedType = "leaving-certificate";
              refNo = leavingRef;
            } else if (normalizedCode === gradCode) {
              resolvedType = "graduation-certificate";
              refNo = row.record.certificateNo;
            } else {
              continue;
            }
          }

          const revoked = row.lifecycleStatus === "ACTIVE";
          return buildPublicResult({
            schoolRow: candidateSchool,
            templateType: resolvedType,
            referenceNo: refNo,
            recordId: row.record.id,
            student: row,
            className: row.className || null,
            curriculum: row.curriculum || "KCSE",
            issuedAt: row.record.ceremonyDate || row.record.issuedAt,
            valid: !revoked,
            status: revoked ? "REVOKED" : "VERIFIED",
            message: revoked
              ? "This credential has been reversed or superseded in official school records."
              : resolvedType === "leaving-certificate"
                ? "Verified authentic School Leaving Certificate issued upon curriculum completion."
                : "Verified authentic Graduation Certificate issued by this institution.",
            details: {
              academicYear: row.academicYearName,
              ceremonyDate: row.record.ceremonyDate,
              finalResultsRef: row.record.finalResultsRef || null,
              lifecycleStatus: row.lifecycleStatus,
            },
          });
        }
      }

      // 2. Transfer Out Letter
      if (!type || type === "transfer-out") {
        const transferOutRows = await db
          .select({
            transfer: transfersOut,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
            lifecycleStatus: students.lifecycleStatus,
          })
          .from(transfersOut)
          .innerJoin(students, eq(students.id, transfersOut.studentId))
          .where(
            isShortVerificationCode
              ? and(
                  eq(transfersOut.schoolId, candidateSchool.id),
                  sql`${transfersOut.transferLetterNo} IS NOT NULL`,
                )
              : and(
                  eq(transfersOut.schoolId, candidateSchool.id),
                  ilike(transfersOut.transferLetterNo, cleanCode),
                ),
          )
          .limit(isShortVerificationCode ? 100 : 1);

        for (const row of transferOutRows) {
          if (isShortVerificationCode) {
            const expectedCode = computeDocumentVerificationCode({
              templateType: "transfer-out",
              referenceNo: row.transfer.transferLetterNo,
              schoolCode: candidateSchool.schoolCode,
            });
            if (normalizedCode !== expectedCode) continue;
          }
          const isCompleted = row.transfer.status === "COMPLETED";
          const isRevoked =
            row.transfer.status === "CANCELLED" ||
            (isCompleted && row.lifecycleStatus === "ACTIVE");
          return buildPublicResult({
            schoolRow: candidateSchool,
            templateType: "transfer-out",
            referenceNo: row.transfer.transferLetterNo,
            recordId: row.transfer.id,
            student: row,
            issuedAt: row.transfer.issuedAt || row.transfer.effectiveDate,
            valid: isCompleted && !isRevoked,
            status: isRevoked ? "REVOKED" : isCompleted ? "VERIFIED" : "PENDING",
            message: isRevoked
              ? "This transfer release letter was cancelled or student status was subsequently reversed."
              : isCompleted
                ? "Verified official Transfer-Out Letter issued upon completed exit clearance."
                : "Transfer-out request exists in school records and is awaiting completion.",
            details: {
              destinationSchool: row.transfer.destinationSchool,
              effectiveDate: row.transfer.effectiveDate,
              transferStatus: row.transfer.status,
              documentsReleased: Boolean(row.transfer.documentsReleased),
            },
          });
        }
      }

      // 3. Exit Clearance Form
      if (!type || type === "exit-clearance") {
        const admLookup = normalizedCode.startsWith("CLR-")
          ? cleanCode.replace(/^CLR-/i, "")
          : cleanCode;
        const clearanceRows = await db
          .select({
            clearance: exitClearances,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
            lifecycleStatus: students.lifecycleStatus,
          })
          .from(exitClearances)
          .innerJoin(students, eq(students.id, exitClearances.studentId))
          .where(
            isShortVerificationCode
              ? eq(exitClearances.schoolId, candidateSchool.id)
              : and(
                  eq(exitClearances.schoolId, candidateSchool.id),
                  ilike(students.admissionNo, admLookup),
                ),
          )
          .orderBy(desc(exitClearances.createdAt))
          .limit(isShortVerificationCode ? 100 : 1);

        for (const row of clearanceRows) {
          const refNo = `CLR-${row.admissionNo}`;
          if (isShortVerificationCode) {
            const expectedCode = computeDocumentVerificationCode({
              templateType: "exit-clearance",
              referenceNo: refNo,
              schoolCode: candidateSchool.schoolCode,
            });
            if (normalizedCode !== expectedCode) continue;
          }
          const isVerified = ["CLEARED", "WAIVED"].includes(
            row.clearance.status,
          );
          return buildPublicResult({
            schoolRow: candidateSchool,
            templateType: "exit-clearance",
            referenceNo: refNo,
            recordId: row.clearance.id,
            student: row,
            issuedAt: row.clearance.completedAt || row.clearance.createdAt,
            valid: isVerified,
            status: isVerified ? "VERIFIED" : "PENDING",
            message: isVerified
              ? `Verified Exit Clearance record (${row.clearance.status}).`
              : "Exit clearance record exists but departmental sign-offs are still pending.",
            details: {
              exitType: row.clearance.exitType,
              clearanceStatus: row.clearance.status,
              completedAt: row.clearance.completedAt,
            },
          });
        }
      }

      // 4. Transfer In Placement Letter
      if (!type || type === "transfer-in") {
        const admLookup = normalizedCode.startsWith("TI-")
          ? cleanCode.replace(/^TI-/i, "")
          : cleanCode;
        const transferInRows = await db
          .select({
            transfer: transfersIn,
            className: classLevels.name,
            curriculum: classLevels.curriculum,
            streamName: streams.name,
            academicYearName: academicYears.name,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
          })
          .from(transfersIn)
          .innerJoin(
            classLevels,
            eq(classLevels.id, transfersIn.placementClassLevelId),
          )
          .leftJoin(streams, eq(streams.id, transfersIn.placementStreamId))
          .leftJoin(
            academicYears,
            eq(academicYears.id, transfersIn.academicYearId),
          )
          .leftJoin(students, eq(students.id, transfersIn.studentId))
          .where(
            isShortVerificationCode
              ? eq(transfersIn.schoolId, candidateSchool.id)
              : and(
                  eq(transfersIn.schoolId, candidateSchool.id),
                  or(
                    ilike(transfersIn.previousAdmissionNo, admLookup),
                    ilike(students.admissionNo, admLookup),
                  ),
                ),
          )
          .orderBy(desc(transfersIn.createdAt))
          .limit(isShortVerificationCode ? 100 : 1);

        for (const row of transferInRows) {
          const refNo = `TI-${row.transfer.previousAdmissionNo || row.transfer.id.slice(0, 8).toUpperCase()}`;
          if (isShortVerificationCode) {
            const expectedCode = computeDocumentVerificationCode({
              templateType: "transfer-in",
              referenceNo: refNo,
              schoolCode: candidateSchool.schoolCode,
            });
            if (normalizedCode !== expectedCode) continue;
          }
          const isApproved = row.transfer.status === "APPROVED";
          const isRejected = row.transfer.status === "REJECTED";
          return buildPublicResult({
            schoolRow: candidateSchool,
            templateType: "transfer-in",
            referenceNo: refNo,
            recordId: row.transfer.id,
            student: row,
            className: row.className || null,
            curriculum: row.curriculum || null,
            issuedAt: row.transfer.approvedAt || row.transfer.createdAt,
            valid: isApproved,
            status: isRejected
              ? "REVOKED"
              : isApproved
                ? "VERIFIED"
                : "PENDING",
            message: isRejected
              ? "This incoming transfer placement application was declined."
              : isApproved
                ? "Verified official Transfer-In Placement Letter."
                : "Incoming transfer placement record is awaiting administrative approval.",
            details: {
              previousSchool: row.transfer.previousSchool,
              previousClass: row.transfer.previousClass,
              placementClass: row.streamName
                ? `${row.className} — ${row.streamName}`
                : row.className,
              academicYear: row.academicYearName || null,
              approvalStatus: row.transfer.status,
            },
          });
        }
      }
    }

    return {
      valid: false,
      status: "NOT_FOUND",
      message: "No matching transition document was found in institutional records.",
      documentType: type || null,
      referenceNo: cleanCode,
      verificationCode: isShortVerificationCode ? normalizedCode : null,
      signatureVerified: sig ? false : null,
    };
  }

  static async updateSettings(schoolId, actor, input, auditContext = {}) {
    const db = getDatabase();
    if (input.finalClassLevelId) {
      const [cls] = await db
        .select({ id: classLevels.id })
        .from(classLevels)
        .where(
          and(
            eq(classLevels.id, input.finalClassLevelId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!cls) throw new NotFoundError("Final class level not found");
    }

    const existing = await getOrCreateSettings(db, schoolId);
    const [updated] = await db
      .update(schoolSettings)
      .set({
        ...(input.finalClassLevelId !== undefined
          ? { finalClassLevelId: input.finalClassLevelId }
          : {}),
        ...(input.transitionFeePolicy !== undefined
          ? { transitionFeePolicy: input.transitionFeePolicy }
          : {}),
        ...(input.promotionRollbackWindowHours !== undefined
          ? {
              promotionRollbackWindowHours: input.promotionRollbackWindowHours,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(schoolSettings.id, existing.id))
      .returning();

    if (input.finalClassLevelId !== undefined) {
      await db
        .update(classLevels)
        .set({ isFinal: false, updatedAt: new Date() })
        .where(eq(classLevels.schoolId, schoolId));
      if (input.finalClassLevelId) {
        await db
          .update(classLevels)
          .set({ isFinal: true, updatedAt: new Date() })
          .where(
            and(
              eq(classLevels.id, input.finalClassLevelId),
              eq(classLevels.schoolId, schoolId),
            ),
          );
      }
    }

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransitionSettings",
      entityId: updated.id,
      metadata: input,
      ...auditContext,
    });
    return updated;
  }

  static async listPromotionRules(schoolId) {
    const db = getDatabase();
    return db
      .select({
        id: promotionRules.id,
        schoolId: promotionRules.schoolId,
        classLevelId: promotionRules.classLevelId,
        className: classLevels.name,
        sortOrder: classLevels.sortOrder,
        isFinal: classLevels.isFinal,
        minAverage: promotionRules.minAverage,
        requiredSubjects: promotionRules.requiredSubjects,
        requireFeeClearance: promotionRules.requireFeeClearance,
        autoGraduateFinalClass: promotionRules.autoGraduateFinalClass,
        isActive: promotionRules.isActive,
        updatedAt: promotionRules.updatedAt,
      })
      .from(promotionRules)
      .innerJoin(
        classLevels,
        and(
          eq(classLevels.id, promotionRules.classLevelId),
          eq(classLevels.schoolId, promotionRules.schoolId),
        ),
      )
      .where(eq(promotionRules.schoolId, schoolId))
      .orderBy(asc(classLevels.sortOrder), asc(classLevels.name));
  }

  static async upsertPromotionRule(
    schoolId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [cls] = await db
      .select()
      .from(classLevels)
      .where(
        and(
          eq(classLevels.id, input.classLevelId),
          eq(classLevels.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!cls) throw new NotFoundError("Class level not found in this school");

    const now = new Date();
    const [rule] = await db
      .insert(promotionRules)
      .values({
        id: randomUUID(),
        schoolId,
        classLevelId: input.classLevelId,
        minAverage: Number(input.minAverage).toFixed(2),
        requiredSubjects: input.requiredSubjects || [],
        requireFeeClearance: input.requireFeeClearance,
        autoGraduateFinalClass: input.autoGraduateFinalClass,
        isActive: input.isActive,
        createdBy: actor.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [promotionRules.schoolId, promotionRules.classLevelId],
        set: {
          minAverage: Number(input.minAverage).toFixed(2),
          requiredSubjects: input.requiredSubjects || [],
          requireFeeClearance: input.requireFeeClearance,
          autoGraduateFinalClass: input.autoGraduateFinalClass,
          isActive: input.isActive,
          updatedAt: now,
        },
      })
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRule",
      entityId: rule.id,
      metadata: {
        className: cls.name,
        minAverage: rule.minAverage,
        requireFeeClearance: rule.requireFeeClearance,
      },
      ...auditContext,
    });
    return rule;
  }

  static async deletePromotionRule(
    schoolId,
    ruleId,
    actor,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [deleted] = await db
      .delete(promotionRules)
      .where(
        and(
          eq(promotionRules.id, ruleId),
          eq(promotionRules.schoolId, schoolId),
        ),
      )
      .returning({ id: promotionRules.id });
    if (!deleted) throw new NotFoundError("Promotion rule not found");
    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRule",
      entityId: ruleId,
      ...auditContext,
    });
    return deleted;
  }

  static async listPromotionRuns(schoolId, actor, { status, page, pageSize }) {
    const db = getDatabase();
    const filters = [eq(promotionRuns.schoolId, schoolId)];
    if (status && status !== "all") {
      filters.push(eq(promotionRuns.status, status));
    }
    const where = and(...filters);
    const [totalRow] = await db
      .select({ total: count() })
      .from(promotionRuns)
      .where(where);

    const rows = await db
      .select({
        id: promotionRuns.id,
        schoolId: promotionRuns.schoolId,
        fromAcademicYearId: promotionRuns.fromAcademicYearId,
        toAcademicYearId: promotionRuns.toAcademicYearId,
        toTermId: promotionRuns.toTermId,
        status: promotionRuns.status,
        streamMode: promotionRuns.streamMode,
        notes: promotionRuns.notes,
        createdBy: promotionRuns.createdBy,
        approvedBy: promotionRuns.approvedBy,
        approvedAt: promotionRuns.approvedAt,
        executedBy: promotionRuns.executedBy,
        executedAt: promotionRuns.executedAt,
        rolledBackBy: promotionRuns.rolledBackBy,
        rolledBackAt: promotionRuns.rolledBackAt,
        rollbackReason: promotionRuns.rollbackReason,
        createdAt: promotionRuns.createdAt,
      })
      .from(promotionRuns)
      .where(where)
      .orderBy(desc(promotionRuns.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [years, runCounts] = await Promise.all([
      db
        .select({ id: academicYears.id, name: academicYears.name })
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId)),
      rows.length
        ? db
            .select({
              runId: promotionRunItems.runId,
              decision: promotionRunItems.decision,
              total: count(),
            })
            .from(promotionRunItems)
            .where(
              and(
                eq(promotionRunItems.schoolId, schoolId),
                inArray(
                  promotionRunItems.runId,
                  rows.map((r) => r.id),
                ),
              ),
            )
            .groupBy(promotionRunItems.runId, promotionRunItems.decision)
        : Promise.resolve([]),
    ]);
    const yearMap = new Map(years.map((y) => [y.id, y.name]));
    const countMap = new Map();
    for (const c of runCounts) {
      const entry = countMap.get(c.runId) || {
        PROMOTE: 0,
        REPEAT: 0,
        GRADUATE: 0,
        HOLD: 0,
        EXCLUDE: 0,
        total: 0,
      };
      entry[c.decision] = Number(c.total);
      entry.total += Number(c.total);
      countMap.set(c.runId, entry);
    }

    const total = Number(totalRow?.total || 0);
    return {
      items: rows.map((r) => ({
        ...r,
        fromAcademicYearName: yearMap.get(r.fromAcademicYearId) || "",
        toAcademicYearName: yearMap.get(r.toAcademicYearId) || "",
        counts: countMap.get(r.id) || {
          PROMOTE: 0,
          REPEAT: 0,
          GRADUATE: 0,
          HOLD: 0,
          EXCLUDE: 0,
          total: 0,
        },
        canApprove:
          r.status === "DRAFT" &&
          String(r.createdBy) !== String(actor?.id) &&
          userHasPermission(actor, "transitions:approve_run"),
      })),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async createPromotionRun(schoolId, actor, input, auditContext = {}) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);

    const [fromYear, toYear, settings, classRows, streamRows, rules] =
      await Promise.all([
        db
          .select()
          .from(academicYears)
          .where(
            and(
              eq(academicYears.id, input.fromAcademicYearId),
              eq(academicYears.schoolId, schoolId),
            ),
          )
          .limit(1)
          .then((r) => r[0]),
        db
          .select()
          .from(academicYears)
          .where(
            and(
              eq(academicYears.id, input.toAcademicYearId),
              eq(academicYears.schoolId, schoolId),
            ),
          )
          .limit(1)
          .then((r) => r[0]),
        getOrCreateSettings(db, schoolId),
        db
          .select()
          .from(classLevels)
          .where(eq(classLevels.schoolId, schoolId))
          .orderBy(asc(classLevels.sortOrder), asc(classLevels.name)),
        db
          .select()
          .from(streams)
          .where(eq(streams.schoolId, schoolId))
          .orderBy(asc(streams.name)),
        db
          .select()
          .from(promotionRules)
          .where(eq(promotionRules.schoolId, schoolId)),
      ]);

    if (!fromYear) throw new NotFoundError("Closing academic year not found");
    if (!toYear) throw new NotFoundError("Target academic year not found");
    if (toYear.startDate <= fromYear.startDate) {
      throw new BadRequestError(
        "The target academic year must be later than the closing academic year.",
      );
    }

    if (input.toTermId) {
      const [term] = await db
        .select({ id: terms.id })
        .from(terms)
        .where(
          and(
            eq(terms.id, input.toTermId),
            eq(terms.academicYearId, input.toAcademicYearId),
            eq(terms.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!term) {
        throw new NotFoundError(
          "Selected term was not found in the target academic year",
        );
      }
    }

    const activeEnrollments = await db
      .select({
        enrollmentId: enrollments.id,
        studentId: students.id,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        branchId: students.branchId,
        streamId: streams.id,
        streamName: streams.name,
        classLevelId: classLevels.id,
      })
      .from(enrollments)
      .innerJoin(
        students,
        and(
          eq(students.id, enrollments.studentId),
          eq(students.schoolId, enrollments.schoolId),
        ),
      )
      .innerJoin(streams, eq(streams.id, enrollments.streamId))
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.academicYearId, input.fromAcademicYearId),
          eq(enrollments.status, "ACTIVE"),
          eq(students.lifecycleStatus, "ACTIVE"),
          eq(students.isActive, true),
        ),
      );

    const scopedEnrollments =
      actor?.role === "BRANCH_ADMIN"
        ? activeEnrollments.filter((e) => e.branchId === actor.branchId)
        : activeEnrollments;

    if (!scopedEnrollments.length) {
      throw new ConflictError(
        "No active student enrollments found in the closing academic year to build a promotion run.",
      );
    }

    const studentIds = scopedEnrollments.map((e) => e.studentId);
    const [feeRows, resultRows] = await Promise.all([
      db
        .select({
          studentId: invoices.studentId,
          balance: sql`coalesce(sum(${invoices.balance}), 0)`,
        })
        .from(invoices)
        .where(
          and(
            eq(invoices.schoolId, schoolId),
            inArray(invoices.studentId, studentIds),
            inArray(invoices.status, ["UNPAID", "PARTIAL"]),
          ),
        )
        .groupBy(invoices.studentId),
      db
        .select({
          studentId: examResults.studentId,
          subjectId: exams.subjectId,
          subjectCode: subjects.code,
          score: examResults.score,
          maxScore: exams.maxScore,
        })
        .from(examResults)
        .innerJoin(
          exams,
          and(
            eq(exams.id, examResults.examId),
            eq(exams.schoolId, examResults.schoolId),
          ),
        )
        .innerJoin(subjects, eq(subjects.id, exams.subjectId))
        .where(
          and(
            eq(examResults.schoolId, schoolId),
            inArray(examResults.studentId, studentIds),
            inArray(
              examResults.enrollmentId,
              scopedEnrollments.map((e) => e.enrollmentId),
            ),
          ),
        ),
    ]);

    const arrearsByStudent = new Map(
      feeRows.map((r) => [r.studentId, Number(r.balance || 0)]),
    );
    const scoresByStudent = new Map();
    for (const row of resultRows) {
      const pct =
        Number(row.maxScore) > 0
          ? (Number(row.score) / Number(row.maxScore)) * 100
          : Number(row.score);
      if (!scoresByStudent.has(row.studentId)) {
        scoresByStudent.set(row.studentId, { pcts: [], bySubject: {} });
      }
      const entry = scoresByStudent.get(row.studentId);
      entry.pcts.push(pct);
      entry.bySubject[row.subjectId] = pct;
      if (row.subjectCode) entry.bySubject[row.subjectCode] = pct;
    }

    const classById = new Map(classRows.map((c) => [c.id, c]));
    const ruleByClassId = new Map(rules.map((r) => [r.classLevelId, r]));
    const streamsByClassLevel = new Map();
    for (const s of streamRows) {
      if (!streamsByClassLevel.has(s.classLevelId)) {
        streamsByClassLevel.set(s.classLevelId, []);
      }
      streamsByClassLevel.get(s.classLevelId).push(s);
    }

    const nextClassFor = (cls) => {
      const idx = classRows.findIndex((c) => c.id === cls.id);
      if (idx === -1 || idx + 1 >= classRows.length) return null;
      return classRows[idx + 1];
    };

    const runId = randomUUID();
    const rawItems = scopedEnrollments.map((enr) => {
      const cls = classById.get(enr.classLevelId);
      const nextCls = nextClassFor(cls);
      const rule = ruleByClassId.get(enr.classLevelId) || null;
      const scoreData = scoresByStudent.get(enr.studentId);
      const avgScore = scoreData?.pcts?.length
        ? scoreData.pcts.reduce((a, b) => a + b, 0) / scoreData.pcts.length
        : null;
      const arrears = arrearsByStudent.get(enr.studentId) || 0;
      const evaluation = evaluatePromotionProposal({
        averageScore: avgScore,
        subjectAverages: scoreData?.bySubject || {},
        feeArrears: arrears,
        classLevel: cls,
        nextClassLevel: nextCls,
        finalClassLevelId: settings.finalClassLevelId,
        rule,
      });

      return {
        id: randomUUID(),
        schoolId,
        runId,
        studentId: enr.studentId,
        studentName: fullNameOf(enr),
        fromClassLevelId: enr.classLevelId,
        fromStreamId: enr.streamId,
        fromStreamName: enr.streamName,
        fromEnrollmentId: enr.enrollmentId,
        averageScore: avgScore !== null ? avgScore.toFixed(2) : null,
        feeArrears: arrears.toFixed(2),
        feeClearanceFlag: evaluation.feeClearanceFlag,
        proposedDecision: evaluation.proposedDecision,
        decision: evaluation.proposedDecision,
        toClassLevelId: evaluation.toClassLevelId,
        toStreamId: null,
        reason: evaluation.reason,
      };
    });

    const allocated = allocateStreams({
      items: rawItems,
      streamsByClassLevel,
      mode: input.streamMode || "KEEP",
    });

    const run = await db.transaction(async (tx) => {
      const [createdRun] = await tx
        .insert(promotionRuns)
        .values({
          id: runId,
          schoolId,
          fromAcademicYearId: input.fromAcademicYearId,
          toAcademicYearId: input.toAcademicYearId,
          toTermId: input.toTermId ?? null,
          status: "DRAFT",
          streamMode: input.streamMode || "KEEP",
          notes: input.notes ?? null,
          createdBy: actor.id,
        })
        .returning();

      await tx.insert(promotionRunItems).values(
        allocated.map(({ studentName: _sn, fromStreamName: _fsn, ...rest }) => ({
          ...rest,
        })),
      );
      return createdRun;
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRun",
      entityId: run.id,
      metadata: {
        fromAcademicYearId: input.fromAcademicYearId,
        toAcademicYearId: input.toAcademicYearId,
        itemCount: allocated.length,
      },
      ...auditContext,
    });

    return this.getPromotionRunDetails(schoolId, run.id, actor);
  }

  static async getPromotionRunDetails(schoolId, runId, actor) {
    const db = getDatabase();
    const [run] = await db
      .select()
      .from(promotionRuns)
      .where(
        and(eq(promotionRuns.id, runId), eq(promotionRuns.schoolId, schoolId)),
      )
      .limit(1);
    if (!run) throw new NotFoundError("Promotion run not found");

    const teacherStreamIds = await getTeacherStreamIds(db, schoolId, actor);

    const [
      items,
      years,
      classRows,
      streamRows,
      settings,
      creatorUser,
      approverUser,
    ] = await Promise.all([
      db
        .select({
          id: promotionRunItems.id,
          runId: promotionRunItems.runId,
          studentId: promotionRunItems.studentId,
          admissionNo: students.admissionNo,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          branchId: students.branchId,
          fromClassLevelId: promotionRunItems.fromClassLevelId,
          fromStreamId: promotionRunItems.fromStreamId,
          fromEnrollmentId: promotionRunItems.fromEnrollmentId,
          averageScore: promotionRunItems.averageScore,
          feeArrears: promotionRunItems.feeArrears,
          feeClearanceFlag: promotionRunItems.feeClearanceFlag,
          proposedDecision: promotionRunItems.proposedDecision,
          decision: promotionRunItems.decision,
          toClassLevelId: promotionRunItems.toClassLevelId,
          toStreamId: promotionRunItems.toStreamId,
          reason: promotionRunItems.reason,
          overriddenBy: promotionRunItems.overriddenBy,
          overriddenAt: promotionRunItems.overriddenAt,
          createdEnrollmentId: promotionRunItems.createdEnrollmentId,
          executed: promotionRunItems.executed,
        })
        .from(promotionRunItems)
        .innerJoin(students, eq(students.id, promotionRunItems.studentId))
        .where(
          and(
            eq(promotionRunItems.runId, runId),
            eq(promotionRunItems.schoolId, schoolId),
          ),
        )
        .orderBy(asc(students.lastName), asc(students.firstName)),
      db
        .select({ id: academicYears.id, name: academicYears.name })
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId)),
      db
        .select({ id: classLevels.id, name: classLevels.name, sortOrder: classLevels.sortOrder })
        .from(classLevels)
        .where(eq(classLevels.schoolId, schoolId)),
      db
        .select({
          id: streams.id,
          name: streams.name,
          classLevelId: streams.classLevelId,
        })
        .from(streams)
        .where(eq(streams.schoolId, schoolId)),
      getOrCreateSettings(db, schoolId),
      db
        .select({ id: users.id, fullName: users.fullName })
        .from(users)
        .where(eq(users.id, run.createdBy))
        .limit(1)
        .then((r) => r[0] || null),
      run.approvedBy
        ? db
            .select({ id: users.id, fullName: users.fullName })
            .from(users)
            .where(eq(users.id, run.approvedBy))
            .limit(1)
            .then((r) => r[0] || null)
        : Promise.resolve(null),
    ]);

    const filteredItems = items.filter((item) => {
      if (
        actor?.role === "BRANCH_ADMIN" &&
        item.branchId !== actor.branchId
      ) {
        return false;
      }
      if (
        teacherStreamIds !== null &&
        !teacherStreamIds.includes(item.fromStreamId)
      ) {
        return false;
      }
      return true;
    });

    const yearMap = new Map(years.map((y) => [y.id, y.name]));
    const classMap = new Map(classRows.map((c) => [c.id, c.name]));
    const streamMap = new Map(streamRows.map((s) => [s.id, s.name]));

    let rollbackCheck = { allowed: false, reason: "Not executed" };
    if (run.status === "EXECUTED") {
      const createdIds = items
        .map((i) => i.createdEnrollmentId)
        .filter(Boolean);
      const [invRow, attRow] = createdIds.length
        ? await Promise.all([
            db
              .select({ total: count() })
              .from(invoices)
              .where(
                and(
                  eq(invoices.schoolId, schoolId),
                  inArray(invoices.enrollmentId, createdIds),
                ),
              )
              .then((r) => Number(r[0]?.total || 0) > 0),
            db
              .select({ total: count() })
              .from(attendance)
              .where(
                and(
                  eq(attendance.schoolId, schoolId),
                  inArray(attendance.enrollmentId, createdIds),
                ),
              )
              .then((r) => Number(r[0]?.total || 0) > 0),
          ])
        : [false, false];

      rollbackCheck = canRollbackPromotionRun({
        run,
        rollbackWindowHours: settings.promotionRollbackWindowHours,
        hasDownstreamInvoices: invRow,
        hasDownstreamAttendance: attRow,
      });
    }

    return {
      ...run,
      fromAcademicYearName: yearMap.get(run.fromAcademicYearId) || "",
      toAcademicYearName: yearMap.get(run.toAcademicYearId) || "",
      createdByName: creatorUser?.fullName || null,
      approvedByName: approverUser?.fullName || null,
      rollbackEligibility: rollbackCheck,
      items: filteredItems.map((item) => ({
        ...item,
        studentName: fullNameOf(item),
        fromClassName: classMap.get(item.fromClassLevelId) || "",
        fromStreamName: streamMap.get(item.fromStreamId) || "",
        toClassName: item.toClassLevelId
          ? classMap.get(item.toClassLevelId) || ""
          : null,
        toStreamName: item.toStreamId
          ? streamMap.get(item.toStreamId) || ""
          : null,
      })),
    };
  }

  static async overridePromotionRunItem(
    schoolId,
    runId,
    itemId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [run] = await db
      .select()
      .from(promotionRuns)
      .where(
        and(eq(promotionRuns.id, runId), eq(promotionRuns.schoolId, schoolId)),
      )
      .limit(1);
    if (!run) throw new NotFoundError("Promotion run not found");
    if (run.status !== "DRAFT") {
      throw new ConflictError(
        "Promotion decisions can only be overridden while the run is in DRAFT status",
      );
    }

    const [item] = await db
      .select({
        row: promotionRunItems,
        branchId: students.branchId,
      })
      .from(promotionRunItems)
      .innerJoin(students, eq(students.id, promotionRunItems.studentId))
      .where(
        and(
          eq(promotionRunItems.id, itemId),
          eq(promotionRunItems.runId, runId),
          eq(promotionRunItems.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!item) throw new NotFoundError("Promotion run item not found");

    if (actor?.role === "BRANCH_ADMIN" && item.branchId !== actor.branchId) {
      throw new ForbiddenError(
        "Branch administrators can only override students in their branch",
      );
    }
    const teacherStreamIds = await getTeacherStreamIds(db, schoolId, actor);
    if (
      teacherStreamIds !== null &&
      !teacherStreamIds.includes(item.row.fromStreamId)
    ) {
      throw new ForbiddenError(
        "Teachers can only propose overrides for students in their assigned classes",
      );
    }

    let nextClassId = input.toClassLevelId ?? item.row.toClassLevelId;
    let nextStreamId = input.toStreamId ?? item.row.toStreamId;

    if (input.decision === "REPEAT") {
      nextClassId = item.row.fromClassLevelId;
      if (!input.toStreamId) nextStreamId = item.row.fromStreamId;
    } else if (["GRADUATE", "HOLD", "EXCLUDE"].includes(input.decision)) {
      nextClassId = null;
      nextStreamId = null;
    } else if (input.decision === "PROMOTE") {
      if (!nextClassId) {
        throw new BadRequestError(
          "Select a target class level when promoting a student",
        );
      }
      const [targetCls] = await db
        .select({ id: classLevels.id })
        .from(classLevels)
        .where(
          and(
            eq(classLevels.id, nextClassId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!targetCls) throw new NotFoundError("Target class level not found");

      if (nextStreamId) {
        const [streamCheck] = await db
          .select({ id: streams.id, classLevelId: streams.classLevelId })
          .from(streams)
          .where(
            and(eq(streams.id, nextStreamId), eq(streams.schoolId, schoolId)),
          )
          .limit(1);
        if (!streamCheck || streamCheck.classLevelId !== nextClassId) {
          const [firstStream] = await db
            .select({ id: streams.id })
            .from(streams)
            .where(
              and(
                eq(streams.classLevelId, nextClassId),
                eq(streams.schoolId, schoolId),
              ),
            )
            .orderBy(asc(streams.name))
            .limit(1);
          nextStreamId = firstStream?.id || null;
        }
      } else {
        const [firstStream] = await db
          .select({ id: streams.id })
          .from(streams)
          .where(
            and(
              eq(streams.classLevelId, nextClassId),
              eq(streams.schoolId, schoolId),
            ),
          )
          .orderBy(asc(streams.name))
          .limit(1);
        nextStreamId = firstStream?.id || null;
      }
    }

    const [updated] = await db
      .update(promotionRunItems)
      .set({
        decision: input.decision,
        toClassLevelId: nextClassId,
        toStreamId: nextStreamId,
        reason: input.reason,
        overriddenBy: actor.id,
        overriddenAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(promotionRunItems.id, itemId))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRunItem",
      entityId: itemId,
      metadata: {
        runId,
        studentId: item.row.studentId,
        fromDecision: item.row.decision,
        toDecision: input.decision,
        reason: input.reason,
      },
      ...auditContext,
    });
    return updated;
  }

  static async allocateRunStreams(
    schoolId,
    runId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [run] = await db
      .select()
      .from(promotionRuns)
      .where(
        and(eq(promotionRuns.id, runId), eq(promotionRuns.schoolId, schoolId)),
      )
      .limit(1);
    if (!run) throw new NotFoundError("Promotion run not found");
    if (run.status !== "DRAFT") {
      throw new ConflictError(
        "Streams can only be allocated while the run is in DRAFT status",
      );
    }

    const [items, streamRows] = await Promise.all([
      db
        .select({
          id: promotionRunItems.id,
          studentId: promotionRunItems.studentId,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          fromClassLevelId: promotionRunItems.fromClassLevelId,
          fromStreamId: promotionRunItems.fromStreamId,
          fromStreamName: streams.name,
          decision: promotionRunItems.decision,
          toClassLevelId: promotionRunItems.toClassLevelId,
          toStreamId: promotionRunItems.toStreamId,
        })
        .from(promotionRunItems)
        .innerJoin(students, eq(students.id, promotionRunItems.studentId))
        .innerJoin(streams, eq(streams.id, promotionRunItems.fromStreamId))
        .where(
          and(
            eq(promotionRunItems.runId, runId),
            eq(promotionRunItems.schoolId, schoolId),
          ),
        ),
      db
        .select()
        .from(streams)
        .where(eq(streams.schoolId, schoolId))
        .orderBy(asc(streams.name)),
    ]);

    const streamsByClassLevel = new Map();
    for (const s of streamRows) {
      if (!streamsByClassLevel.has(s.classLevelId)) {
        streamsByClassLevel.set(s.classLevelId, []);
      }
      streamsByClassLevel.get(s.classLevelId).push(s);
    }

    const manualMap = {};
    for (const entry of input.assignments || []) {
      manualMap[entry.itemId] = entry.toStreamId;
    }

    const allocated = allocateStreams({
      items: items.map((i) => ({
        ...i,
        studentName: fullNameOf(i),
      })),
      streamsByClassLevel,
      mode: input.mode,
      manualMap,
    });

    await db.transaction(async (tx) => {
      await tx
        .update(promotionRuns)
        .set({ streamMode: input.mode, updatedAt: new Date() })
        .where(eq(promotionRuns.id, runId));

      for (const entry of allocated) {
        await tx
          .update(promotionRunItems)
          .set({ toStreamId: entry.toStreamId, updatedAt: new Date() })
          .where(eq(promotionRunItems.id, entry.id));
      }
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRun",
      entityId: runId,
      metadata: { streamAllocationMode: input.mode },
      ...auditContext,
    });

    return this.getPromotionRunDetails(schoolId, runId, actor);
  }

  static async approvePromotionRun(
    schoolId,
    runId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [run] = await db
      .select()
      .from(promotionRuns)
      .where(
        and(eq(promotionRuns.id, runId), eq(promotionRuns.schoolId, schoolId)),
      )
      .limit(1);
    if (!run) throw new NotFoundError("Promotion run not found");
    if (run.status !== "DRAFT") {
      throw new ConflictError("Only DRAFT promotion runs can be approved");
    }

    assertTwoPersonRule(run.createdBy, actor.id, "promotion run");

    const missingStreams = await db
      .select({ id: promotionRunItems.id })
      .from(promotionRunItems)
      .where(
        and(
          eq(promotionRunItems.runId, runId),
          eq(promotionRunItems.schoolId, schoolId),
          inArray(promotionRunItems.decision, ["PROMOTE", "REPEAT"]),
          isNull(promotionRunItems.toStreamId),
        ),
      )
      .limit(1);
    if (missingStreams.length) {
      throw new ConflictError(
        "Assign target streams to all promoted and repeating students before approving this run",
      );
    }

    const [updated] = await db
      .update(promotionRuns)
      .set({
        status: "APPROVED",
        approvedBy: actor.id,
        approvedAt: new Date(),
        ...(input?.notes ? { notes: input.notes } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(promotionRuns.id, runId), eq(promotionRuns.status, "DRAFT")),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRun",
      entityId: runId,
      metadata: { action: "APPROVE" },
      ...auditContext,
    });

    return this.getPromotionRunDetails(schoolId, updated.id, actor);
  }

  static async executePromotionRun(
    schoolId,
    runId,
    actor,
    auditContext = {},
  ) {
    const db = getDatabase();
    const school = await getSchoolInfo(db, schoolId);

    const outcome = await db.transaction(async (tx) => {
      const [run] = await tx
        .select()
        .from(promotionRuns)
        .where(
          and(
            eq(promotionRuns.id, runId),
            eq(promotionRuns.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!run) throw new NotFoundError("Promotion run not found");

      if (run.status === "EXECUTED") {
        return { alreadyExecuted: true, run };
      }
      if (run.status !== "APPROVED") {
        throw new ConflictError(
          "Promotion run must be approved before execution",
        );
      }

      assertTwoPersonRule(run.createdBy, run.approvedBy, "promotion run");

      const items = await tx
        .select()
        .from(promotionRunItems)
        .where(
          and(
            eq(promotionRunItems.runId, runId),
            eq(promotionRunItems.schoolId, schoolId),
            eq(promotionRunItems.executed, false),
          ),
        );

      const now = new Date();
      const effectiveDate = todayIso();
      const certYear = now.getUTCFullYear();
      let certSeq = await nextCertificateSequence(tx, schoolId);
      const graduatedStudents = [];

      for (const item of items) {
        if (item.decision === "PROMOTE" || item.decision === "REPEAT") {
          if (!item.toStreamId) {
            throw new ConflictError(
              "All promoted/repeating students require a target stream",
            );
          }
          await tx
            .update(enrollments)
            .set({ status: "COMPLETED" })
            .where(
              and(
                eq(enrollments.id, item.fromEnrollmentId),
                eq(enrollments.schoolId, schoolId),
                eq(enrollments.status, "ACTIVE"),
              ),
            );

          const [createdEnr] = await tx
            .insert(enrollments)
            .values({
              id: randomUUID(),
              schoolId,
              studentId: item.studentId,
              streamId: item.toStreamId,
              academicYearId: run.toAcademicYearId,
              termId: run.toTermId,
              isRepeating: item.decision === "REPEAT",
              promotionRunId: run.id,
              status: "ACTIVE",
            })
            .returning();

          await tx
            .update(students)
            .set({ isRepeating: item.decision === "REPEAT" })
            .where(
              and(
                eq(students.id, item.studentId),
                eq(students.schoolId, schoolId),
              ),
            );

          await tx.insert(studentStatusChanges).values({
            id: randomUUID(),
            schoolId,
            studentId: item.studentId,
            type: item.decision === "REPEAT" ? "REPETITION" : "PROMOTION",
            fromStatus: "ACTIVE",
            toStatus: "ACTIVE",
            effectiveDate,
            academicYearId: run.toAcademicYearId,
            termId: run.toTermId,
            reason:
              item.reason ||
              (item.decision === "REPEAT"
                ? "Repeated academic year via batch run"
                : "Promoted via batch run"),
            approvedBy: run.approvedBy,
            createdBy: actor.id,
            metadata: {
              promotionRunId: run.id,
              fromEnrollmentId: item.fromEnrollmentId,
              toEnrollmentId: createdEnr.id,
              toClassLevelId: item.toClassLevelId,
              toStreamId: item.toStreamId,
            },
          });

          await tx
            .update(promotionRunItems)
            .set({
              createdEnrollmentId: createdEnr.id,
              executed: true,
              updatedAt: now,
            })
            .where(eq(promotionRunItems.id, item.id));
        } else if (item.decision === "GRADUATE") {
          const [student] = await tx
            .select()
            .from(students)
            .where(
              and(
                eq(students.id, item.studentId),
                eq(students.schoolId, schoolId),
              ),
            )
            .limit(1);
          if (student && student.lifecycleStatus === "ACTIVE") {
            const certificateNo = formatCertificateNo(
              school.schoolName,
              certYear,
              certSeq++,
            );
            const changeId = randomUUID();
            await tx.insert(studentStatusChanges).values({
              id: changeId,
              schoolId,
              studentId: item.studentId,
              type: "GRADUATION",
              fromStatus: student.lifecycleStatus,
              toStatus: "GRADUATED",
              effectiveDate,
              academicYearId: run.fromAcademicYearId,
              reason: item.reason || "Graduated via end-of-year promotion run",
              referenceNo: certificateNo,
              approvedBy: run.approvedBy,
              createdBy: actor.id,
              metadata: { promotionRunId: run.id },
            });

            await tx.insert(graduationRecords).values({
              id: randomUUID(),
              schoolId,
              studentId: item.studentId,
              academicYearId: run.fromAcademicYearId,
              classLevelId: item.fromClassLevelId,
              certificateNo,
              ceremonyDate: effectiveDate,
              finalResultsRef: item.averageScore
                ? `AVG ${item.averageScore}%`
                : null,
              statusChangeId: changeId,
              createdBy: actor.id,
            });

            await createExitClearanceInTx(
              tx,
              schoolId,
              item.studentId,
              actor.id,
              {
                statusChangeId: changeId,
                exitType: "GRADUATION",
              },
            );

            await tx
              .update(students)
              .set({
                lifecycleStatus: "GRADUATED",
                isActive: false,
                isRepeating: false,
                isSuspended: false,
              })
              .where(eq(students.id, item.studentId));

            await closeActiveStudentPlacementsAndClubs(
              tx,
              schoolId,
              item.studentId,
              "GRADUATED",
            );
            if (student.userId) {
              await revokeUserSessions(tx, [student.userId], true);
            }
            graduatedStudents.push({ student, certificateNo });
          }

          await tx
            .update(promotionRunItems)
            .set({ executed: true, updatedAt: now })
            .where(eq(promotionRunItems.id, item.id));
        } else {
          // HOLD or EXCLUDE
          await tx
            .update(promotionRunItems)
            .set({ executed: true, updatedAt: now })
            .where(eq(promotionRunItems.id, item.id));
        }
      }

      const [executedRun] = await tx
        .update(promotionRuns)
        .set({
          status: "EXECUTED",
          executedBy: actor.id,
          executedAt: now,
          updatedAt: now,
        })
        .where(eq(promotionRuns.id, runId))
        .returning();

      return { alreadyExecuted: false, run: executedRun, graduatedStudents };
    });

    if (!outcome.alreadyExecuted) {
      for (const grad of outcome.graduatedStudents || []) {
        await notifyStudentGuardians(db, schoolId, grad.student, {
          eventType: "GRADUATION",
          effectiveDate: todayIso(),
          referenceNo: grad.certificateNo,
          summary: `Certificate No: ${grad.certificateNo}`,
        });
      }

      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "PromotionRun",
        entityId: runId,
        metadata: { action: "EXECUTE" },
        ...auditContext,
      });
    }

    return {
      alreadyExecuted: outcome.alreadyExecuted,
      run: await this.getPromotionRunDetails(schoolId, runId, actor),
    };
  }

  static async rollbackPromotionRun(
    schoolId,
    runId,
    actor,
    { reason },
    auditContext = {},
  ) {
    const db = getDatabase();
    const settings = await getOrCreateSettings(db, schoolId);

    await db.transaction(async (tx) => {
      const [run] = await tx
        .select()
        .from(promotionRuns)
        .where(
          and(
            eq(promotionRuns.id, runId),
            eq(promotionRuns.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!run) throw new NotFoundError("Promotion run not found");

      const items = await tx
        .select()
        .from(promotionRunItems)
        .where(
          and(
            eq(promotionRunItems.runId, runId),
            eq(promotionRunItems.schoolId, schoolId),
          ),
        );

      const createdIds = items
        .map((i) => i.createdEnrollmentId)
        .filter(Boolean);

      const [hasInv, hasAtt] = createdIds.length
        ? await Promise.all([
            tx
              .select({ total: count() })
              .from(invoices)
              .where(
                and(
                  eq(invoices.schoolId, schoolId),
                  inArray(invoices.enrollmentId, createdIds),
                ),
              )
              .then((r) => Number(r[0]?.total || 0) > 0),
            tx
              .select({ total: count() })
              .from(attendance)
              .where(
                and(
                  eq(attendance.schoolId, schoolId),
                  inArray(attendance.enrollmentId, createdIds),
                ),
              )
              .then((r) => Number(r[0]?.total || 0) > 0),
          ])
        : [false, false];

      const eligibility = canRollbackPromotionRun({
        run,
        rollbackWindowHours: settings.promotionRollbackWindowHours,
        hasDownstreamInvoices: hasInv,
        hasDownstreamAttendance: hasAtt,
      });
      if (!eligibility.allowed) {
        throw new ConflictError(eligibility.reason);
      }

      const effectiveDate = todayIso();
      for (const item of items) {
        if (item.createdEnrollmentId) {
          await tx
            .delete(enrollments)
            .where(
              and(
                eq(enrollments.id, item.createdEnrollmentId),
                eq(enrollments.schoolId, schoolId),
              ),
            );
          await tx
            .update(enrollments)
            .set({ status: "ACTIVE" })
            .where(
              and(
                eq(enrollments.id, item.fromEnrollmentId),
                eq(enrollments.schoolId, schoolId),
              ),
            );
          await tx
            .update(students)
            .set({ isRepeating: false })
            .where(
              and(
                eq(students.id, item.studentId),
                eq(students.schoolId, schoolId),
              ),
            );
          await tx.insert(studentStatusChanges).values({
            id: randomUUID(),
            schoolId,
            studentId: item.studentId,
            type: "REVERSAL",
            fromStatus: "ACTIVE",
            toStatus: "ACTIVE",
            effectiveDate,
            reason: `Promotion run rollback: ${reason}`,
            approvedBy: actor.id,
            createdBy: actor.id,
            metadata: { promotionRunId: runId, itemId: item.id },
          });
        } else if (item.decision === "GRADUATE") {
          const [student] = await tx
            .select()
            .from(students)
            .where(eq(students.id, item.studentId))
            .limit(1);
          if (student?.lifecycleStatus === "GRADUATED") {
            await tx
              .update(students)
              .set({
                lifecycleStatus: "ACTIVE",
                isActive: true,
                isRepeating: false,
              })
              .where(eq(students.id, item.studentId));
            await tx
              .update(enrollments)
              .set({ status: "ACTIVE" })
              .where(eq(enrollments.id, item.fromEnrollmentId));
            await tx
              .delete(graduationRecords)
              .where(
                and(
                  eq(graduationRecords.schoolId, schoolId),
                  eq(graduationRecords.studentId, item.studentId),
                  eq(graduationRecords.academicYearId, run.fromAcademicYearId),
                ),
              );
            if (student.userId) {
              await tx
                .update(users)
                .set({ isActive: true })
                .where(eq(users.id, student.userId));
            }
            await tx.insert(studentStatusChanges).values({
              id: randomUUID(),
              schoolId,
              studentId: item.studentId,
              type: "REVERSAL",
              fromStatus: "GRADUATED",
              toStatus: "ACTIVE",
              effectiveDate,
              reason: `Promotion run graduation rollback: ${reason}`,
              approvedBy: actor.id,
              createdBy: actor.id,
              metadata: { promotionRunId: runId, itemId: item.id },
            });
          }
        }
      }

      await tx
        .update(promotionRuns)
        .set({
          status: "ROLLED_BACK",
          rolledBackBy: actor.id,
          rolledBackAt: new Date(),
          rollbackReason: reason,
          updatedAt: new Date(),
        })
        .where(eq(promotionRuns.id, runId));
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PromotionRun",
      entityId: runId,
      metadata: { action: "ROLLBACK", reason },
      ...auditContext,
    });

    return this.getPromotionRunDetails(schoolId, runId, actor);
  }

  static async getStudentStatusHistory(schoolId, studentId, actor) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);
    const student = await findStudentScoped(db, schoolId, studentId, actor);

    const [
      changes,
      suspensionRows,
      transferOutRows,
      transferInRows,
      clearanceRows,
      gradRows,
      feeBalance,
      activeLoans,
    ] = await Promise.all([
      db
        .select({
          id: studentStatusChanges.id,
          type: studentStatusChanges.type,
          fromStatus: studentStatusChanges.fromStatus,
          toStatus: studentStatusChanges.toStatus,
          effectiveDate: studentStatusChanges.effectiveDate,
          termId: studentStatusChanges.termId,
          academicYearId: studentStatusChanges.academicYearId,
          reason: studentStatusChanges.reason,
          referenceNo: studentStatusChanges.referenceNo,
          approvedBy: studentStatusChanges.approvedBy,
          documentUrl: studentStatusChanges.documentUrl,
          metadata: studentStatusChanges.metadata,
          createdBy: studentStatusChanges.createdBy,
          createdAt: studentStatusChanges.createdAt,
          createdByName: users.fullName,
        })
        .from(studentStatusChanges)
        .leftJoin(users, eq(users.id, studentStatusChanges.createdBy))
        .where(
          and(
            eq(studentStatusChanges.schoolId, schoolId),
            eq(studentStatusChanges.studentId, studentId),
          ),
        )
        .orderBy(desc(studentStatusChanges.createdAt)),
      db
        .select()
        .from(suspensions)
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            eq(suspensions.studentId, studentId),
          ),
        )
        .orderBy(desc(suspensions.createdAt)),
      db
        .select()
        .from(transfersOut)
        .where(
          and(
            eq(transfersOut.schoolId, schoolId),
            eq(transfersOut.studentId, studentId),
          ),
        )
        .orderBy(desc(transfersOut.createdAt)),
      db
        .select()
        .from(transfersIn)
        .where(
          and(
            eq(transfersIn.schoolId, schoolId),
            eq(transfersIn.studentId, studentId),
          ),
        )
        .orderBy(desc(transfersIn.createdAt)),
      db
        .select()
        .from(exitClearances)
        .where(
          and(
            eq(exitClearances.schoolId, schoolId),
            eq(exitClearances.studentId, studentId),
          ),
        )
        .orderBy(desc(exitClearances.createdAt)),
      db
        .select()
        .from(graduationRecords)
        .where(
          and(
            eq(graduationRecords.schoolId, schoolId),
            eq(graduationRecords.studentId, studentId),
          ),
        )
        .orderBy(desc(graduationRecords.issuedAt)),
      getStudentFeeBalance(db, schoolId, studentId),
      getStudentActiveLibraryLoanCount(db, schoolId, studentId),
    ]);

    const clearanceIds = clearanceRows.map((c) => c.id);
    const clearanceItems = clearanceIds.length
      ? await db
          .select()
          .from(exitClearanceItems)
          .where(
            and(
              eq(exitClearanceItems.schoolId, schoolId),
              inArray(exitClearanceItems.clearanceId, clearanceIds),
            ),
          )
      : [];

    const itemsByClearance = new Map();
    for (const item of clearanceItems) {
      if (!itemsByClearance.has(item.clearanceId))
        itemsByClearance.set(item.clearanceId, []);
      itemsByClearance.get(item.clearanceId).push(item);
    }

    const [school, curriculumMap] = await Promise.all([
      getSchoolInfo(db, schoolId),
      getStudentCurriculumContextMap(db, schoolId, [studentId]),
    ]);
    const curriculumCtx = curriculumMap.get(studentId) || {};
    const gradClassIds = gradRows.map((g) => g.classLevelId).filter(Boolean);
    const gradClassRows = gradClassIds.length
      ? await db
          .select({
            id: classLevels.id,
            name: classLevels.name,
            curriculum: classLevels.curriculum,
          })
          .from(classLevels)
          .where(inArray(classLevels.id, gradClassIds))
      : [];
    const gradClassMap = new Map(gradClassRows.map((c) => [c.id, c]));

    return {
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        fullName: fullNameOf(student),
        dateOfBirth: student.dateOfBirth || null,
        gender: student.gender || null,
        admissionDate: student.admissionDate || null,
        className: curriculumCtx.className || null,
        curriculum: curriculumCtx.curriculum || "KCSE",
        subjectsStudied: curriculumCtx.subjectsStudied || [],
        cocurricularSummary: curriculumCtx.cocurricularSummary || null,
        lifecycleStatus: student.lifecycleStatus,
        isRepeating: student.isRepeating,
        isActive: student.isActive,
        isSuspended: student.isSuspended,
        suspensionReason: student.suspensionReason,
        feeBalance,
        activeLibraryLoans: activeLoans,
      },
      history: changes,
      suspensions: suspensionRows,
      activeSuspension:
        suspensionRows.find((s) => !s.reinstatedAt) || null,
      transfersOut: transferOutRows.map((t) => ({
        ...t,
        ...attachDocumentVerification("transfer-out", {
          recordId: t.id,
          referenceNo: t.transferLetterNo,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      transfersIn: transferInRows.map((t) => ({
        ...t,
        ...attachDocumentVerification("transfer-in", {
          recordId: t.id,
          referenceNo: `TI-${t.previousAdmissionNo || t.id.slice(0, 8).toUpperCase()}`,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      clearances: clearanceRows.map((c) => ({
        ...c,
        items: itemsByClearance.get(c.id) || [],
        ...attachDocumentVerification("exit-clearance", {
          recordId: c.id,
          referenceNo: `CLR-${student.admissionNo}`,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      graduations: gradRows.map((g, idx) => {
        const cls = g.classLevelId ? gradClassMap.get(g.classLevelId) : null;
        const curriculumCode = cls?.curriculum || curriculumCtx.curriculum || "KCSE";
        const profile = getCurriculumLeavingProfile(curriculumCode);
        const leavingCertificateNo = deriveLeavingCertificateNo(
          g.certificateNo,
          school.schoolName,
          g.ceremonyDate ? Number(String(g.ceremonyDate).slice(0, 4)) : null,
          idx + 1,
        );
        const gradVerify = attachDocumentVerification("graduation-certificate", {
          recordId: g.id,
          referenceNo: g.certificateNo,
          schoolId,
          schoolCode: school.schoolCode,
        });
        const leavingVerify = attachDocumentVerification("leaving-certificate", {
          recordId: g.id,
          referenceNo: leavingCertificateNo,
          schoolId,
          schoolCode: school.schoolCode,
        });
        return {
          ...g,
          className: cls?.name || curriculumCtx.className || null,
          curriculum: curriculumCode,
          dateOfBirth: student.dateOfBirth || null,
          gender: student.gender || null,
          admissionDate: student.admissionDate || null,
          completionDate: g.ceremonyDate,
          leavingCertificateNo,
          ...gradVerify,
          leavingVerificationCode: leavingVerify.verificationCode,
          leavingVerificationSig: leavingVerify.verificationSig,
          subjectsStudied: curriculumCtx.subjectsStudied?.length
            ? curriculumCtx.subjectsStudied
            : profile.defaultSubjects,
          cocurricularSummary: curriculumCtx.cocurricularSummary || null,
        };
      }),
    };
  }

  static async suspendStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "SUSPENDED");

    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const changeId = randomUUID();
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: changeId,
          schoolId,
          studentId,
          type: "SUSPENSION",
          fromStatus: existing.lifecycleStatus,
          toStatus: "SUSPENDED",
          effectiveDate: input.startDate,
          reason: input.reason,
          referenceNo: input.referenceNo ?? null,
          documentUrl: input.documentUrl ?? null,
          approvedBy: actor.id,
          createdBy: actor.id,
          metadata: {
            startDate: input.startDate,
            endDate: input.endDate,
            autoReinstate: input.autoReinstate,
            conditions: input.conditions || null,
          },
        })
        .returning();

      const [suspension] = await tx
        .insert(suspensions)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          statusChangeId: changeId,
          startDate: input.startDate,
          endDate: input.endDate,
          conditions: input.conditions ?? null,
          autoReinstate: input.autoReinstate,
        })
        .returning();

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "SUSPENDED",
          isActive: true,
          isSuspended: true,
          suspensionReason: input.reason,
          suspendedAt: now,
          suspendedBy: actor.id,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      const linkedParentUsers = await tx
        .select({ id: users.id })
        .from(parentStudents)
        .innerJoin(parents, eq(parentStudents.parentId, parents.id))
        .innerJoin(
          users,
          and(eq(users.id, parents.userId), eq(users.role, "PARENT")),
        )
        .where(
          and(
            eq(parentStudents.studentId, studentId),
            eq(parents.schoolId, schoolId),
          ),
        );
      await revokeUserSessions(
        tx,
        [existing.userId, ...linkedParentUsers.map((u) => u.id)],
        false,
      );

      return { student: updatedStudent, statusChange, suspension };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "SUSPENSION",
      effectiveDate: input.startDate,
      referenceNo: input.referenceNo,
      summary: `${input.reason} (Ends ${input.endDate})`,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "SUSPENSION",
        fromStatus: existing.lifecycleStatus,
        toStatus: "SUSPENDED",
        startDate: input.startDate,
        endDate: input.endDate,
        reason: input.reason,
      },
      ...auditContext,
    });

    return result;
  }

  static async reinstateStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "ACTIVE");
    if (existing.lifecycleStatus !== "SUSPENDED") {
      throw new ConflictError("Only suspended students can be reinstated");
    }

    const effectiveDate = input.effectiveDate || todayIso();
    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          type: "REINSTATEMENT",
          fromStatus: "SUSPENDED",
          toStatus: "ACTIVE",
          effectiveDate,
          reason: input.reason,
          referenceNo: input.referenceNo ?? null,
          approvedBy: actor.id,
          createdBy: actor.id,
        })
        .returning();

      await tx
        .update(suspensions)
        .set({
          reinstatedAt: now,
          reinstatedBy: actor.id,
          reinstateReason: input.reason,
        })
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            eq(suspensions.studentId, studentId),
            isNull(suspensions.reinstatedAt),
          ),
        );

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "ACTIVE",
          isActive: true,
          isSuspended: false,
          suspensionReason: null,
          suspendedAt: null,
          suspendedBy: null,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      return { student: updatedStudent, statusChange };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "REINSTATEMENT",
      effectiveDate,
      referenceNo: input.referenceNo,
      summary: input.reason,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "REINSTATEMENT",
        fromStatus: "SUSPENDED",
        toStatus: "ACTIVE",
        reason: input.reason,
      },
      ...auditContext,
    });
    return result;
  }

  static async withdrawStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "WITHDRAWN");

    const result = await db.transaction(async (tx) => {
      const changeId = randomUUID();
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: changeId,
          schoolId,
          studentId,
          type: "WITHDRAWAL",
          fromStatus: existing.lifecycleStatus,
          toStatus: "WITHDRAWN",
          effectiveDate: input.effectiveDate,
          reason: input.reason,
          referenceNo: input.referenceNo ?? null,
          documentUrl: input.documentUrl ?? null,
          approvedBy: actor.id,
          createdBy: actor.id,
        })
        .returning();

      const clearance = input.createClearance
        ? await createExitClearanceInTx(tx, schoolId, studentId, actor.id, {
            statusChangeId: changeId,
            exitType: "WITHDRAWAL",
          })
        : null;

      await tx
        .update(suspensions)
        .set({
          reinstatedAt: new Date(),
          reinstatedBy: actor.id,
          reinstateReason: "Student withdrawn",
        })
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            eq(suspensions.studentId, studentId),
            isNull(suspensions.reinstatedAt),
          ),
        );

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "WITHDRAWN",
          isActive: false,
          isRepeating: false,
          isSuspended: false,
          suspensionReason: null,
          suspendedAt: null,
          suspendedBy: null,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      await closeActiveStudentPlacementsAndClubs(
        tx,
        schoolId,
        studentId,
        "WITHDRAWN",
      );
      if (existing.userId) {
        await revokeUserSessions(tx, [existing.userId], true);
      }
      return { student: updatedStudent, statusChange, clearance };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "WITHDRAWAL",
      effectiveDate: input.effectiveDate,
      referenceNo: input.referenceNo,
      summary: input.reason,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "WITHDRAWAL",
        fromStatus: existing.lifecycleStatus,
        toStatus: "WITHDRAWN",
        reason: input.reason,
      },
      ...auditContext,
    });
    return result;
  }

  static async expelStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "EXPELLED");

    if (!input.approvedBy) {
      throw new BadRequestError(
        "Expulsion requires selecting a second co-approving administrator",
      );
    }
    assertTwoPersonRule(actor.id, input.approvedBy, "expulsion");

    const [approver] = await db
      .select({ id: users.id, role: users.role, isActive: users.isActive })
      .from(users)
      .where(
        and(
          eq(users.id, input.approvedBy),
          eq(users.schoolId, schoolId),
          eq(users.isActive, true),
        ),
      )
      .limit(1);
    if (
      !approver ||
      !["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(approver.role)
    ) {
      throw new ForbiddenError(
        "The selected co-approver must be an active administrator or manager in this school",
      );
    }

    const result = await db.transaction(async (tx) => {
      const changeId = randomUUID();
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: changeId,
          schoolId,
          studentId,
          type: "EXPULSION",
          fromStatus: existing.lifecycleStatus,
          toStatus: "EXPELLED",
          effectiveDate: input.effectiveDate,
          reason: input.reason,
          referenceNo: input.referenceNo,
          documentUrl: input.documentUrl ?? null,
          approvedBy: input.approvedBy,
          createdBy: actor.id,
        })
        .returning();

      const clearance = input.createClearance
        ? await createExitClearanceInTx(tx, schoolId, studentId, actor.id, {
            statusChangeId: changeId,
            exitType: "EXPULSION",
          })
        : null;

      await tx
        .update(suspensions)
        .set({
          reinstatedAt: new Date(),
          reinstatedBy: actor.id,
          reinstateReason: "Superseded by expulsion",
        })
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            eq(suspensions.studentId, studentId),
            isNull(suspensions.reinstatedAt),
          ),
        );

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "EXPELLED",
          isActive: false,
          isRepeating: false,
          isSuspended: false,
          suspensionReason: null,
          suspendedAt: null,
          suspendedBy: null,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      await closeActiveStudentPlacementsAndClubs(
        tx,
        schoolId,
        studentId,
        "WITHDRAWN",
      );
      if (existing.userId) {
        await revokeUserSessions(tx, [existing.userId], true);
      }
      return { student: updatedStudent, statusChange, clearance };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "EXPULSION",
      effectiveDate: input.effectiveDate,
      referenceNo: input.referenceNo,
      summary: input.reason,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "EXPULSION",
        referenceNo: input.referenceNo,
        approvedBy: input.approvedBy,
        reason: input.reason,
      },
      ...auditContext,
    });
    return result;
  }

  static async listTransfersOut(
    schoolId,
    actor,
    { status, search, page, pageSize },
  ) {
    const db = getDatabase();
    const filters = [eq(transfersOut.schoolId, schoolId)];
    if (actor?.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    }
    if (status && status !== "all") {
      filters.push(eq(transfersOut.status, status));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      filters.push(
        or(
          ilike(fullName, term),
          ilike(students.admissionNo, term),
          ilike(transfersOut.destinationSchool, term),
          ilike(transfersOut.transferLetterNo, term),
        ),
      );
    }
    const where = and(...filters);
    const [totalRow] = await db
      .select({ total: count() })
      .from(transfersOut)
      .innerJoin(students, eq(students.id, transfersOut.studentId))
      .where(where);

    const rows = await db
      .select({
        transfer: transfersOut,
        admissionNo: students.admissionNo,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        lifecycleStatus: students.lifecycleStatus,
      })
      .from(transfersOut)
      .innerJoin(students, eq(students.id, transfersOut.studentId))
      .where(where)
      .orderBy(desc(transfersOut.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const ids = rows.map((r) => r.transfer.id);
    const clearances = ids.length
      ? await db
          .select()
          .from(exitClearances)
          .where(
            and(
              eq(exitClearances.schoolId, schoolId),
              inArray(exitClearances.transferOutId, ids),
            ),
          )
      : [];
    const clearanceIds = clearances.map((c) => c.id);
    const clearanceItems = clearanceIds.length
      ? await db
          .select()
          .from(exitClearanceItems)
          .where(
            and(
              eq(exitClearanceItems.schoolId, schoolId),
              inArray(exitClearanceItems.clearanceId, clearanceIds),
            ),
          )
      : [];
    const itemsByClearanceId = new Map();
    for (const item of clearanceItems) {
      if (!itemsByClearanceId.has(item.clearanceId)) {
        itemsByClearanceId.set(item.clearanceId, []);
      }
      itemsByClearanceId.get(item.clearanceId).push(item);
    }
    const clearanceMap = new Map(
      clearances.map((c) => [
        c.transferOutId,
        { ...c, items: itemsByClearanceId.get(c.id) || [] },
      ]),
    );

    const school = await getSchoolInfo(db, schoolId);
    const total = Number(totalRow?.total || 0);
    return {
      items: rows.map((r) => ({
        ...r.transfer,
        admissionNo: r.admissionNo,
        studentName: fullNameOf(r),
        lifecycleStatus: r.lifecycleStatus,
        clearance: clearanceMap.get(r.transfer.id) || null,
        ...attachDocumentVerification("transfer-out", {
          recordId: r.transfer.id,
          referenceNo: r.transfer.transferLetterNo,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async startTransferOut(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "TRANSFERRED_OUT");

    const [openRequest] = await db
      .select({ id: transfersOut.id })
      .from(transfersOut)
      .where(
        and(
          eq(transfersOut.schoolId, schoolId),
          eq(transfersOut.studentId, studentId),
          inArray(transfersOut.status, ["REQUESTED", "APPROVED"]),
        ),
      )
      .limit(1);
    if (openRequest) {
      throw new ConflictError(
        "A transfer-out request is already in progress for this student",
      );
    }

    const result = await db.transaction(async (tx) => {
      const transferId = randomUUID();
      const [transfer] = await tx
        .insert(transfersOut)
        .values({
          id: transferId,
          schoolId,
          studentId,
          destinationSchool: input.destinationSchool,
          reason: input.reason,
          effectiveDate: input.effectiveDate,
          status: "REQUESTED",
          requestedBy: actor.id,
        })
        .returning();

      const clearance = await createExitClearanceInTx(
        tx,
        schoolId,
        studentId,
        actor.id,
        {
          transferOutId: transferId,
          exitType: "TRANSFER_OUT",
        },
      );
      return { transfer, clearance };
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransferOut",
      entityId: result.transfer.id,
      metadata: {
        studentId,
        destinationSchool: input.destinationSchool,
        effectiveDate: input.effectiveDate,
      },
      ...auditContext,
    });
    return result;
  }

  static async approveTransferOut(
    schoolId,
    studentId,
    actor,
    auditContext = {},
  ) {
    const db = getDatabase();
    await findStudentScoped(db, schoolId, studentId, actor);

    const [transfer] = await db
      .select()
      .from(transfersOut)
      .where(
        and(
          eq(transfersOut.schoolId, schoolId),
          eq(transfersOut.studentId, studentId),
          eq(transfersOut.status, "REQUESTED"),
        ),
      )
      .orderBy(desc(transfersOut.createdAt))
      .limit(1);
    if (!transfer) {
      throw new NotFoundError(
        "No pending transfer-out request found for this student",
      );
    }

    const [clearance] = await db
      .select()
      .from(exitClearances)
      .where(
        and(
          eq(exitClearances.schoolId, schoolId),
          eq(exitClearances.transferOutId, transfer.id),
        ),
      )
      .limit(1);
    if (
      clearance &&
      !["CLEARED", "WAIVED"].includes(clearance.status)
    ) {
      throw new ConflictError(
        "Exit clearance must be CLEARED or WAIVED before approving this transfer out",
      );
    }

    const [updated] = await db
      .update(transfersOut)
      .set({
        status: "APPROVED",
        approvedBy: actor.id,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(transfersOut.id, transfer.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransferOut",
      entityId: updated.id,
      metadata: { action: "APPROVE", studentId },
      ...auditContext,
    });
    return updated;
  }

  static async completeTransferOut(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const school = await getSchoolInfo(db, schoolId);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "TRANSFERRED_OUT");

    const result = await db.transaction(async (tx) => {
      const [transfer] = await tx
        .select()
        .from(transfersOut)
        .where(
          and(
            eq(transfersOut.schoolId, schoolId),
            eq(transfersOut.studentId, studentId),
            input.transferOutId
              ? eq(transfersOut.id, input.transferOutId)
              : inArray(transfersOut.status, ["REQUESTED", "APPROVED"]),
          ),
        )
        .orderBy(desc(transfersOut.createdAt))
        .limit(1);
      if (!transfer) {
        throw new NotFoundError(
          "No active transfer-out request found for this student",
        );
      }
      if (transfer.status === "COMPLETED") {
        throw new ConflictError("This transfer out has already been completed");
      }
      if (transfer.status !== "APPROVED") {
        throw new ConflictError(
          "An administrator must approve the transfer out after clearance before completion",
        );
      }

      const [clearance] = await tx
        .select()
        .from(exitClearances)
        .where(
          and(
            eq(exitClearances.schoolId, schoolId),
            eq(exitClearances.transferOutId, transfer.id),
          ),
        )
        .limit(1);
      if (
        clearance &&
        !["CLEARED", "WAIVED"].includes(clearance.status)
      ) {
        throw new ConflictError(
          "Exit clearance must be CLEARED or WAIVED before completing transfer out",
        );
      }

      const now = new Date();
      const effectiveDate = input.effectiveDate || transfer.effectiveDate;
      const letterNo =
        input.transferLetterNo ||
        formatTransferLetterNo(
          school.schoolName,
          now.getUTCFullYear(),
          await nextTransferLetterSequence(tx, schoolId),
        );

      const changeId = randomUUID();
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: changeId,
          schoolId,
          studentId,
          type: "TRANSFER_OUT",
          fromStatus: existing.lifecycleStatus,
          toStatus: "TRANSFERRED_OUT",
          effectiveDate,
          reason: transfer.reason,
          referenceNo: letterNo,
          documentUrl: input.documentUrl ?? null,
          approvedBy: transfer.approvedBy || actor.id,
          createdBy: actor.id,
          metadata: {
            transferOutId: transfer.id,
            destinationSchool: transfer.destinationSchool,
            documentsReleased: input.documentsReleased,
          },
        })
        .returning();

      const [updatedTransfer] = await tx
        .update(transfersOut)
        .set({
          status: "COMPLETED",
          statusChangeId: changeId,
          transferLetterNo: letterNo,
          issuedAt: now,
          documentsReleased: input.documentsReleased,
          documentsReleasedAt: input.documentsReleased ? now : null,
          effectiveDate,
          updatedAt: now,
        })
        .where(eq(transfersOut.id, transfer.id))
        .returning();

      if (clearance) {
        await tx
          .update(exitClearances)
          .set({ statusChangeId: changeId, updatedAt: now })
          .where(eq(exitClearances.id, clearance.id));
      }

      await tx
        .update(suspensions)
        .set({
          reinstatedAt: now,
          reinstatedBy: actor.id,
          reinstateReason: "Student transferred out",
        })
        .where(
          and(
            eq(suspensions.schoolId, schoolId),
            eq(suspensions.studentId, studentId),
            isNull(suspensions.reinstatedAt),
          ),
        );

      // Unpaid invoices remain untouched on the books per accounting rules
      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "TRANSFERRED_OUT",
          isActive: false,
          isRepeating: false,
          isSuspended: false,
          suspensionReason: null,
          suspendedAt: null,
          suspendedBy: null,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      await closeActiveStudentPlacementsAndClubs(
        tx,
        schoolId,
        studentId,
        "TRANSFERRED",
      );
      if (existing.userId) {
        await revokeUserSessions(tx, [existing.userId], true);
      }

      return {
        student: updatedStudent,
        transfer: updatedTransfer,
        statusChange,
      };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "TRANSFER_OUT",
      effectiveDate: result.transfer.effectiveDate,
      referenceNo: result.transfer.transferLetterNo,
      summary: `Transferred to ${result.transfer.destinationSchool}`,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransferOut",
      entityId: result.transfer.id,
      metadata: {
        action: "COMPLETE",
        studentId,
        transferLetterNo: result.transfer.transferLetterNo,
      },
      ...auditContext,
    });
    return result;
  }

  static async listExitClearances(
    schoolId,
    actor,
    { status, search, page, pageSize },
  ) {
    const db = getDatabase();
    const filters = [eq(exitClearances.schoolId, schoolId)];
    if (actor?.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    }
    if (status && status !== "all") {
      filters.push(eq(exitClearances.status, status));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      filters.push(
        or(ilike(fullName, term), ilike(students.admissionNo, term)),
      );
    }
    const where = and(...filters);
    const [totalRow] = await db
      .select({ total: count() })
      .from(exitClearances)
      .innerJoin(students, eq(students.id, exitClearances.studentId))
      .where(where);

    const rows = await db
      .select({
        clearance: exitClearances,
        admissionNo: students.admissionNo,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        lifecycleStatus: students.lifecycleStatus,
      })
      .from(exitClearances)
      .innerJoin(students, eq(students.id, exitClearances.studentId))
      .where(where)
      .orderBy(desc(exitClearances.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const cIds = rows.map((r) => r.clearance.id);
    const items = cIds.length
      ? await db
          .select()
          .from(exitClearanceItems)
          .where(
            and(
              eq(exitClearanceItems.schoolId, schoolId),
              inArray(exitClearanceItems.clearanceId, cIds),
            ),
          )
      : [];
    const itemsMap = new Map();
    for (const item of items) {
      if (!itemsMap.has(item.clearanceId)) itemsMap.set(item.clearanceId, []);
      itemsMap.get(item.clearanceId).push(item);
    }

    const school = await getSchoolInfo(db, schoolId);
    const total = Number(totalRow?.total || 0);
    return {
      items: rows.map((r) => ({
        ...r.clearance,
        admissionNo: r.admissionNo,
        studentName: fullNameOf(r),
        lifecycleStatus: r.lifecycleStatus,
        items: itemsMap.get(r.clearance.id) || [],
        ...attachDocumentVerification("exit-clearance", {
          recordId: r.clearance.id,
          referenceNo: `CLR-${r.admissionNo}`,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async updateExitClearanceItem(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    await findStudentScoped(db, schoolId, studentId, actor);

    if (input.department === "FEES") {
      if (!userHasPermission(actor, "transitions:clearance_fees")) {
        throw new ForbiddenError(
          "Only Bursars or School Administrators can clear the FEES department",
        );
      }
    } else if (
      !userHasPermission(actor, "transitions:clearance_departments") &&
      !userHasPermission(actor, "transitions:update")
    ) {
      throw new ForbiddenError(
        "You do not have permission to update exit clearance items",
      );
    }

    const updated = await db.transaction(async (tx) => {
      const [clearance] = await tx
        .select()
        .from(exitClearances)
        .where(
          and(
            eq(exitClearances.schoolId, schoolId),
            eq(exitClearances.studentId, studentId),
          ),
        )
        .orderBy(desc(exitClearances.createdAt))
        .limit(1);
      if (!clearance) {
        throw new NotFoundError("No exit clearance record found for student");
      }
      if (clearance.status === "WAIVED") {
        throw new ConflictError("This exit clearance has already been waived");
      }

      const [item] = await tx
        .update(exitClearanceItems)
        .set({
          isCleared: input.isCleared,
          clearedBy: input.isCleared ? actor.id : null,
          clearedAt: input.isCleared ? new Date() : null,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        })
        .where(
          and(
            eq(exitClearanceItems.clearanceId, clearance.id),
            eq(exitClearanceItems.schoolId, schoolId),
            eq(exitClearanceItems.department, input.department),
          ),
        )
        .returning();
      if (!item) throw new NotFoundError("Clearance department item not found");

      const recomputed = await recomputeClearanceStatus(
        tx,
        schoolId,
        clearance.id,
      );
      return { clearance: recomputed, item };
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "ExitClearance",
      entityId: updated.clearance.id,
      metadata: {
        studentId,
        department: input.department,
        isCleared: input.isCleared,
      },
      ...auditContext,
    });
    return updated;
  }

  static async waiveExitClearance(
    schoolId,
    studentId,
    actor,
    { reason },
    auditContext = {},
  ) {
    const db = getDatabase();
    await findStudentScoped(db, schoolId, studentId, actor);

    const [clearance] = await db
      .select()
      .from(exitClearances)
      .where(
        and(
          eq(exitClearances.schoolId, schoolId),
          eq(exitClearances.studentId, studentId),
        ),
      )
      .orderBy(desc(exitClearances.createdAt))
      .limit(1);
    if (!clearance) {
      throw new NotFoundError("No exit clearance record found for student");
    }

    const [updated] = await db
      .update(exitClearances)
      .set({
        status: "WAIVED",
        waiveReason: reason,
        waivedBy: actor.id,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(exitClearances.id, clearance.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "ExitClearance",
      entityId: updated.id,
      metadata: { action: "WAIVE", studentId, reason },
      ...auditContext,
    });
    return updated;
  }

  static async listGraduations(
    schoolId,
    actor,
    { academicYearId, search, page, pageSize },
  ) {
    const db = getDatabase();
    const filters = [eq(graduationRecords.schoolId, schoolId)];
    if (actor?.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    }
    if (academicYearId) {
      filters.push(eq(graduationRecords.academicYearId, academicYearId));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      filters.push(
        or(
          ilike(fullName, term),
          ilike(students.admissionNo, term),
          ilike(graduationRecords.certificateNo, term),
        ),
      );
    }
    const where = and(...filters);
    const [totalRow] = await db
      .select({ total: count() })
      .from(graduationRecords)
      .innerJoin(students, eq(students.id, graduationRecords.studentId))
      .where(where);

    const rows = await db
      .select({
        record: graduationRecords,
        admissionNo: students.admissionNo,
        firstName: students.firstName,
        middleName: students.middleName,
        lastName: students.lastName,
        dateOfBirth: students.dateOfBirth,
        gender: students.gender,
        admissionDate: students.admissionDate,
        lifecycleStatus: students.lifecycleStatus,
        academicYearName: academicYears.name,
        className: classLevels.name,
        curriculum: classLevels.curriculum,
      })
      .from(graduationRecords)
      .innerJoin(students, eq(students.id, graduationRecords.studentId))
      .innerJoin(
        academicYears,
        eq(academicYears.id, graduationRecords.academicYearId),
      )
      .leftJoin(
        classLevels,
        eq(classLevels.id, graduationRecords.classLevelId),
      )
      .where(where)
      .orderBy(desc(graduationRecords.issuedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [school, curriculumMap] = await Promise.all([
      getSchoolInfo(db, schoolId),
      getStudentCurriculumContextMap(
        db,
        schoolId,
        rows.map((r) => r.record.studentId),
      ),
    ]);

    const total = Number(totalRow?.total || 0);
    return {
      items: rows.map((r, idx) => {
        const ctx = curriculumMap.get(r.record.studentId) || {};
        const curriculumCode = r.curriculum || ctx.curriculum || "KCSE";
        const profile = getCurriculumLeavingProfile(curriculumCode);
        const leavingCertificateNo = deriveLeavingCertificateNo(
          r.record.certificateNo,
          school.schoolName,
          r.record.ceremonyDate ? Number(String(r.record.ceremonyDate).slice(0, 4)) : null,
          idx + 1,
        );
        const gradVerify = attachDocumentVerification("graduation-certificate", {
          recordId: r.record.id,
          referenceNo: r.record.certificateNo,
          schoolId,
          schoolCode: school.schoolCode,
        });
        const leavingVerify = attachDocumentVerification("leaving-certificate", {
          recordId: r.record.id,
          referenceNo: leavingCertificateNo,
          schoolId,
          schoolCode: school.schoolCode,
        });
        return {
          ...r.record,
          admissionNo: r.admissionNo,
          studentName: fullNameOf(r),
          dateOfBirth: r.dateOfBirth || null,
          gender: r.gender || null,
          admissionDate: r.admissionDate || null,
          lifecycleStatus: r.lifecycleStatus,
          academicYearName: r.academicYearName,
          className: r.className || ctx.className || null,
          curriculum: curriculumCode,
          completionDate: r.record.ceremonyDate,
          leavingCertificateNo,
          ...gradVerify,
          leavingVerificationCode: leavingVerify.verificationCode,
          leavingVerificationSig: leavingVerify.verificationSig,
          subjectsStudied: ctx.subjectsStudied?.length
            ? ctx.subjectsStudied
            : profile.defaultSubjects,
          cocurricularSummary: ctx.cocurricularSummary || null,
        };
      }),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async graduateStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const school = await getSchoolInfo(db, schoolId);
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "GRADUATED");

    const [year] = await db
      .select()
      .from(academicYears)
      .where(
        and(
          eq(academicYears.id, input.academicYearId),
          eq(academicYears.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!year) throw new NotFoundError("Academic year not found");

    const [activePlacement] = await db
      .select({
        classLevelId: classLevels.id,
        className: classLevels.name,
        isFinal: classLevels.isFinal,
      })
      .from(enrollments)
      .innerJoin(streams, eq(streams.id, enrollments.streamId))
      .innerJoin(classLevels, eq(classLevels.id, streams.classLevelId))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.studentId, studentId),
          eq(enrollments.status, "ACTIVE"),
        ),
      )
      .limit(1);

    const ceremonyDate = input.ceremonyDate || todayIso();

    const result = await db.transaction(async (tx) => {
      if (!input.skipClearanceCheck) {
        const [clearance] = await tx
          .select()
          .from(exitClearances)
          .where(
            and(
              eq(exitClearances.schoolId, schoolId),
              eq(exitClearances.studentId, studentId),
            ),
          )
          .orderBy(desc(exitClearances.createdAt))
          .limit(1);
        if (clearance && !["CLEARED", "WAIVED"].includes(clearance.status)) {
          throw new ConflictError(
            "Student has a pending exit clearance. Complete or waive clearance first.",
          );
        }
      }

      const certNo = formatCertificateNo(
        school.schoolName,
        new Date().getUTCFullYear(),
        await nextCertificateSequence(tx, schoolId),
      );
      const changeId = randomUUID();
      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: changeId,
          schoolId,
          studentId,
          type: "GRADUATION",
          fromStatus: existing.lifecycleStatus,
          toStatus: "GRADUATED",
          effectiveDate: ceremonyDate,
          academicYearId: input.academicYearId,
          reason: input.reason || `Graduated (${year.name})`,
          referenceNo: certNo,
          approvedBy: actor.id,
          createdBy: actor.id,
        })
        .returning();

      const [graduation] = await tx
        .insert(graduationRecords)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          academicYearId: input.academicYearId,
          classLevelId: activePlacement?.classLevelId ?? null,
          certificateNo: certNo,
          ceremonyDate,
          finalResultsRef: input.finalResultsRef ?? null,
          statusChangeId: changeId,
          createdBy: actor.id,
        })
        .returning();

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "GRADUATED",
          isActive: false,
          isRepeating: false,
          isSuspended: false,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      await closeActiveStudentPlacementsAndClubs(
        tx,
        schoolId,
        studentId,
        "GRADUATED",
      );
      if (existing.userId) {
        await revokeUserSessions(tx, [existing.userId], true);
      }

      return { student: updatedStudent, graduation, statusChange };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "GRADUATION",
      effectiveDate: ceremonyDate,
      referenceNo: result.graduation.certificateNo,
      summary: `Certificate No: ${result.graduation.certificateNo}`,
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "GraduationRecord",
      entityId: result.graduation.id,
      metadata: {
        studentId,
        certificateNo: result.graduation.certificateNo,
      },
      ...auditContext,
    });
    return result;
  }

  static async readmitStudent(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "ACTIVE", {
      isReadmission: true,
    });

    const [year, stream] = await Promise.all([
      db
        .select()
        .from(academicYears)
        .where(
          and(
            eq(academicYears.id, input.academicYearId),
            eq(academicYears.schoolId, schoolId),
          ),
        )
        .limit(1)
        .then((r) => r[0]),
      db
        .select()
        .from(streams)
        .where(
          and(eq(streams.id, input.streamId), eq(streams.schoolId, schoolId)),
        )
        .limit(1)
        .then((r) => r[0]),
    ]);
    if (!year) throw new NotFoundError("Academic year not found");
    if (!stream) throw new NotFoundError("Stream not found");

    const effectiveDate = input.effectiveDate || todayIso();

    const result = await db.transaction(async (tx) => {
      await tx
        .update(enrollments)
        .set({ status: "COMPLETED" })
        .where(
          and(
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.studentId, studentId),
            eq(enrollments.status, "ACTIVE"),
          ),
        );

      const [newEnrollment] = await tx
        .insert(enrollments)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          streamId: input.streamId,
          academicYearId: input.academicYearId,
          termId: input.termId ?? null,
          status: "ACTIVE",
        })
        .returning();

      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          type: "RE_ADMISSION",
          fromStatus: existing.lifecycleStatus,
          toStatus: "ACTIVE",
          effectiveDate,
          academicYearId: input.academicYearId,
          termId: input.termId ?? null,
          reason: input.reason,
          referenceNo: input.referenceNo ?? null,
          approvedBy: actor.id,
          createdBy: actor.id,
          metadata: { enrollmentId: newEnrollment.id, streamId: input.streamId },
        })
        .returning();

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "ACTIVE",
          isActive: true,
          isSuspended: false,
          isRepeating: false,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      if (existing.userId) {
        await tx
          .update(users)
          .set({ isActive: true })
          .where(eq(users.id, existing.userId));
      }

      return {
        student: updatedStudent,
        enrollment: newEnrollment,
        statusChange,
      };
    });

    await notifyStudentGuardians(db, schoolId, result.student, {
      eventType: "RE_ADMISSION",
      effectiveDate,
      referenceNo: input.referenceNo,
      summary: input.reason,
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "RE_ADMISSION",
        fromStatus: existing.lifecycleStatus,
        toStatus: "ACTIVE",
        reason: input.reason,
      },
      ...auditContext,
    });
    return result;
  }

  static async reverseTerminalStatus(
    schoolId,
    studentId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const existing = await findStudentScoped(db, schoolId, studentId, actor);
    assertTransitionAllowed(existing.lifecycleStatus, "ACTIVE", {
      isAdminReversal: true,
      reason: input.reason,
    });

    const effectiveDate = input.effectiveDate || todayIso();

    const result = await db.transaction(async (tx) => {
      let enrollment = null;
      if (input.academicYearId && input.streamId) {
        const [year] = await tx
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(
            and(
              eq(academicYears.id, input.academicYearId),
              eq(academicYears.schoolId, schoolId),
            ),
          )
          .limit(1);
        const [stream] = await tx
          .select({ id: streams.id })
          .from(streams)
          .where(
            and(eq(streams.id, input.streamId), eq(streams.schoolId, schoolId)),
          )
          .limit(1);
        if (!year || !stream) {
          throw new NotFoundError("Target academic year or stream not found");
        }
        const [createdEnr] = await tx
          .insert(enrollments)
          .values({
            id: randomUUID(),
            schoolId,
            studentId,
            streamId: input.streamId,
            academicYearId: input.academicYearId,
            termId: input.termId ?? null,
            status: "ACTIVE",
          })
          .returning();
        enrollment = createdEnr;
      }

      const [statusChange] = await tx
        .insert(studentStatusChanges)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          type: "REVERSAL",
          fromStatus: existing.lifecycleStatus,
          toStatus: "ACTIVE",
          effectiveDate,
          academicYearId: input.academicYearId ?? null,
          termId: input.termId ?? null,
          reason: input.reason,
          approvedBy: actor.id,
          createdBy: actor.id,
          metadata: enrollment ? { enrollmentId: enrollment.id } : null,
        })
        .returning();

      const [updatedStudent] = await tx
        .update(students)
        .set({
          lifecycleStatus: "ACTIVE",
          isActive: true,
          isSuspended: false,
        })
        .where(
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .returning();

      if (existing.userId) {
        await tx
          .update(users)
          .set({ isActive: true })
          .where(eq(users.id, existing.userId));
      }

      return { student: updatedStudent, statusChange, enrollment };
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransition",
      entityId: studentId,
      metadata: {
        type: "REVERSAL",
        fromStatus: existing.lifecycleStatus,
        toStatus: "ACTIVE",
        reason: input.reason,
      },
      ...auditContext,
    });
    return result;
  }

  static async listTransfersIn(
    schoolId,
    actor,
    { status, search, page, pageSize },
  ) {
    const db = getDatabase();
    const filters = [eq(transfersIn.schoolId, schoolId)];
    if (status && status !== "all") {
      filters.push(eq(transfersIn.status, status));
    }
    if (search) {
      const term = `%${search}%`;
      filters.push(
        or(
          ilike(transfersIn.previousSchool, term),
          ilike(transfersIn.previousClass, term),
          ilike(transfersIn.previousAdmissionNo, term),
        ),
      );
    }
    const where = and(...filters);
    const [totalRow] = await db
      .select({ total: count() })
      .from(transfersIn)
      .where(where);

    const rows = await db
      .select({
        transfer: transfersIn,
        className: classLevels.name,
        streamName: streams.name,
        academicYearName: academicYears.name,
        studentFirstName: students.firstName,
        studentMiddleName: students.middleName,
        studentLastName: students.lastName,
        studentAdmissionNo: students.admissionNo,
        studentBranchId: students.branchId,
      })
      .from(transfersIn)
      .innerJoin(
        classLevels,
        eq(classLevels.id, transfersIn.placementClassLevelId),
      )
      .leftJoin(streams, eq(streams.id, transfersIn.placementStreamId))
      .leftJoin(
        academicYears,
        eq(academicYears.id, transfersIn.academicYearId),
      )
      .leftJoin(students, eq(students.id, transfersIn.studentId))
      .where(where)
      .orderBy(desc(transfersIn.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const scopedRows =
      actor?.role === "BRANCH_ADMIN"
        ? rows.filter(
            (r) => !r.studentBranchId || r.studentBranchId === actor.branchId,
          )
        : rows;

    const school = await getSchoolInfo(db, schoolId);
    const total = Number(totalRow?.total || 0);
    return {
      items: scopedRows.map((r) => ({
        ...r.transfer,
        placementClassName: r.className,
        placementStreamName: r.streamName || null,
        academicYearName: r.academicYearName || null,
        studentName: r.studentFirstName
          ? [r.studentFirstName, r.studentMiddleName, r.studentLastName]
              .filter(Boolean)
              .join(" ")
          : null,
        studentAdmissionNo: r.studentAdmissionNo || null,
        ...attachDocumentVerification("transfer-in", {
          recordId: r.transfer.id,
          referenceNo: `TI-${r.transfer.previousAdmissionNo || r.transfer.id.slice(0, 8).toUpperCase()}`,
          schoolId,
          schoolCode: school.schoolCode,
        }),
      })),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async createTransferIn(schoolId, actor, input, auditContext = {}) {
    const db = getDatabase();
    const [cls] = await db
      .select({ id: classLevels.id })
      .from(classLevels)
      .where(
        and(
          eq(classLevels.id, input.placementClassLevelId),
          eq(classLevels.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!cls) throw new NotFoundError("Placement class level not found");

    if (input.placementStreamId) {
      const [stream] = await db
        .select({ id: streams.id, classLevelId: streams.classLevelId })
        .from(streams)
        .where(
          and(
            eq(streams.id, input.placementStreamId),
            eq(streams.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!stream || stream.classLevelId !== input.placementClassLevelId) {
        throw new BadRequestError(
          "Selected placement stream does not belong to the selected class level",
        );
      }
    }

    if (input.studentId) {
      await findStudentScoped(db, schoolId, input.studentId, actor);
    }

    const [created] = await db
      .insert(transfersIn)
      .values({
        id: randomUUID(),
        schoolId,
        studentId: input.studentId ?? null,
        admissionApplicationId: input.admissionApplicationId ?? null,
        previousSchool: input.previousSchool,
        previousClass: input.previousClass,
        previousAdmissionNo: input.previousAdmissionNo ?? null,
        previousResultsSummary: input.previousResultsSummary ?? null,
        documentsReceived: input.documentsReceived || [],
        placementClassLevelId: input.placementClassLevelId,
        placementStreamId: input.placementStreamId ?? null,
        academicYearId: input.academicYearId ?? null,
        termId: input.termId ?? null,
        status: "PENDING_APPROVAL",
        createdBy: actor.id,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransferIn",
      entityId: created.id,
      metadata: {
        previousSchool: created.previousSchool,
        previousClass: created.previousClass,
      },
      ...auditContext,
    });
    return created;
  }

  static async approveTransferIn(
    schoolId,
    transferInId,
    actor,
    input,
    auditContext = {},
  ) {
    const db = getDatabase();
    const updated = await db.transaction(async (tx) => {
      const [record] = await tx
        .select()
        .from(transfersIn)
        .where(
          and(
            eq(transfersIn.id, transferInId),
            eq(transfersIn.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!record) throw new NotFoundError("Transfer-in record not found");
      if (record.status === "APPROVED") {
        throw new ConflictError("This transfer-in has already been approved");
      }

      const classLevelId =
        input.placementClassLevelId || record.placementClassLevelId;
      const streamId = input.placementStreamId ?? record.placementStreamId;
      const yearId = input.academicYearId ?? record.academicYearId;
      const termId = input.termId ?? record.termId;

      let statusChangeId = record.statusChangeId;
      if (record.studentId) {
        const [change] = await tx
          .insert(studentStatusChanges)
          .values({
            id: randomUUID(),
            schoolId,
            studentId: record.studentId,
            type: "TRANSFER_IN",
            fromStatus: "ACTIVE",
            toStatus: "ACTIVE",
            effectiveDate: todayIso(),
            academicYearId: yearId,
            termId,
            reason: `Transferred in from ${record.previousSchool} (${record.previousClass})`,
            referenceNo: record.previousAdmissionNo ?? null,
            approvedBy: actor.id,
            createdBy: actor.id,
            metadata: { transferInId: record.id },
          })
          .returning();
        statusChangeId = change.id;

        if (streamId && yearId) {
          const [activeEnr] = await tx
            .select({ id: enrollments.id })
            .from(enrollments)
            .where(
              and(
                eq(enrollments.schoolId, schoolId),
                eq(enrollments.studentId, record.studentId),
                eq(enrollments.status, "ACTIVE"),
              ),
            )
            .limit(1);
          if (!activeEnr) {
            await tx.insert(enrollments).values({
              id: randomUUID(),
              schoolId,
              studentId: record.studentId,
              streamId,
              academicYearId: yearId,
              termId,
              status: "ACTIVE",
            });
          }
        }
      }

      const [saved] = await tx
        .update(transfersIn)
        .set({
          placementClassLevelId: classLevelId,
          placementStreamId: streamId,
          academicYearId: yearId,
          termId,
          status: "APPROVED",
          approvedBy: actor.id,
          approvedAt: new Date(),
          statusChangeId,
          updatedAt: new Date(),
        })
        .where(eq(transfersIn.id, transferInId))
        .returning();
      return saved;
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "TransferIn",
      entityId: transferInId,
      metadata: { action: "APPROVE", notes: input.notes || null },
      ...auditContext,
    });
    return updated;
  }

  static async getTransitionsReport(schoolId, actor, query) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);

    const filters = [eq(studentStatusChanges.schoolId, schoolId)];
    if (actor?.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    }
    if (query.academicYearId) {
      filters.push(eq(studentStatusChanges.academicYearId, query.academicYearId));
    }
    if (query.termId) {
      filters.push(eq(studentStatusChanges.termId, query.termId));
    }
    if (query.fromDate) {
      filters.push(gte(studentStatusChanges.effectiveDate, query.fromDate));
    }
    if (query.toDate) {
      filters.push(lte(studentStatusChanges.effectiveDate, query.toDate));
    }

    const [changes, transfersInRows, pendingClearancesRow, recentChanges] =
      await Promise.all([
        db
          .select({
            id: studentStatusChanges.id,
            type: studentStatusChanges.type,
          })
          .from(studentStatusChanges)
          .innerJoin(students, eq(students.id, studentStatusChanges.studentId))
          .where(and(...filters)),
        db
          .select({ id: transfersIn.id })
          .from(transfersIn)
          .where(
            and(
              eq(transfersIn.schoolId, schoolId),
              eq(transfersIn.status, "APPROVED"),
              ...(query.academicYearId
                ? [eq(transfersIn.academicYearId, query.academicYearId)]
                : []),
            ),
          ),
        db
          .select({ total: count() })
          .from(exitClearances)
          .where(
            and(
              eq(exitClearances.schoolId, schoolId),
              eq(exitClearances.status, "PENDING"),
            ),
          ),
        db
          .select({
            id: studentStatusChanges.id,
            studentId: studentStatusChanges.studentId,
            admissionNo: students.admissionNo,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            type: studentStatusChanges.type,
            fromStatus: studentStatusChanges.fromStatus,
            toStatus: studentStatusChanges.toStatus,
            effectiveDate: studentStatusChanges.effectiveDate,
            reason: studentStatusChanges.reason,
            referenceNo: studentStatusChanges.referenceNo,
            createdAt: studentStatusChanges.createdAt,
          })
          .from(studentStatusChanges)
          .innerJoin(students, eq(students.id, studentStatusChanges.studentId))
          .where(and(...filters))
          .orderBy(desc(studentStatusChanges.createdAt))
          .limit(30),
      ]);

    const summary = buildTransitionReportSummary({
      changes,
      transfersIn: transfersInRows,
      pendingClearancesCount: pendingClearancesRow[0]?.total || 0,
    });

    return {
      summary,
      recentEvents: recentChanges.map((r) => ({
        ...r,
        studentName: fullNameOf(r),
      })),
    };
  }

  static async getParentTransitions(schoolId, actor) {
    const db = getDatabase();
    await this.syncExpiredSuspensions(schoolId, db);

    const [parent] = await db
      .select({ id: parents.id })
      .from(parents)
      .where(
        and(eq(parents.userId, actor.id), eq(parents.schoolId, schoolId)),
      )
      .limit(1);
    if (!parent) return { children: [] };

    const linkedStudents = await db
      .select({ student: students })
      .from(parentStudents)
      .innerJoin(students, eq(students.id, parentStudents.studentId))
      .where(
        and(
          eq(parentStudents.parentId, parent.id),
          eq(students.schoolId, schoolId),
        ),
      );
    if (!linkedStudents.length) return { children: [] };

    const studentIds = linkedStudents.map((l) => l.student.id);
    const [school, changes, clearances, transferOutRows, gradRows] =
      await Promise.all([
        getSchoolInfo(db, schoolId),
        db
          .select()
          .from(studentStatusChanges)
          .where(
            and(
              eq(studentStatusChanges.schoolId, schoolId),
              inArray(studentStatusChanges.studentId, studentIds),
            ),
          )
          .orderBy(desc(studentStatusChanges.createdAt)),
        db
          .select()
          .from(exitClearances)
          .where(
            and(
              eq(exitClearances.schoolId, schoolId),
              inArray(exitClearances.studentId, studentIds),
            ),
          ),
        db
          .select()
          .from(transfersOut)
          .where(
            and(
              eq(transfersOut.schoolId, schoolId),
              inArray(transfersOut.studentId, studentIds),
            ),
          ),
        db
          .select({
            record: graduationRecords,
            academicYearName: academicYears.name,
            className: classLevels.name,
            curriculum: classLevels.curriculum,
          })
          .from(graduationRecords)
          .innerJoin(
            academicYears,
            eq(academicYears.id, graduationRecords.academicYearId),
          )
          .leftJoin(
            classLevels,
            eq(classLevels.id, graduationRecords.classLevelId),
          )
          .where(
            and(
              eq(graduationRecords.schoolId, schoolId),
              inArray(graduationRecords.studentId, studentIds),
            ),
          ),
      ]);

    const curriculumMap = await getStudentCurriculumContextMap(db, schoolId, studentIds);

    const clearanceIds = clearances.map((c) => c.id);
    const clearanceItems = clearanceIds.length
      ? await db
          .select()
          .from(exitClearanceItems)
          .where(
            and(
              eq(exitClearanceItems.schoolId, schoolId),
              inArray(exitClearanceItems.clearanceId, clearanceIds),
            ),
          )
      : [];
    const itemsByClearanceId = new Map();
    for (const item of clearanceItems) {
      if (!itemsByClearanceId.has(item.clearanceId)) {
        itemsByClearanceId.set(item.clearanceId, []);
      }
      itemsByClearanceId.get(item.clearanceId).push(item);
    }

    return {
      school,
      children: linkedStudents.map(({ student }) => {
        const clr = clearances.find((c) => c.studentId === student.id) || null;
        const grad = gradRows.find((g) => g.record.studentId === student.id);
        const ctx = curriculumMap.get(student.id) || {};
        const curriculumCode = grad?.curriculum || ctx.curriculum || "KCSE";
        const profile = getCurriculumLeavingProfile(curriculumCode);
        const transferOutItem =
          transferOutRows.find((t) => t.studentId === student.id) || null;
        const leavingCertificateNo = grad
          ? deriveLeavingCertificateNo(
              grad.record.certificateNo,
              school.schoolName,
              grad.record.ceremonyDate
                ? Number(String(grad.record.ceremonyDate).slice(0, 4))
                : null,
            )
          : null;
        const gradVerify = grad
          ? attachDocumentVerification("graduation-certificate", {
              recordId: grad.record.id,
              referenceNo: grad.record.certificateNo,
              schoolId,
              schoolCode: school.schoolCode,
            })
          : {};
        const leavingVerify = grad
          ? attachDocumentVerification("leaving-certificate", {
              recordId: grad.record.id,
              referenceNo: leavingCertificateNo,
              schoolId,
              schoolCode: school.schoolCode,
            })
          : {};
        return {
          id: student.id,
          admissionNo: student.admissionNo,
          fullName: fullNameOf(student),
          dateOfBirth: student.dateOfBirth || null,
          gender: student.gender || null,
          admissionDate: student.admissionDate || null,
          className: grad?.className || ctx.className || null,
          curriculum: curriculumCode,
          lifecycleStatus: student.lifecycleStatus,
          isSuspended: student.isSuspended,
          history: changes
            .filter((c) => c.studentId === student.id)
            .slice(0, 15),
          clearance: clr
            ? {
                ...clr,
                items: itemsByClearanceId.get(clr.id) || [],
                ...attachDocumentVerification("exit-clearance", {
                  recordId: clr.id,
                  referenceNo: `CLR-${student.admissionNo}`,
                  schoolId,
                  schoolCode: school.schoolCode,
                }),
              }
            : null,
          transferOut: transferOutItem
            ? {
                ...transferOutItem,
                ...attachDocumentVerification("transfer-out", {
                  recordId: transferOutItem.id,
                  referenceNo: transferOutItem.transferLetterNo,
                  schoolId,
                  schoolCode: school.schoolCode,
                }),
              }
            : null,
          graduation: grad
            ? {
                ...grad.record,
                academicYearName: grad.academicYearName,
                className: grad.className || ctx.className || null,
                curriculum: curriculumCode,
                dateOfBirth: student.dateOfBirth || null,
                gender: student.gender || null,
                admissionDate: student.admissionDate || null,
                completionDate: grad.record.ceremonyDate,
                leavingCertificateNo,
                ...gradVerify,
                leavingVerificationCode: leavingVerify.verificationCode,
                leavingVerificationSig: leavingVerify.verificationSig,
                subjectsStudied: ctx.subjectsStudied?.length
                  ? ctx.subjectsStudied
                  : profile.defaultSubjects,
                cocurricularSummary: ctx.cocurricularSummary || null,
              }
            : null,
        };
      }),
    };
  }
}
