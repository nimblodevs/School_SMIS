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
  lte,
  or,
  sql,
} from "drizzle-orm";
import { env } from "../../config/env.js";
import { getDatabase } from "../../db/client.js";
import {
  admissionApplicationEvents,
  admissionApplicationSequences,
  admissionApplications,
  academicYears,
  classLevels,
  enrollments,
  fileUploads,
  parentStudents,
  parents,
  schools,
  streams,
  students,
  studentStatusChanges,
  transfersIn,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import { nextStudentAdmissionNo } from "../../shared/sequences.js";
import { unwrapDatabaseError } from "../../shared/school-contact-email.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  deleteSchoolDocument,
  getSchoolDocumentUrl,
  uploadSchoolDocument,
} from "../../shared/object-storage.js";

const allowedDocumentTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const transitions = {
  SUBMITTED: new Set([
    "UNDER_REVIEW",
    "RETURNED",
    "ACCEPTED",
    "WAITLISTED",
    "REJECTED",
    "WITHDRAWN",
  ]),
  RESUBMITTED: new Set([
    "UNDER_REVIEW",
    "RETURNED",
    "ACCEPTED",
    "WAITLISTED",
    "REJECTED",
    "WITHDRAWN",
  ]),
  UNDER_REVIEW: new Set([
    "RETURNED",
    "ACCEPTED",
    "WAITLISTED",
    "REJECTED",
    "WITHDRAWN",
  ]),
  WAITLISTED: new Set([
    "UNDER_REVIEW",
    "RETURNED",
    "ACCEPTED",
    "REJECTED",
    "WITHDRAWN",
  ]),
};

function hasValidDocumentSignature(file) {
  const { buffer, mimetype } = file;
  if (mimetype === "application/pdf")
    return buffer.subarray(0, 5).equals(Buffer.from("%PDF-"));
  if (mimetype === "image/png")
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimetype === "image/jpeg")
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  return (
    mimetype === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

function safeOriginalName(file) {
  return file.originalname
    .replace(/^.*[\\/]/, "")
    .replace(/[\u0000-\u001f\u007f]/g, "_")
    .slice(0, 255);
}

function documentExtension(mimeType) {
  return {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  }[mimeType];
}

async function getApplication(client, schoolId, applicationId, lock = false) {
  let query = client
    .select()
    .from(admissionApplications)
    .where(
      and(
        eq(admissionApplications.id, applicationId),
        eq(admissionApplications.schoolId, schoolId),
      ),
    )
    .limit(1);
  if (lock) query = query.for("update");
  const [application] = await query;
  if (!application) throw new NotFoundError("Admission application not found");
  return application;
}

export class AdmissionService {
  static async summary(schoolId) {
    const database = getDatabase();
    const rows = await database
      .select({
        status: admissionApplications.status,
        total: count(),
      })
      .from(admissionApplications)
      .where(eq(admissionApplications.schoolId, schoolId))
      .groupBy(admissionApplications.status);
    const counts = Object.fromEntries(
      rows.map(({ status, total }) => [status, Number(total)]),
    );
    return {
      total: Object.values(counts).reduce((sum, value) => sum + value, 0),
      counts,
    };
  }

  static async list(
    schoolId,
    {
      page,
      pageSize,
      status,
      search,
      academicYearId,
      classLevelId,
      streamId,
      fromDate,
      toDate,
    },
  ) {
    const database = getDatabase();
    const filters = [eq(admissionApplications.schoolId, schoolId)];
    if (status) filters.push(eq(admissionApplications.status, status));
    if (academicYearId)
      filters.push(eq(admissionApplications.academicYearId, academicYearId));
    if (classLevelId) filters.push(eq(streams.classLevelId, classLevelId));
    if (streamId)
      filters.push(eq(admissionApplications.requestedStreamId, streamId));
    if (fromDate)
      filters.push(
        gte(
          admissionApplications.createdAt,
          new Date(`${fromDate}T00:00:00.000Z`),
        ),
      );
    if (toDate)
      filters.push(
        lte(
          admissionApplications.createdAt,
          new Date(`${toDate}T23:59:59.999Z`),
        ),
      );
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${admissionApplications.firstName}, ${admissionApplications.middleName}, ${admissionApplications.lastName}))`;
      const tokens = search.split(/\s+/).filter(Boolean);
      // Multi-word queries ("Brian Otieno", any order) must match the joined
      // full name per token; single words keep substring behavior.
      const nameMatch =
        tokens.length > 1
          ? and(...tokens.map((token) => ilike(fullName, `%${token}%`)))
          : ilike(fullName, term);
      // Phone-style queries: compare digits only, so "0722 123 456",
      // "0722123456" and "+254722123456" all find each other.
      const phoneMatch = /^[\d\s+()-]+$/.test(search)
        ? (() => {
            const digits = search.replace(/\D/g, "");
            const needle =
              digits.length > 9 && digits.startsWith("0")
                ? digits.slice(-9)
                : digits;
            const digitsOnly = sql`translate(${admissionApplications.guardianPhone}, ' ()+-', '')`;
            return ilike(digitsOnly, `%${needle}%`);
          })()
        : undefined;
      filters.push(
        or(
          nameMatch,
          ilike(admissionApplications.firstName, term),
          ilike(admissionApplications.middleName, term),
          ilike(admissionApplications.lastName, term),
          ilike(admissionApplications.applicationNo, term),
          ilike(admissionApplications.birthCertificateNumber, term),
          ilike(admissionApplications.guardianPhone, term),
          phoneMatch,
        ),
      );
    }
    const where = and(...filters);
    const [totalRow] = await database
      .select({ total: count() })
      .from(admissionApplications)
      .innerJoin(
        academicYears,
        and(
          eq(admissionApplications.academicYearId, academicYears.id),
          eq(admissionApplications.schoolId, academicYears.schoolId),
        ),
      )
      .innerJoin(
        streams,
        and(
          eq(admissionApplications.requestedStreamId, streams.id),
          eq(admissionApplications.schoolId, streams.schoolId),
        ),
      )
      .innerJoin(
        classLevels,
        and(
          eq(streams.classLevelId, classLevels.id),
          eq(streams.schoolId, classLevels.schoolId),
        ),
      )
      .where(where);
    const rows = await database
      .select({
        application: admissionApplications,
        academicYear: {
          id: academicYears.id,
          name: academicYears.name,
        },
        requestedStream: {
          id: streams.id,
          name: streams.name,
          classLevelId: classLevels.id,
          classLevelName: classLevels.name,
        },
        studentAdmissionNo: students.admissionNo,
      })
      .from(admissionApplications)
      .innerJoin(
        academicYears,
        and(
          eq(admissionApplications.academicYearId, academicYears.id),
          eq(admissionApplications.schoolId, academicYears.schoolId),
        ),
      )
      .innerJoin(
        streams,
        and(
          eq(admissionApplications.requestedStreamId, streams.id),
          eq(admissionApplications.schoolId, streams.schoolId),
        ),
      )
      .innerJoin(
        classLevels,
        and(
          eq(streams.classLevelId, classLevels.id),
          eq(streams.schoolId, classLevels.schoolId),
        ),
      )
      .leftJoin(
        students,
        and(
          eq(admissionApplications.convertedStudentId, students.id),
          eq(admissionApplications.schoolId, students.schoolId),
        ),
      )
      .where(where)
      .orderBy(desc(admissionApplications.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const ids = rows.map(({ application }) => application.id);
    const events = ids.length
      ? await database
          .select()
          .from(admissionApplicationEvents)
          .where(
            and(
              eq(admissionApplicationEvents.schoolId, schoolId),
              inArray(admissionApplicationEvents.applicationId, ids),
            ),
          )
          .orderBy(asc(admissionApplicationEvents.createdAt))
      : [];
    const eventsByApplication = new Map(ids.map((id) => [id, []]));
    for (const event of events)
      eventsByApplication.get(event.applicationId).push(event);

    return {
      applications: rows.map(
        ({ application, academicYear, requestedStream, studentAdmissionNo }) => ({
          ...application,
          studentAdmissionNo,
          academicYear,
          requestedStream: {
            id: requestedStream.id,
            name: requestedStream.name,
            classLevel: {
              id: requestedStream.classLevelId,
              name: requestedStream.classLevelName,
            },
          },
          reviewEvents: eventsByApplication.get(application.id) || [],
        }),
      ),
      pagination: {
        page,
        pageSize,
        total: Number(totalRow?.total || 0),
        totalPages: Math.ceil(Number(totalRow?.total || 0) / pageSize),
      },
    };
  }

  static async create(schoolId, input, actor, auditContext = {}) {
    const database = getDatabase();
    const applicationId = randomUUID();
    const year = new Date().getFullYear();
    const application = await database.transaction(async (tx) => {
      const [academicYear] = await tx
        .select({ id: academicYears.id })
        .from(academicYears)
        .where(
          and(
            eq(academicYears.id, input.academicYearId),
            eq(academicYears.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!academicYear)
        throw new BadRequestError(
          "The selected academic year is not in this school.",
        );
      const [stream] = await tx
        .select({ id: streams.id, classLevelId: streams.classLevelId })
        .from(streams)
        .where(
          and(
            eq(streams.id, input.requestedStreamId),
            eq(streams.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!stream)
        throw new BadRequestError(
          "The selected class stream is not in this school.",
        );

      const [sequence] = await tx
        .insert(admissionApplicationSequences)
        .values({ schoolId, year, nextVal: 1 })
        .onConflictDoUpdate({
          target: [
            admissionApplicationSequences.schoolId,
            admissionApplicationSequences.year,
          ],
          set: {
            nextVal: sql`${admissionApplicationSequences.nextVal} + 1`,
          },
        })
        .returning({ value: admissionApplicationSequences.nextVal });
      const applicationNo = `APP-${year}-${String(sequence.value).padStart(4, "0")}`;
      const guardian = input.guardian;
      const [created] = await tx
        .insert(admissionApplications)
        .values({
          id: applicationId,
          schoolId,
          applicationNo,
          academicYearId: input.academicYearId,
          requestedStreamId: input.requestedStreamId,
          firstName: input.firstName,
          middleName: input.middleName || null,
          lastName: input.lastName,
          previousSchool: input.previousSchool || null,
          meanGrade: input.meanGrade || null,
          nationalIdNumber: input.nationalIdNumber || null,
          birthCertificateNumber: input.birthCertificateNumber,
          passportNumber: input.passportNumber || null,
          dateOfBirth: input.dateOfBirth.toISOString().slice(0, 10),
          gender: input.gender,
          guardianFirstName: guardian?.firstName || null,
          guardianMiddleName: guardian?.middleName || null,
          guardianLastName: guardian?.lastName || null,
          guardianPhone: guardian?.phone || null,
          guardianEmail: guardian?.email || null,
          guardianRelation: guardian?.relation || null,
          guardianNationalIdNumber: guardian?.nationalIdNumber || null,
          guardianPassportNumber: guardian?.passportNumber || null,
          notes: input.notes || null,
          createdById: actor.id,
        })
        .returning();
      await tx.insert(admissionApplicationEvents).values({
        id: randomUUID(),
        schoolId,
        applicationId,
        actorId: actor.id,
        toStatus: "SUBMITTED",
      });
      if (input.transferIn) {
        await tx.insert(transfersIn).values({
          id: randomUUID(),
          schoolId,
          admissionApplicationId: applicationId,
          previousSchool: input.transferIn.previousSchool,
          previousClass: input.transferIn.previousClass,
          previousAdmissionNo: input.transferIn.previousAdmissionNo || null,
          previousResultsSummary: input.transferIn.previousResultsSummary || null,
          documentsReceived: input.transferIn.documentsReceived || [],
          placementClassLevelId: stream.classLevelId,
          placementStreamId: stream.id,
          academicYearId: input.academicYearId,
          status: "PENDING_APPROVAL",
          createdBy: actor.id,
        });
      }
      return created;
    });
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "AdmissionApplication",
      entityId: applicationId,
      metadata: {
        applicationNo: application.applicationNo,
        applicantName: [application.firstName, application.lastName]
          .filter(Boolean)
          .join(" "),
      },
      ...auditContext,
    });
    return application;
  }

  static async review(
    schoolId,
    applicationId,
    { status, note },
    actor,
    auditContext = {},
  ) {
    const result = await getDatabase().transaction(async (tx) => {
      const application = await getApplication(
        tx,
        schoolId,
        applicationId,
        true,
      );
      if (!transitions[application.status]?.has(status)) {
        throw new BadRequestError(
          `An application in ${application.status.toLowerCase().replaceAll("_", " ")} status cannot move to ${status.toLowerCase().replaceAll("_", " ")}.`,
        );
      }
      const [updated] = await tx
        .update(admissionApplications)
        .set({
          status,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(admissionApplications.id, applicationId))
        .returning();
      await tx.insert(admissionApplicationEvents).values({
        id: randomUUID(),
        schoolId,
        applicationId,
        actorId: actor.id,
        fromStatus: application.status,
        toStatus: status,
        note: note || null,
      });
      return updated;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "AdmissionApplication",
      entityId: applicationId,
      metadata: {
        status: result.status,
        applicationNo: result.applicationNo,
        applicantName: [result.firstName, result.lastName]
          .filter(Boolean)
          .join(" "),
      },
      ...auditContext,
    });
    return result;
  }

  static async resubmit(
    schoolId,
    applicationId,
    input,
    actor,
    auditContext = {},
  ) {
    const result = await getDatabase().transaction(async (tx) => {
      const application = await getApplication(
        tx,
        schoolId,
        applicationId,
        true,
      );
      if (application.status !== "RETURNED") {
        throw new BadRequestError(
          "Only returned applications can be resubmitted.",
        );
      }
      const guardian = input.guardian;
      const [updated] = await tx
        .update(admissionApplications)
        .set({
          firstName: input.firstName,
          middleName: input.middleName || null,
          lastName: input.lastName,
          previousSchool: input.previousSchool || null,
          meanGrade: input.meanGrade || null,
          nationalIdNumber: input.nationalIdNumber || null,
          birthCertificateNumber: input.birthCertificateNumber,
          passportNumber: input.passportNumber || null,
          dateOfBirth: input.dateOfBirth.toISOString().slice(0, 10),
          gender: input.gender,
          guardianFirstName: guardian?.firstName || null,
          guardianMiddleName: guardian?.middleName || null,
          guardianLastName: guardian?.lastName || null,
          guardianPhone: guardian?.phone || null,
          guardianEmail: guardian?.email || null,
          guardianRelation: guardian?.relation || null,
          guardianNationalIdNumber: guardian?.nationalIdNumber || null,
          guardianPassportNumber: guardian?.passportNumber || null,
          notes: input.notes || null,
          status: "RESUBMITTED",
          reviewedById: null,
          reviewedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(admissionApplications.id, applicationId))
        .returning();
      await tx.insert(admissionApplicationEvents).values({
        id: randomUUID(),
        schoolId,
        applicationId,
        actorId: actor.id,
        fromStatus: application.status,
        toStatus: "RESUBMITTED",
      });
      return updated;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "AdmissionApplication",
      entityId: applicationId,
      metadata: { status: "RESUBMITTED" },
      ...auditContext,
    });
    return result;
  }

  static async enroll(schoolId, applicationId, actor, auditContext = {}) {
    const student = await getDatabase().transaction(async (tx) => {
      const application = await getApplication(
        tx,
        schoolId,
        applicationId,
        true,
      );
      if (application.status !== "ACCEPTED") {
        throw new BadRequestError("Only accepted applicants can be enrolled.");
      }
      const admissionNo = await nextStudentAdmissionNo(tx, schoolId);
      const [createdStudent] = await tx
        .insert(students)
        .values({
          id: randomUUID(),
          schoolId,
          branchId: actor.role === "BRANCH_ADMIN" ? actor.branchId : null,
          firstName: application.firstName,
          middleName: application.middleName,
          lastName: application.lastName,
          nationalIdNumber: application.nationalIdNumber,
          passportNumber: application.passportNumber,
          birthCertificateNumber: application.birthCertificateNumber,
          admissionNo,
          dateOfBirth: application.dateOfBirth,
          gender: application.gender,
          admissionDate: new Date().toISOString().slice(0, 10),
        })
        .returning();
      await tx.insert(enrollments).values({
        id: randomUUID(),
        schoolId,
        studentId: createdStudent.id,
        streamId: application.requestedStreamId,
        academicYearId: application.academicYearId,
        status: "ACTIVE",
      });

      if (
        application.guardianFirstName &&
        application.guardianLastName &&
        application.guardianPhone
      ) {
        const guardianConditions = [
          application.guardianPhone
            ? eq(parents.phone, application.guardianPhone)
            : undefined,
          application.guardianEmail
            ? eq(parents.email, application.guardianEmail)
            : undefined,
          application.guardianNationalIdNumber
            ? eq(parents.nationalIdNumber, application.guardianNationalIdNumber)
            : undefined,
        ].filter(Boolean);
        const [existingParent] = guardianConditions.length
          ? await tx
              .select({ id: parents.id })
              .from(parents)
              .where(
                and(eq(parents.schoolId, schoolId), or(...guardianConditions)),
              )
              .limit(1)
          : [];
        const parentId = existingParent?.id || randomUUID();
        if (!existingParent) {
          await tx.insert(parents).values({
            id: parentId,
            schoolId,
            firstName: application.guardianFirstName,
            middleName: application.guardianMiddleName,
            lastName: application.guardianLastName,
            phone: application.guardianPhone,
            email: application.guardianEmail,
            nationalIdNumber: application.guardianNationalIdNumber,
            passportNumber: application.guardianPassportNumber,
            relation: application.guardianRelation || "GUARDIAN",
          });
        }
        await tx.insert(parentStudents).values({
          parentId,
          studentId: createdStudent.id,
          isPrimaryContact: true,
          isFinanciallyResponsible: true,
          canPickUp: true,
        });
      }

      await tx
        .update(admissionApplications)
        .set({
          status: "ENROLLED",
          convertedStudentId: createdStudent.id,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(admissionApplications.id, applicationId));
      await tx.insert(admissionApplicationEvents).values({
        id: randomUUID(),
        schoolId,
        applicationId,
        actorId: actor.id,
        fromStatus: application.status,
        toStatus: "ENROLLED",
      });
      const [linkedTransferIn] = await tx
        .select()
        .from(transfersIn)
        .where(
          and(
            eq(transfersIn.schoolId, schoolId),
            eq(transfersIn.admissionApplicationId, applicationId),
          ),
        )
        .limit(1);
      if (linkedTransferIn) {
        const [change] = await tx
          .insert(studentStatusChanges)
          .values({
            id: randomUUID(),
            schoolId,
            studentId: createdStudent.id,
            type: "TRANSFER_IN",
            fromStatus: "ACTIVE",
            toStatus: "ACTIVE",
            effectiveDate: new Date().toISOString().slice(0, 10),
            academicYearId: application.academicYearId,
            reason: `Transfer in from ${linkedTransferIn.previousSchool} (${linkedTransferIn.previousClass})`,
            referenceNo: linkedTransferIn.previousAdmissionNo || null,
            approvedBy: actor.id,
            createdBy: actor.id,
            metadata: { transferInId: linkedTransferIn.id },
          })
          .returning();
        await tx
          .update(transfersIn)
          .set({
            studentId: createdStudent.id,
            status: "APPROVED",
            approvedBy: actor.id,
            approvedAt: new Date(),
            statusChangeId: change.id,
            updatedAt: new Date(),
          })
          .where(eq(transfersIn.id, linkedTransferIn.id));
      }
      return createdStudent;
    });
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: student.id,
      metadata: {
        admissionApplicationId: applicationId,
        admissionNo: student.admissionNo,
        studentName: [student.firstName, student.lastName]
          .filter(Boolean)
          .join(" "),
      },
      ...auditContext,
    });
    return student;
  }

  static async listYears(schoolId) {
    return getDatabase()
      .select()
      .from(academicYears)
      .where(eq(academicYears.schoolId, schoolId))
      .orderBy(desc(academicYears.isCurrent), desc(academicYears.startDate));
  }

  static async createYear(schoolId, input, actor, auditContext = {}) {
    const id = randomUUID();
    try {
      const year = await getDatabase().transaction(async (tx) => {
        if (input.isCurrent) {
          await tx
            .update(academicYears)
            .set({ isCurrent: false, updatedAt: new Date() })
            .where(eq(academicYears.schoolId, schoolId));
        }
        const [created] = await tx
          .insert(academicYears)
          .values({ id, schoolId, ...input })
          .returning();
        return created;
      });
      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "AcademicYear",
        entityId: id,
        ...auditContext,
      });
      return year;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError(
          "An academic year with that name already exists.",
        );
      throw error;
    }
  }

  static async updateYear(
    schoolId,
    academicYearId,
    input,
    actor,
    auditContext = {},
  ) {
    try {
      const year = await getDatabase().transaction(async (tx) => {
        const [existing] = await tx
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(
            and(
              eq(academicYears.id, academicYearId),
              eq(academicYears.schoolId, schoolId),
            ),
          )
          .limit(1);
        if (!existing) throw new NotFoundError("Academic year not found");
        if (input.isCurrent) {
          await tx
            .update(academicYears)
            .set({ isCurrent: false, updatedAt: new Date() })
            .where(eq(academicYears.schoolId, schoolId));
        }
        const [updated] = await tx
          .update(academicYears)
          .set({ ...input, updatedAt: new Date() })
          .where(
            and(
              eq(academicYears.id, academicYearId),
              eq(academicYears.schoolId, schoolId),
            ),
          )
          .returning();
        return updated;
      });
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "AcademicYear",
        entityId: academicYearId,
        ...auditContext,
      });
      return year;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError(
          "An academic year with that name already exists.",
        );
      throw error;
    }
  }

  static async deleteYear(schoolId, academicYearId, actor, auditContext = {}) {
    try {
      const [deleted] = await getDatabase()
        .delete(academicYears)
        .where(
          and(
            eq(academicYears.id, academicYearId),
            eq(academicYears.schoolId, schoolId),
          ),
        )
        .returning({ id: academicYears.id });
      if (!deleted) throw new NotFoundError("Academic year not found");

      await recordAudit({
        action: "DELETE",
        actorId: actor.id,
        schoolId,
        entityType: "AcademicYear",
        entityId: academicYearId,
        ...auditContext,
      });
      return deleted;
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23503") {
        throw new ConflictError(
          "This academic year cannot be deleted because it is still used by enrollments, applications, terms, or billing records.",
        );
      }
      throw error;
    }
  }

  static async listClasses(schoolId) {
    const database = getDatabase();
    const levels = await database
      .select()
      .from(classLevels)
      .where(eq(classLevels.schoolId, schoolId))
      .orderBy(asc(classLevels.name));
    if (!levels.length) return [];
    const streamRows = await database
      .select()
      .from(streams)
      .where(eq(streams.schoolId, schoolId))
      .orderBy(asc(streams.name));
    const streamsByLevel = new Map(levels.map(({ id }) => [id, []]));
    for (const stream of streamRows)
      streamsByLevel.get(stream.classLevelId)?.push(stream);
    return levels.map((level) => ({
      ...level,
      streams: streamsByLevel.get(level.id) || [],
    }));
  }

  static async createClassLevel(schoolId, input, actor, auditContext = {}) {
    const id = randomUUID();
    try {
      const [classLevel] = await getDatabase()
        .insert(classLevels)
        .values({ id, schoolId, ...input })
        .returning();
      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassLevel",
        entityId: id,
        ...auditContext,
      });
      return classLevel;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError("A class level with that name already exists.");
      throw error;
    }
  }

  static async updateClassLevel(
    schoolId,
    classLevelId,
    input,
    actor,
    auditContext = {},
  ) {
    try {
      const [classLevel] = await getDatabase()
        .update(classLevels)
        .set({ ...input, updatedAt: new Date() })
        .where(
          and(
            eq(classLevels.id, classLevelId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .returning();
      if (!classLevel) throw new NotFoundError("Class level not found");
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassLevel",
        entityId: classLevelId,
        ...auditContext,
      });
      return classLevel;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError("A class level with that name already exists.");
      throw error;
    }
  }

  static async deleteClassLevel(
    schoolId,
    classLevelId,
    actor,
    auditContext = {},
  ) {
    try {
      const [deleted] = await getDatabase()
        .delete(classLevels)
        .where(
          and(
            eq(classLevels.id, classLevelId),
            eq(classLevels.schoolId, schoolId),
          ),
        )
        .returning({ id: classLevels.id });
      if (!deleted) throw new NotFoundError("Class level not found");

      await recordAudit({
        action: "DELETE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassLevel",
        entityId: classLevelId,
        ...auditContext,
      });
      return deleted;
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23503") {
        throw new ConflictError(
          "This class cannot be deleted because it still has streams or other records attached.",
        );
      }
      throw error;
    }
  }

  static async createStream(schoolId, input, actor, auditContext = {}) {
    const [level] = await getDatabase()
      .select({ id: classLevels.id })
      .from(classLevels)
      .where(
        and(
          eq(classLevels.id, input.classLevelId),
          eq(classLevels.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!level)
      throw new BadRequestError("The selected class is not in this school.");
    const id = randomUUID();
    try {
      const [stream] = await getDatabase()
        .insert(streams)
        .values({ id, schoolId, ...input })
        .returning();
      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassStream",
        entityId: id,
        ...auditContext,
      });
      return stream;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError(
          "A stream with that name already exists in this class.",
        );
      throw error;
    }
  }

  static async updateStream(
    schoolId,
    streamId,
    input,
    actor,
    auditContext = {},
  ) {
    try {
      const [stream] = await getDatabase()
        .update(streams)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(streams.id, streamId), eq(streams.schoolId, schoolId)))
        .returning();
      if (!stream) throw new NotFoundError("Class stream not found");
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassStream",
        entityId: streamId,
        ...auditContext,
      });
      return stream;
    } catch (error) {
      if (error.code === "23505")
        throw new ConflictError(
          "A stream with that name already exists in this class.",
        );
      throw error;
    }
  }

  static async deleteStream(schoolId, streamId, actor, auditContext = {}) {
    try {
      const [deleted] = await getDatabase()
        .delete(streams)
        .where(and(eq(streams.id, streamId), eq(streams.schoolId, schoolId)))
        .returning({ id: streams.id });
      if (!deleted) throw new NotFoundError("Class stream not found");

      await recordAudit({
        action: "DELETE",
        actorId: actor.id,
        schoolId,
        entityType: "ClassStream",
        entityId: streamId,
        ...auditContext,
      });
      return deleted;
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23503") {
        throw new ConflictError(
          "This stream cannot be deleted because it is used by enrollments, applications, or other records.",
        );
      }
      throw error;
    }
  }

  static async listDocuments(schoolId, applicationId) {
    await getApplication(getDatabase(), schoolId, applicationId);
    return getDatabase()
      .select({
        id: fileUploads.id,
        fileName: fileUploads.fileName,
        originalName: fileUploads.originalName,
        mimeType: fileUploads.mimeType,
        sizeBytes: fileUploads.sizeBytes,
        createdAt: fileUploads.createdAt,
      })
      .from(fileUploads)
      .where(
        and(
          eq(fileUploads.schoolId, schoolId),
          eq(fileUploads.relatedType, "ADMISSION_APPLICATION_DOCUMENT"),
          eq(fileUploads.relatedId, applicationId),
        ),
      )
      .orderBy(asc(fileUploads.createdAt));
  }

  static async uploadDocuments(
    schoolId,
    applicationId,
    files,
    names,
    actor,
    auditContext = {},
  ) {
    if (!files.length)
      throw new BadRequestError("Choose at least one document.");
    await getApplication(getDatabase(), schoolId, applicationId);
    const uploadedKeys = [];
    let documents;
    try {
      const values = [];
      for (const [index, file] of files.entries()) {
        if (
          !allowedDocumentTypes.has(file.mimetype) ||
          file.size > 10 * 1024 * 1024 ||
          !file.buffer?.length ||
          !hasValidDocumentSignature(file)
        ) {
          throw new BadRequestError(
            "Use valid PDF, JPG, PNG, or WebP documents up to 10 MB each.",
          );
        }
        const storageKey = await uploadSchoolDocument(
          schoolId,
          { ...file, mimeType: file.mimetype },
          documentExtension(file.mimetype),
          `admission-${applicationId}`,
        );
        uploadedKeys.push(storageKey);
        const suppliedName = names[index]
          ?.trim()
          .replace(/[\u0000-\u001f\u007f]/g, " ");
        values.push({
          id: randomUUID(),
          schoolId,
          fileName: (suppliedName || safeOriginalName(file)).slice(0, 120),
          originalName: safeOriginalName(file),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          storageKey,
          storageBucket:
            process.env.NEON_OBJECT_STORAGE_BUCKET || env.OBJECT_STORAGE_BUCKET,
          relatedType: "ADMISSION_APPLICATION_DOCUMENT",
          relatedId: applicationId,
          uploadedById: actor.id,
        });
      }
      documents = await getDatabase()
        .insert(fileUploads)
        .values(values)
        .returning({
          id: fileUploads.id,
          fileName: fileUploads.fileName,
          originalName: fileUploads.originalName,
          mimeType: fileUploads.mimeType,
          sizeBytes: fileUploads.sizeBytes,
          createdAt: fileUploads.createdAt,
        });
    } catch (error) {
      const cleanupErrors = [];
      for (const key of uploadedKeys) {
        try {
          await deleteSchoolDocument(key);
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError);
        }
      }
      if (cleanupErrors.length) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          "Document upload failed and stored files could not all be removed.",
        );
      }
      throw error;
    }
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "AdmissionApplicationDocument",
      entityId: applicationId,
      metadata: { count: documents.length },
      ...auditContext,
    });
    return documents;
  }

  static async getDocumentUrl(schoolId, applicationId, documentId) {
    const [document] = await getDatabase()
      .select({ storageKey: fileUploads.storageKey })
      .from(fileUploads)
      .where(
        and(
          eq(fileUploads.id, documentId),
          eq(fileUploads.schoolId, schoolId),
          eq(fileUploads.relatedType, "ADMISSION_APPLICATION_DOCUMENT"),
          eq(fileUploads.relatedId, applicationId),
        ),
      )
      .limit(1);
    if (!document) throw new NotFoundError("Application document not found");
    return getSchoolDocumentUrl(document.storageKey);
  }
}
