import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  admissionApplications,
  invoices,
  libraryBooks,
  libraryLoans,
  parents,
  paymentAllocations,
  schoolBranches,
  schoolDocuments,
  schoolOwnerships,
  schoolSettings,
  schools,
  staff,
  students,
  teachers,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import { fetchSchoolUpcomingEvents } from "./school-events.js";
import {
  isSchoolContactEmailConflict,
  unwrapDatabaseError,
} from "../../shared/school-contact-email.js";
import { generateSchoolCode } from "../../shared/school-code.js";
import {
  deleteSchoolDocument,
  deleteSchoolLogo,
  getSchoolDocumentUrl,
  getSchoolLogoUrl,
  uploadSchoolDocument,
  uploadSchoolLogo,
} from "../../shared/object-storage.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";

const schoolDocumentLabels = {
  registrationCertificate: "School registration certificate",
  fireSafetyCertificate: "Fire safety certificate",
  publicHealthCertificate: "Public health certificate",
  operatingLicence: "Operating licence",
  otherSupportingDocument: "Other supporting document",
};

const documentExtensions = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

const branchDocumentLabels = {
  registrationCertificate: "Branch registration certificate",
  fireSafetyCertificate: "Branch fire safety certificate",
  publicHealthCertificate: "Branch public health certificate",
  operatingLicence: "Branch operating licence",
  otherSupportingDocument: "Other branch supporting document",
};

function hasValidDocumentSignature(file) {
  if (file.mimetype === "application/pdf") {
    return file.buffer.subarray(0, 5).equals(Buffer.from("%PDF-"));
  }
  if (file.mimetype === "image/png") {
    return file.buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return (
    file.mimetype === "image/jpeg" &&
    file.buffer.length >= 3 &&
    file.buffer[0] === 0xff &&
    file.buffer[1] === 0xd8 &&
    file.buffer[2] === 0xff
  );
}

function safeOriginalName(file) {
  return file.originalname
    .replace(/^.*[\\/]/, "")
    .replace(/[\u0000-\u001f\u007f]/g, "_")
    .slice(0, 255);
}

function isUniqueConstraintError(error) {
  return unwrapDatabaseError(error)?.code === "23505";
}

export function standaloneCampusBranch(school, primaryAdmin) {
  const location = school.schoolLocation ?? {};
  return {
    name: school.schoolName,
    county: location.county ?? "",
    subCounty: location.subCounty ?? "",
    ward: location.ward ?? "",
    area: location.area ?? "",
    latitude: location.latitude ?? "",
    longitude: location.longitude ?? "",
    nearestLandmark: location.nearestLandmark ?? "",
    ...(primaryAdmin
      ? {
          branchAdminName: primaryAdmin.name,
          branchAdminTitle: "BRANCH_ADMIN",
          branchAdminEmail: primaryAdmin.email,
          branchAdminMobile: primaryAdmin.mobile,
          branchAdminAlternativeMobile: primaryAdmin.alternativeMobile,
        }
      : {}),
  };
}

function schoolView(row, counts = {}, branches = []) {
  const location = row.schoolLocation ?? {};
  return {
    id: row.id,
    name: row.schoolName,
    slug: row.schoolSlug,
    schoolCode: row.schoolCode,
    schoolName: row.schoolName,
    schoolSlug: row.schoolSlug,
    schoolNemisNo: row.schoolNemisNo,
    schoolKraPin: row.schoolKraPin,
    schoolMotto: row.schoolMotto,
    visionStatement: row.visionStatement,
    missionStatement: row.missionStatement,
    officialPhone: row.officialPhone,
    schoolEmail: row.schoolEmail,
    motto: row.schoolMotto,
    vision: row.visionStatement,
    mission: row.missionStatement,
    address: row.headOfficeAddress,
    city: location.area ?? "",
    county: location.county ?? "",
    postalCode: location.postalCode ?? "",
    phone: row.officialPhone,
    email: row.schoolEmail,
    website: row.website,
    schoolType: row.schoolType,
    schoolLocation: row.schoolLocation ?? {},
    headOfficeAddress: row.headOfficeAddress ?? "",
    isActive: row.isActive,
    branches,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    nextTeacherSequence: row.nextTeacherSequence,
    nextStaffSequence: row.nextStaffSequence,
    _count: counts,
  };
}

function mapSchoolPatch(input) {
  const data = {};
  const directFields = {
    schoolName: ["name", "schoolName"],
    schoolSlug: ["slug", "schoolSlug"],
    schoolNemisNo: ["schoolNemisNo"],
    schoolKraPin: ["schoolKraPin"],
    schoolMotto: ["motto", "schoolMotto"],
    visionStatement: ["vision", "visionStatement"],
    missionStatement: ["mission", "missionStatement"],
    headOfficeAddress: ["address", "headOfficeAddress"],
    officialPhone: ["phone", "officialPhone"],
    schoolEmail: ["email", "schoolEmail"],
    website: ["website"],
    schoolType: ["schoolType"],
    isActive: ["isActive"],
  };
  for (const [column, aliases] of Object.entries(directFields)) {
    const field = aliases.find((alias) => input[alias] !== undefined);
    if (field) {
      const value = input[field] ?? "";
      data[column] = column === "schoolName" ? value.toUpperCase() : value;
    }
  }

  if (input.schoolLocation !== undefined) {
    data.schoolLocation = input.schoolLocation;
  }
  const locationFields = ["city", "county", "postalCode"].filter(
    (field) => input[field] !== undefined,
  );
  if (locationFields.length) {
    data.schoolLocation = sql`coalesce(${schools.schoolLocation}, '{}'::jsonb) || ${JSON.stringify(
      Object.fromEntries(
        locationFields.map((field) => [
          field === "city" ? "area" : field,
          input[field] ?? "",
        ]),
      ),
    )}::jsonb`;
  }
  data.updatedAt = new Date();
  return data;
}

async function schoolCounts(db, ids) {
  if (!ids.length) return new Map();
  const schoolIds = sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
  const result = await db.execute(sql`
    WITH entity_counts AS (
      SELECT school_id, count(*) AS users, 0::bigint AS teachers, 0::bigint AS staff, 0::bigint AS students, 0::bigint AS parents
      FROM ${users} WHERE school_id IN (${schoolIds}) GROUP BY school_id
      UNION ALL
      SELECT school_id, 0::bigint, count(*), 0::bigint, 0::bigint, 0::bigint
      FROM ${teachers} WHERE school_id IN (${schoolIds}) GROUP BY school_id
      UNION ALL
      SELECT school_id, 0::bigint, 0::bigint, count(*), 0::bigint, 0::bigint
      FROM ${staff} WHERE school_id IN (${schoolIds}) GROUP BY school_id
      UNION ALL
      SELECT school_id, 0::bigint, 0::bigint, 0::bigint, count(*), 0::bigint
      FROM ${students} WHERE school_id IN (${schoolIds}) GROUP BY school_id
      UNION ALL
      SELECT school_id, 0::bigint, 0::bigint, 0::bigint, 0::bigint, count(*)
      FROM ${parents} WHERE school_id IN (${schoolIds}) GROUP BY school_id
    )
    SELECT school_id,
      sum(users)::int AS users,
      sum(teachers)::int AS teachers,
      sum(staff)::int AS staff,
      sum(students)::int AS students,
      sum(parents)::int AS parents
    FROM entity_counts
    GROUP BY school_id
  `);
  const bySchool = new Map(
    ids.map((id) => [
      id,
      { users: 0, teachers: 0, staff: 0, students: 0, parents: 0 },
    ]),
  );
  for (const row of result.rows) {
    const counts = bySchool.get(row.school_id);
    for (const key of ["users", "teachers", "staff", "students", "parents"]) {
      counts[key] = Number(row[key]);
    }
  }
  return bySchool;
}

async function schoolCount(db, schoolId) {
  const [counts] = await db
    .select({
      users: sql`(select count(*) from ${users} where ${users.schoolId} = ${schoolId})`,
      teachers: sql`(select count(*) from ${teachers} where ${teachers.schoolId} = ${schoolId})`,
      staff: sql`(select count(*) from ${staff} where ${staff.schoolId} = ${schoolId})`,
      students: sql`(select count(*) from ${students} where ${students.schoolId} = ${schoolId})`,
      parents: sql`(select count(*) from ${parents} where ${parents.schoolId} = ${schoolId})`,
    })
    .from(schools)
    .where(eq(schools.id, schoolId));
  return Object.fromEntries(
    Object.entries(counts).map(([key, value]) => [key, Number(value)]),
  );
}

export function buildSummaryTrend(
  currentValue,
  previousValue,
  {
    polarity = "up-good",
    unit = "count",
    periodLabel = "from last month",
    newLabel = "new this month",
  } = {},
) {
  const current = Number(currentValue ?? 0);
  const previous = Number(previousValue ?? 0);
  const delta = Math.round((current - previous) * 100) / 100;

  if (previous <= 0) {
    if (current <= 0) {
      return {
        direction: "flat",
        tone: "neutral",
        percentChange: 0,
        delta: 0,
        previousValue: 0,
        label: `0% ${periodLabel}`,
        periodLabel,
        newLabel,
        unit,
      };
    }
    return {
      direction: "up",
      tone:
        polarity === "neutral"
          ? "neutral"
          : polarity === "up-good"
            ? "positive"
            : "negative",
      percentChange: null,
      delta,
      previousValue: 0,
      label:
        unit === "count" ? `+${delta} ${newLabel}` : `+${delta} ${newLabel}`,
      periodLabel,
      newLabel,
      unit,
    };
  }

  const rawPercent = ((current - previous) / previous) * 100;
  const roundedPercent = Math.round(rawPercent * 10) / 10;
  const percentChange = Number.isInteger(roundedPercent)
    ? roundedPercent
    : Number(roundedPercent.toFixed(1));
  const direction = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  let tone = "neutral";
  if (direction !== "flat" && polarity !== "neutral") {
    const isUp = direction === "up";
    tone =
      (polarity === "up-good" && isUp) || (polarity === "down-good" && !isUp)
        ? "positive"
        : "negative";
  }
  const sign = percentChange > 0 ? "+" : "";

  return {
    direction,
    tone,
    percentChange,
    delta,
    previousValue: previous,
    label: `${sign}${percentChange}% ${periodLabel}`,
    periodLabel,
    newLabel,
    unit,
  };
}

async function schoolOverviewSummary(db, schoolId, branchId = null) {
  const studentWhere = branchId
    ? and(eq(students.schoolId, schoolId), eq(students.branchId, branchId))
    : eq(students.schoolId, schoolId);
  const teacherWhere = branchId
    ? and(eq(teachers.schoolId, schoolId), eq(teachers.branchId, branchId))
    : eq(teachers.schoolId, schoolId);
  const staffWhere = branchId
    ? and(eq(staff.schoolId, schoolId), eq(staff.branchId, branchId))
    : eq(staff.schoolId, schoolId);
  const userWhere = branchId
    ? and(
        eq(users.schoolId, schoolId),
        eq(users.branchId, branchId),
        eq(users.isActive, true),
      )
    : and(eq(users.schoolId, schoolId), eq(users.isActive, true));
  const invoiceWhere = branchId
    ? and(eq(invoices.schoolId, schoolId), eq(students.branchId, branchId))
    : eq(invoices.schoolId, schoolId);
  const allocationWhere = branchId
    ? and(
        eq(paymentAllocations.schoolId, schoolId),
        eq(paymentAllocations.status, "ACTIVE"),
        eq(students.branchId, branchId),
      )
    : and(
        eq(paymentAllocations.schoolId, schoolId),
        eq(paymentAllocations.status, "ACTIVE"),
      );

  const libraryBookWhere = branchId
    ? and(
        eq(libraryBooks.schoolId, schoolId),
        eq(libraryBooks.isActive, true),
        or(eq(libraryBooks.branchId, branchId), isNull(libraryBooks.branchId)),
      )
    : and(eq(libraryBooks.schoolId, schoolId), eq(libraryBooks.isActive, true));
  const libraryLoanWhere = branchId
    ? and(
        eq(libraryLoans.schoolId, schoolId),
        or(eq(libraryLoans.branchId, branchId), isNull(libraryLoans.branchId)),
      )
    : eq(libraryLoans.schoolId, schoolId);

  const [
    [studentStats],
    [teacherStats],
    [staffStats],
    [userStats],
    [admissionStats],
    [feeStats],
    [priorAllocationStats],
    [libraryBookStats],
    [libraryLoanStats],
  ] = await Promise.all([
    db
      .select({
        totalStudents: sql`count(*)::int`,
        activeStudents: sql`count(*) filter (where ${students.isActive} = true and ${students.lifecycleStatus} = 'ACTIVE' and ${students.isSuspended} = false)::int`,
        previousMonthStudents: sql`count(*) filter (where ${students.admissionDate} < date_trunc('month', now())::date or ${students.createdAt} < date_trunc('month', now()))::int`,
      })
      .from(students)
      .where(studentWhere),
    db
      .select({
        totalTeachers: sql`count(*)::int`,
        activeTeachers: sql`count(*) filter (where ${users.isActive} = true)::int`,
        previousMonthActiveTeachers: sql`count(*) filter (where ${users.isActive} = true and coalesce(${teachers.hireDate}, ${teachers.createdAt}) < date_trunc('month', now()))::int`,
      })
      .from(teachers)
      .leftJoin(users, eq(users.id, teachers.userId))
      .where(teacherWhere),
    db
      .select({
        totalStaff: sql`count(*)::int`,
      })
      .from(staff)
      .where(staffWhere),
    db
      .select({
        activeUsers: sql`count(*)::int`,
      })
      .from(users)
      .where(userWhere),
    db
      .select({
        totalAdmissions: sql`count(*)::int`,
        pendingAdmissions: sql`count(*) filter (where ${admissionApplications.status} in ('SUBMITTED', 'RESUBMITTED', 'UNDER_REVIEW'))::int`,
        previousMonthPendingAdmissions: sql`count(*) filter (where ${admissionApplications.createdAt} < date_trunc('month', now()) and (${admissionApplications.status} in ('SUBMITTED', 'RESUBMITTED', 'UNDER_REVIEW') or ${admissionApplications.reviewedAt} >= date_trunc('month', now())))::int`,
      })
      .from(admissionApplications)
      .where(eq(admissionApplications.schoolId, schoolId)),
    db
      .select({
        pendingCount: sql`count(*) filter (where ${invoices.status} != 'PAID' and ${invoices.balance} > 0)::int`,
        overdueCount: sql`count(*) filter (where ${invoices.status} != 'PAID' and ${invoices.balance} > 0 and ${invoices.dueDate} is not null and ${invoices.dueDate} < current_date)::int`,
        outstandingAmount: sql`coalesce(sum(case when ${invoices.status} != 'PAID' and ${invoices.balance} > 0 then ${invoices.balance} else 0 end), 0)::numeric`,
        priorInvoicesOutstandingNow: sql`coalesce(sum(case when ${invoices.issuedAt} < date_trunc('month', now()) and ${invoices.status} != 'PAID' and ${invoices.balance} > 0 then ${invoices.balance} else 0 end), 0)::numeric`,
        collectedAmount: sql`coalesce(sum(${invoices.amountPaid}), 0)::numeric`,
      })
      .from(invoices)
      .leftJoin(students, eq(students.id, invoices.studentId))
      .where(invoiceWhere),
    db
      .select({
        allocatedThisMonthOnPriorInvoices: sql`coalesce(sum(case when ${invoices.issuedAt} < date_trunc('month', now()) and ${paymentAllocations.allocatedAt} >= date_trunc('month', now()) then ${paymentAllocations.amount} else 0 end), 0)::numeric`,
      })
      .from(paymentAllocations)
      .innerJoin(invoices, eq(invoices.id, paymentAllocations.invoiceId))
      .leftJoin(students, eq(students.id, invoices.studentId))
      .where(allocationWhere),
    db
      .select({
        totalTitles: sql`count(*)::int`,
        totalCopies: sql`coalesce(sum(${libraryBooks.totalCopies}), 0)::int`,
        availableCopies: sql`coalesce(sum(${libraryBooks.availableCopies}), 0)::int`,
        previousMonthCopies: sql`coalesce(sum(case when ${libraryBooks.createdAt} < date_trunc('month', now()) then ${libraryBooks.totalCopies} else 0 end), 0)::int`,
      })
      .from(libraryBooks)
      .where(libraryBookWhere),
    db
      .select({
        booksIssued: sql`count(*) filter (where ${libraryLoans.status} in ('ISSUED', 'OVERDUE'))::int`,
        overdueReturns: sql`count(*) filter (where ${libraryLoans.status} = 'OVERDUE' or (${libraryLoans.status} = 'ISSUED' and ${libraryLoans.dueDate} < current_date))::int`,
      })
      .from(libraryLoans)
      .where(libraryLoanWhere),
  ]);

  const totalStudents = Number(studentStats?.totalStudents ?? 0);
  const previousMonthStudents = Number(studentStats?.previousMonthStudents ?? 0);
  const activeTeachers = Number(teacherStats?.activeTeachers ?? 0);
  const previousMonthActiveTeachers = Number(
    teacherStats?.previousMonthActiveTeachers ?? 0,
  );
  const pendingAdmissions = Number(admissionStats?.pendingAdmissions ?? 0);
  const previousMonthPendingAdmissions = Number(
    admissionStats?.previousMonthPendingAdmissions ?? 0,
  );
  const totalLibraryCopies = Number(libraryBookStats?.totalCopies ?? 0);
  const previousMonthLibraryCopies = Number(
    libraryBookStats?.previousMonthCopies ?? 0,
  );
  const outstandingAmount =
    Number.parseFloat(feeStats?.outstandingAmount ?? "0") || 0;
  const previousMonthOutstanding =
    (Number.parseFloat(feeStats?.priorInvoicesOutstandingNow ?? "0") || 0) +
    (Number.parseFloat(
      priorAllocationStats?.allocatedThisMonthOnPriorInvoices ?? "0",
    ) || 0);

  const pendingFeeTrend = buildSummaryTrend(
    outstandingAmount,
    previousMonthOutstanding,
    {
      polarity: "down-good",
      unit: "currency",
      newLabel: "new balances this month",
    },
  );

  const libraryTrend = buildSummaryTrend(
    totalLibraryCopies,
    previousMonthLibraryCopies,
    {
      polarity: "up-good",
      unit: "count",
      newLabel: "copies added this month",
    },
  );

  return {
    totalStudents,
    activeStudents: Number(studentStats?.activeStudents ?? 0),
    totalTeachers: Number(teacherStats?.totalTeachers ?? 0),
    activeTeachers,
    totalStaff: Number(staffStats?.totalStaff ?? 0),
    activeUsers: Number(userStats?.activeUsers ?? 0),
    pendingAdmissions,
    totalAdmissions: Number(admissionStats?.totalAdmissions ?? 0),
    library: {
      totalTitles: Number(libraryBookStats?.totalTitles ?? 0),
      totalCopies: totalLibraryCopies,
      availableCopies: Number(libraryBookStats?.availableCopies ?? 0),
      booksIssued: Number(libraryLoanStats?.booksIssued ?? 0),
      overdueReturns: Number(libraryLoanStats?.overdueReturns ?? 0),
    },
    pendingFeePayments: {
      pendingCount: Number(feeStats?.pendingCount ?? 0),
      overdueCount: Number(feeStats?.overdueCount ?? 0),
      outstandingAmount,
      collectedAmount: Number.parseFloat(feeStats?.collectedAmount ?? "0") || 0,
      trend: pendingFeeTrend,
    },
    trends: {
      totalStudents: buildSummaryTrend(totalStudents, previousMonthStudents, {
        polarity: "up-good",
        unit: "count",
        newLabel: "new this month",
      }),
      activeTeachers: buildSummaryTrend(
        activeTeachers,
        previousMonthActiveTeachers,
        {
          polarity: "up-good",
          unit: "count",
          newLabel: "added this month",
        },
      ),
      pendingFeePayments: pendingFeeTrend,
      pendingAdmissions: buildSummaryTrend(
        pendingAdmissions,
        previousMonthPendingAdmissions,
        {
          polarity: "neutral",
          unit: "count",
          newLabel: "new this month",
        },
      ),
      library: libraryTrend,
    },
  };
}

export class SchoolService {
  static async listBranches(schoolId, actor) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    return getDatabase()
      .select()
      .from(schoolBranches)
      .where(eq(schoolBranches.schoolId, schoolId))
      .orderBy(asc(schoolBranches.name));
  }

  static async addBranch(
    schoolId,
    input,
    actor,
    documents = {},
    { ipAddress, userAgent } = {},
  ) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const requiredBranchDocuments = [
      "registrationCertificate",
      "fireSafetyCertificate",
    ];
    const missingRequiredDocuments = requiredBranchDocuments.filter(
      (documentType) => !documents[documentType],
    );
    if (missingRequiredDocuments.length) {
      throw new BadRequestError(
        "Registration certificate and fire safety certificate are required for each branch.",
      );
    }

    const database = getDatabase();
    for (const [documentType, file] of Object.entries(documents)) {
      if (
        !Object.hasOwn(branchDocumentLabels, documentType) ||
        !file ||
        !documentExtensions[file.mimetype] ||
        file.size > 10 * 1024 * 1024 ||
        !file.buffer?.length ||
        !hasValidDocumentSignature(file)
      ) {
        throw new BadRequestError(
          `The uploaded ${branchDocumentLabels[documentType] ?? "branch document"} is invalid. Use a PDF, PNG, or JPG file up to 10 MB.`,
        );
      }
    }

    const branchId = randomUUID();
    const uploadedObjects = [];
    let branch;
    try {
      const storedDocuments = [];
      for (const [documentType, file] of Object.entries(documents)) {
        const objectKey = await uploadSchoolDocument(
          schoolId,
          { ...file, mimeType: file.mimetype },
          documentExtensions[file.mimetype],
          `branch-${branchId}-${documentType}`,
        );
        uploadedObjects.push(objectKey);
        storedDocuments.push({
          id: randomUUID(),
          schoolId,
          branchId,
          documentType,
          originalName: safeOriginalName(file),
          contentType: file.mimetype,
          objectKey,
        });
      }

      branch = await database.transaction(async (tx) => {
        const [school] = await tx
          .select({
            id: schools.id,
            isActive: schools.isActive,
            schoolName: schools.schoolName,
            schoolType: schools.schoolType,
            schoolLocation: schools.schoolLocation,
          })
          .from(schools)
          .where(eq(schools.id, schoolId))
          .for("update")
          .limit(1);
        if (!school) throw new NotFoundError("School not found");
        if (!school.isActive)
          throw new BadRequestError("The school account is inactive");

        if (school.schoolType === "standalone") {
          const existingBranches = await tx
            .select({ id: schoolBranches.id })
            .from(schoolBranches)
            .where(eq(schoolBranches.schoolId, schoolId))
            .limit(1);
          if (!existingBranches.length) {
            const [primaryAdmin] = await tx
              .select({
                name: schoolOwnerships.schoolAdminName,
                email: schoolOwnerships.schoolAdminEmail,
                mobile: schoolOwnerships.schoolAdminMobile,
                alternativeMobile: schoolOwnerships.alternativeMobile,
              })
              .from(schoolOwnerships)
              .where(
                and(
                  eq(schoolOwnerships.schoolId, schoolId),
                  eq(schoolOwnerships.isPrimary, true),
                ),
              )
              .limit(1);
            await tx.insert(schoolBranches).values({
              id: randomUUID(),
              schoolId,
              ...standaloneCampusBranch(school, primaryAdmin),
            });
          }
        }

        const [createdBranch] = await tx
          .insert(schoolBranches)
          .values({ id: branchId, schoolId, ...input })
          .returning();
        if (storedDocuments.length) {
          await tx.insert(schoolDocuments).values(storedDocuments);
        }
        await tx
          .update(schools)
          .set({ schoolType: "multi-branch", updatedAt: new Date() })
          .where(eq(schools.id, schoolId));
        return createdBranch;
      });
    } catch (error) {
      const cleanupErrors = [];
      for (const objectKey of uploadedObjects) {
        try {
          await deleteSchoolDocument(objectKey);
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError);
        }
      }
      if (cleanupErrors.length) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          "Adding the branch failed and uploaded documents could not all be removed.",
        );
      }
      if (isSchoolContactEmailConflict(error)) {
        throw new BadRequestError(
          "This email is already used by a school or branch contact.",
        );
      }
      throw error;
    }
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "SchoolBranch",
      entityId: branch.id,
      ipAddress,
      userAgent,
      metadata: {
        name: branch.name,
        documents: Object.keys(documents),
      },
    });
    return this.getById(schoolId, actor);
  }

  static async create(input, actor, { ipAddress, userAgent } = {}) {
    try {
      const [school] = await getDatabase().transaction(async (tx) => {
        const schoolCode = await generateSchoolCode(tx, input.name);
        const [created] = await tx
          .insert(schools)
          .values({
            id: randomUUID(),
            schoolName: input.name.toUpperCase(),
            schoolSlug: input.slug,
            schoolCode,
            schoolNemisNo: input.schoolNemisNo || null,
            schoolKraPin: input.schoolKraPin || null,
            schoolMotto: input.motto ?? "",
            visionStatement: input.vision ?? "",
            missionStatement: input.mission ?? "",
            schoolType: "standalone",
            schoolLocation: {
              area: input.city ?? "",
              county: input.county ?? "",
              postalCode: input.postalCode ?? "",
            },
            officialPhone: input.phone ?? "",
            schoolEmail: input.email ?? "",
            website: input.website ?? "",
            headOfficeAddress: input.address ?? "",
          })
          .returning();
        await tx
          .insert(schoolSettings)
          .values({ id: randomUUID(), schoolId: created.id })
          .onConflictDoNothing();
        return [created];
      });
      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        entityType: "School",
        entityId: school.id,
        metadata: {
          name: school.schoolName,
          slug: school.schoolSlug,
          schoolCode: school.schoolCode,
        },
        ipAddress,
        userAgent,
      });
      return schoolView(school);
    } catch (error) {
      if (isSchoolContactEmailConflict(error)) {
        throw new BadRequestError(
          "This email is already used by a school or branch contact.",
        );
      }
      if (isUniqueConstraintError(error)) {
        throw new BadRequestError(
          "School name identifiers or code already exist",
        );
      }
      throw error;
    }
  }

  static async list({ page = 1, pageSize = 50, search, isActive, actor } = {}) {
    const filters = [];
    if (actor?.role !== "SUPER_ADMIN") {
      if (actor?.role !== "ADMIN" || !actor.schoolId) {
        throw new ForbiddenError(
          "School directory access requires a school or platform administrator.",
        );
      }
      filters.push(eq(schools.id, actor.schoolId));
    }
    if (typeof isActive === "boolean")
      filters.push(eq(schools.isActive, isActive));
    if (search) {
      const term = `%${search}%`;
      filters.push(
        or(
          ilike(schools.schoolName, term),
          ilike(schools.schoolSlug, term),
          ilike(schools.schoolCode, term),
        ),
      );
    }
    const where = filters.length ? and(...filters) : undefined;
    const database = getDatabase();
    const registeredTotal =
      actor?.role === "SUPER_ADMIN"
        ? sql`(select count(*) from ${schools})`
        : sql`(select count(*) from ${schools} where ${schools.id} = ${actor.schoolId})`;
    const multiBranchTotal =
      actor?.role === "SUPER_ADMIN"
        ? sql`(select count(*) from ${schools} where ${schools.schoolType} = 'multi-branch')`
        : sql`(select count(*) from ${schools} where ${schools.id} = ${actor.schoolId} and ${schools.schoolType} = 'multi-branch')`;
    const rows = await database
      .select({
        ...getTableColumns(schools),
        total: sql`count(*) over()`,
        registeredTotal,
        multiBranchTotal,
      })
      .from(schools)
      .where(where)
      .orderBy(asc(schools.schoolName))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const summary =
      rows[0] ??
      (
        await database.execute(sql`
          SELECT
            (SELECT count(*) FROM ${schools} ${
              where ? sql`WHERE ${where}` : sql.empty()
            }) AS total,
            ${registeredTotal} AS "registeredTotal",
            ${multiBranchTotal} AS "multiBranchTotal"
        `)
      ).rows[0];
    const {
      total = 0,
      registeredTotal: registeredCount = 0,
      multiBranchTotal: multiBranchCount = 0,
    } = summary;
    const schoolIds = rows.map((school) => school.id);
    const [counts, branchRows, primaryAdminRows] = await Promise.all([
      schoolCounts(database, schoolIds),
      schoolIds.length
        ? database
            .select()
            .from(schoolBranches)
            .where(inArray(schoolBranches.schoolId, schoolIds))
            .orderBy(asc(schoolBranches.name))
        : [],
      schoolIds.length
        ? database
            .select({
              schoolId: schoolOwnerships.schoolId,
              name: schoolOwnerships.schoolAdminName,
              email: schoolOwnerships.schoolAdminEmail,
              mobile: schoolOwnerships.schoolAdminMobile,
              alternativeMobile: schoolOwnerships.alternativeMobile,
            })
            .from(schoolOwnerships)
            .where(
              and(
                inArray(schoolOwnerships.schoolId, schoolIds),
                eq(schoolOwnerships.isPrimary, true),
              ),
            )
        : [],
    ]);
    const branchesBySchool = new Map(schoolIds.map((id) => [id, []]));
    const primaryAdminsBySchool = new Map(
      primaryAdminRows.map(({ schoolId, ...admin }) => [schoolId, admin]),
    );
    branchRows.forEach((branch) =>
      branchesBySchool.get(branch.schoolId).push(branch),
    );
    const schoolRows = rows.map((row) => ({
      ...schoolView(row, counts.get(row.id), branchesBySchool.get(row.id)),
      primaryAdmin: primaryAdminsBySchool.get(row.id) ?? null,
    }));
    return {
      schools: schoolRows,
      total: Number(total),
      page,
      pageSize,
      totalPages: Math.ceil(Number(total) / pageSize),
      summary: {
        registeredSchools: Number(registeredCount),
        multiBranchSchools: Number(multiBranchCount),
      },
    };
  }

  static async getById(schoolId, actor) {
    if (!["ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"].includes(actor.role)) {
      throw new ForbiddenError(
        "Only school and branch administrators can access school details",
      );
    }
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const [school] = await getDatabase()
      .select()
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    const database = getDatabase();
    if (actor.role === "BRANCH_ADMIN") {
      if (!actor.branchId)
        throw new ForbiddenError("Branch administrator has no assigned branch");
      const [branch] = await database
        .select()
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, actor.branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch)
        throw new NotFoundError("The assigned branch could not be found");
      return {
        ...schoolView(school, { branches: 1 }, [branch]),
        ownerships: [],
        primaryAdmin: {
          name: branch.branchAdminName,
          email: branch.branchAdminEmail,
          mobile: branch.branchAdminMobile,
          title: actor.branchAdminTitle,
        },
        logoUrl: await getSchoolLogoUrl(school.logoObjectKey),
        documents: [],
        branches: [
          {
            ...branch,
            branchAdminTitle: actor.branchAdminTitle,
            documents: [],
          },
        ],
      };
    }
    const [counts, branches, ownerships, documents, logoUrl] =
      await Promise.all([
        schoolCount(database, schoolId),
        this.listBranches(schoolId, actor),
        database
          .select()
          .from(schoolOwnerships)
          .where(eq(schoolOwnerships.schoolId, schoolId))
          .orderBy(
            desc(schoolOwnerships.isPrimary),
            asc(schoolOwnerships.createdAt),
          ),
        database
          .select()
          .from(schoolDocuments)
          .where(eq(schoolDocuments.schoolId, schoolId))
          .orderBy(asc(schoolDocuments.createdAt)),
        getSchoolLogoUrl(school.logoObjectKey),
      ]);
    const documentDetails = await Promise.all(
      documents.map(async (document) => ({
        id: document.id,
        branchId: document.branchId,
        documentType: document.documentType,
        label:
          (document.branchId
            ? branchDocumentLabels[document.documentType]
            : schoolDocumentLabels[document.documentType]) ??
          "School supporting document",
        originalName: document.originalName,
        contentType: document.contentType,
        createdAt: document.createdAt,
        url: await getSchoolDocumentUrl(document.objectKey),
      })),
    );
    const primaryOwnership = ownerships.find(
      (ownership) => ownership.isPrimary,
    );
    return {
      ...schoolView(school, counts, branches),
      ownerships,
      primaryAdmin: primaryOwnership
        ? {
            name: primaryOwnership.schoolAdminName,
            email: primaryOwnership.schoolAdminEmail,
            mobile: primaryOwnership.schoolAdminMobile,
            alternativeMobile: primaryOwnership.alternativeMobile,
          }
        : null,
      logoUrl,
      documents: documentDetails.filter(({ branchId }) => !branchId),
      branches: branches.map((branch) => ({
        ...branch,
        documents: documentDetails.filter(
          (document) => document.branchId === branch.id,
        ),
      })),
    };
  }

  static async getOverview(schoolId, actor, { branchId } = {}) {
    if (!["ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"].includes(actor.role)) {
      throw new ForbiddenError(
        "Only school and branch administrators can access school details",
      );
    }
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }

    const database = getDatabase();
    const [school] = await database
      .select()
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    if (actor.role === "BRANCH_ADMIN" && !actor.branchId) {
      throw new ForbiddenError("Branch administrator has no assigned branch");
    }

    const branchQuery =
      actor.role === "BRANCH_ADMIN"
        ? database
            .select()
            .from(schoolBranches)
            .where(
              and(
                eq(schoolBranches.id, actor.branchId),
                eq(schoolBranches.schoolId, schoolId),
              ),
            )
            .limit(1)
        : database
            .select()
            .from(schoolBranches)
            .where(eq(schoolBranches.schoolId, schoolId))
            .orderBy(asc(schoolBranches.name));
    const primaryAdminQuery =
      actor.role === "BRANCH_ADMIN"
        ? Promise.resolve([])
        : database
            .select({
              name: schoolOwnerships.schoolAdminName,
              email: schoolOwnerships.schoolAdminEmail,
              mobile: schoolOwnerships.schoolAdminMobile,
              alternativeMobile: schoolOwnerships.alternativeMobile,
            })
            .from(schoolOwnerships)
            .where(
              and(
                eq(schoolOwnerships.schoolId, schoolId),
                eq(schoolOwnerships.isPrimary, true),
              ),
            )
            .limit(1);
    const [branches, primaryAdmins] = await Promise.all([
      branchQuery,
      primaryAdminQuery,
    ]);

    if (actor.role === "BRANCH_ADMIN" && !branches.length) {
      throw new NotFoundError("The assigned branch could not be found");
    }

    const requestedBranchId =
      branchId && branchId !== "all" && branches.some((b) => b.id === branchId)
        ? branchId
        : null;
    const scopedBranchId =
      actor.role === "BRANCH_ADMIN" ? actor.branchId : requestedBranchId;
    const summaryMetrics = await schoolOverviewSummary(
      database,
      schoolId,
      scopedBranchId,
    );

    const counts = {
      students: summaryMetrics.totalStudents,
      teachers: summaryMetrics.totalTeachers,
      activeTeachers: summaryMetrics.activeTeachers,
      staff: summaryMetrics.totalStaff,
      users: summaryMetrics.activeUsers,
      branches: branches.length,
    };

    const result = {
      ...schoolView(school, counts, branches),
      summary: {
        ...summaryMetrics,
        branchCount: branches.length,
      },
      primaryAdmin:
        actor.role === "BRANCH_ADMIN"
          ? {
              name: branches[0].branchAdminName,
              email: branches[0].branchAdminEmail,
              mobile: branches[0].branchAdminMobile,
              title: actor.branchAdminTitle,
            }
          : (primaryAdmins[0] ?? null),
    };

    if (actor.role === "BRANCH_ADMIN") {
      result.branches = branches.map((branch) => ({
        ...branch,
        branchAdminTitle: actor.branchAdminTitle,
      }));
    }

    return result;
  }

  static async getUpcomingEvents(
    schoolId,
    actor,
    { date, fromDate, toDate, limit } = {},
  ) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const database = getDatabase();
    const [school] = await database
      .select({ id: schools.id })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");

    return fetchSchoolUpcomingEvents(database, schoolId, {
      date,
      fromDate,
      toDate,
      limit,
    });
  }

  static async update(schoolId, input, actor, { ipAddress, userAgent } = {}) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const editableProfileFields = new Set([
      "motto",
      "schoolMotto",
      "vision",
      "visionStatement",
      "mission",
      "missionStatement",
      "address",
      "headOfficeAddress",
      "city",
      "county",
      "postalCode",
      "website",
      "schoolLocation",
      "branches",
      "ownerships",
    ]);
    const scopedInput =
      actor.role === "SUPER_ADMIN"
        ? input
        : Object.fromEntries(
            Object.entries(input).filter(([field]) =>
              editableProfileFields.has(field),
            ),
          );
    const data = mapSchoolPatch(scopedInput);
    const hasRelatedUpdates =
      scopedInput.branches !== undefined ||
      scopedInput.ownerships !== undefined;
    if (Object.keys(data).length === 1 && !hasRelatedUpdates) {
      throw new ForbiddenError(
        "Only super admins can change the school name, email, phone, slug, or active status",
      );
    }
    try {
      const database = getDatabase();
      await database.transaction(async (tx) => {
        const [school] = await tx
          .update(schools)
          .set(data)
          .where(eq(schools.id, schoolId))
          .returning({ id: schools.id });
        if (!school) throw new NotFoundError("School not found");

        if (scopedInput.branches !== undefined) {
          const currentBranches = await tx
            .select({ id: schoolBranches.id })
            .from(schoolBranches)
            .where(eq(schoolBranches.schoolId, schoolId));
          const currentBranchIds = new Set(currentBranches.map(({ id }) => id));
          for (const { id, ...branch } of scopedInput.branches) {
            if (id && !currentBranchIds.has(id)) {
              throw new BadRequestError(
                "A branch in this update does not belong to this school.",
              );
            }
            if (id) {
              await tx
                .update(schoolBranches)
                .set(branch)
                .where(
                  and(
                    eq(schoolBranches.id, id),
                    eq(schoolBranches.schoolId, schoolId),
                  ),
                );
            } else {
              await tx
                .insert(schoolBranches)
                .values({ id: randomUUID(), schoolId, ...branch });
            }
          }
        }

        if (scopedInput.ownerships !== undefined) {
          const currentOwnerships = await tx
            .select({ id: schoolOwnerships.id })
            .from(schoolOwnerships)
            .where(eq(schoolOwnerships.schoolId, schoolId));
          const currentOwnershipIds = new Set(
            currentOwnerships.map(({ id }) => id),
          );
          for (const { id } of scopedInput.ownerships) {
            if (id && !currentOwnershipIds.has(id)) {
              throw new BadRequestError(
                "An ownership record in this update does not belong to this school.",
              );
            }
          }
          await tx
            .update(schoolOwnerships)
            .set({ isPrimary: false })
            .where(eq(schoolOwnerships.schoolId, schoolId));
          for (const [index, ownership] of scopedInput.ownerships.entries()) {
            const { id, ...fields } = ownership;
            const values = { ...fields, isPrimary: index === 0 };
            if (id) {
              await tx
                .update(schoolOwnerships)
                .set(values)
                .where(
                  and(
                    eq(schoolOwnerships.id, id),
                    eq(schoolOwnerships.schoolId, schoolId),
                  ),
                );
            } else {
              await tx
                .insert(schoolOwnerships)
                .values({ id: randomUUID(), schoolId, ...values });
            }
          }
        }
      });
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "School",
        entityId: schoolId,
        metadata: { fields: Object.keys(input) },
        ipAddress,
        userAgent,
      });
      return this.getById(schoolId, actor);
    } catch (error) {
      if (isSchoolContactEmailConflict(error)) {
        throw new BadRequestError(
          "This email is already used by a school or branch contact.",
        );
      }
      if (isUniqueConstraintError(error)) {
        throw new BadRequestError(
          "School slug or payment identifier already exists",
        );
      }
      throw error;
    }
  }

  static async updateLogo(
    schoolId,
    file,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    if (!file) throw new BadRequestError("Choose a school logo to upload.");
    const extensions = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
    };
    const extension = extensions[file.mimetype];
    const validSignature =
      file.mimetype === "image/png"
        ? file.buffer
            .subarray(0, 8)
            .equals(
              Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            )
        : file.mimetype === "image/jpeg"
          ? file.buffer[0] === 0xff &&
            file.buffer[1] === 0xd8 &&
            file.buffer[2] === 0xff
          : file.buffer.toString("ascii", 0, 4) === "RIFF" &&
            file.buffer.toString("ascii", 8, 12) === "WEBP";
    if (!extension || !validSignature) {
      throw new BadRequestError(
        "Choose a valid PNG, JPEG, or WebP school logo.",
      );
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new BadRequestError("School logo must be 2 MB or smaller.");
    }
    const [school] = await getDatabase()
      .select({ logoObjectKey: schools.logoObjectKey })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");

    const newKey = await uploadSchoolLogo(schoolId, file, extension);
    try {
      await getDatabase()
        .update(schools)
        .set({
          logoObjectKey: newKey,
          logoContentType: file.mimetype,
          updatedAt: new Date(),
        })
        .where(eq(schools.id, schoolId));
    } catch (error) {
      await deleteSchoolLogo(newKey);
      throw error;
    }
    if (school.logoObjectKey) await deleteSchoolLogo(school.logoObjectKey);
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "School",
      entityId: schoolId,
      metadata: { fields: ["logo"] },
      ipAddress,
      userAgent,
    });
    return this.getById(schoolId, actor);
  }

  static async removeLogo(schoolId, actor, { ipAddress, userAgent } = {}) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const [school] = await getDatabase()
      .select({ logoObjectKey: schools.logoObjectKey })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    await getDatabase()
      .update(schools)
      .set({
        logoObjectKey: null,
        logoContentType: null,
        updatedAt: new Date(),
      })
      .where(eq(schools.id, schoolId));
    if (school.logoObjectKey) await deleteSchoolLogo(school.logoObjectKey);
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "School",
      entityId: schoolId,
      metadata: { fields: ["logo"] },
      ipAddress,
      userAgent,
    });
    return this.getById(schoolId, actor);
  }

  static async getSettings(schoolId, actor) {
    await this.getById(schoolId, actor);
    const database = getDatabase();
    await database
      .insert(schoolSettings)
      .values({ id: randomUUID(), schoolId })
      .onConflictDoNothing();
    const [settings] = await database
      .select({
        schoolId: schoolSettings.schoolId,
        mpesaShortcode: schoolSettings.mpesaShortcode,
        mpesaEnabled: schoolSettings.mpesaEnabled,
        createdAt: schoolSettings.createdAt,
        updatedAt: schoolSettings.updatedAt,
      })
      .from(schoolSettings)
      .where(eq(schoolSettings.schoolId, schoolId))
      .limit(1);
    return settings;
  }

  static async updateSettings(
    schoolId,
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    await this.getById(schoolId, actor);
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const [settings] = await getDatabase()
      .insert(schoolSettings)
      .values({ id: randomUUID(), schoolId, ...input })
      .onConflictDoUpdate({
        target: schoolSettings.schoolId,
        set: { ...input, updatedAt: new Date() },
      })
      .returning({
        schoolId: schoolSettings.schoolId,
        mpesaShortcode: schoolSettings.mpesaShortcode,
        mpesaEnabled: schoolSettings.mpesaEnabled,
        createdAt: schoolSettings.createdAt,
        updatedAt: schoolSettings.updatedAt,
      });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "SchoolSettings",
      entityId: schoolId,
      metadata: { fields: Object.keys(input) },
      ipAddress,
      userAgent,
    });
    return settings;
  }
}
