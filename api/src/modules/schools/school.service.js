import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  parents,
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
import { generateSchoolCode } from "../../shared/school-code.js";
import {
  deleteSchoolLogo,
  getSchoolDocumentUrl,
  getSchoolLogoUrl,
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

function isUniqueConstraintError(error) {
  return error?.code === "23505";
}

export function standaloneCampusBranch(school) {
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
  const [userRows, teacherRows, staffRows, studentRows, parentRows] =
    await Promise.all([
      db
        .select({ schoolId: users.schoolId, total: count() })
        .from(users)
        .where(inArray(users.schoolId, ids))
        .groupBy(users.schoolId),
      db
        .select({ schoolId: teachers.schoolId, total: count() })
        .from(teachers)
        .where(inArray(teachers.schoolId, ids))
        .groupBy(teachers.schoolId),
      db
        .select({ schoolId: staff.schoolId, total: count() })
        .from(staff)
        .where(inArray(staff.schoolId, ids))
        .groupBy(staff.schoolId),
      db
        .select({ schoolId: students.schoolId, total: count() })
        .from(students)
        .where(inArray(students.schoolId, ids))
        .groupBy(students.schoolId),
      db
        .select({ schoolId: parents.schoolId, total: count() })
        .from(parents)
        .where(inArray(parents.schoolId, ids))
        .groupBy(parents.schoolId),
    ]);
  const bySchool = new Map(
    ids.map((id) => [
      id,
      { users: 0, teachers: 0, staff: 0, students: 0, parents: 0 },
    ]),
  );
  for (const [key, rows] of [
    ["users", userRows],
    ["teachers", teacherRows],
    ["staff", staffRows],
    ["students", studentRows],
    ["parents", parentRows],
  ]) {
    rows.forEach(({ schoolId, total }) => {
      bySchool.get(schoolId)[key] = Number(total);
    });
  }
  return bySchool;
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
    { ipAddress, userAgent } = {},
  ) {
    if (actor.role !== "SUPER_ADMIN" && actor.schoolId !== schoolId) {
      throw new ForbiddenError("You do not have access to this school");
    }
    const database = getDatabase();
    const branch = await database.transaction(async (tx) => {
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
          await tx.insert(schoolBranches).values({
            id: randomUUID(),
            schoolId,
            ...standaloneCampusBranch(school),
          });
        }
      }

      const [createdBranch] = await tx
        .insert(schoolBranches)
        .values({ id: randomUUID(), schoolId, ...input })
        .returning();
      await tx
        .update(schools)
        .set({ schoolType: "multi-branch", updatedAt: new Date() })
        .where(eq(schools.id, schoolId));
      return createdBranch;
    });
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "SchoolBranch",
      entityId: branch.id,
      ipAddress,
      userAgent,
      metadata: { name: branch.name },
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
    const [rows, [{ total }], [{ registeredTotal }], [{ multiBranchTotal }]] =
      await Promise.all([
        database
          .select()
          .from(schools)
          .where(where)
          .orderBy(asc(schools.schoolName))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        database.select({ total: count() }).from(schools).where(where),
        database
          .select({ registeredTotal: count() })
          .from(schools)
          .where(
            actor?.role === "SUPER_ADMIN"
              ? undefined
              : eq(schools.id, actor.schoolId),
          ),
        database
          .select({ multiBranchTotal: count() })
          .from(schools)
          .where(
            actor?.role === "SUPER_ADMIN"
              ? eq(schools.schoolType, "multi-branch")
              : and(
                  eq(schools.id, actor.schoolId),
                  eq(schools.schoolType, "multi-branch"),
                ),
          ),
      ]);
    const schoolIds = rows.map((school) => school.id);
    const [counts, branchRows] = await Promise.all([
      schoolCounts(database, schoolIds),
      schoolIds.length
        ? database
            .select()
            .from(schoolBranches)
            .where(inArray(schoolBranches.schoolId, schoolIds))
            .orderBy(asc(schoolBranches.name))
        : [],
    ]);
    const branchesBySchool = new Map(schoolIds.map((id) => [id, []]));
    branchRows.forEach((branch) =>
      branchesBySchool.get(branch.schoolId).push(branch),
    );
    const schoolRows = rows.map((row) =>
      schoolView(row, counts.get(row.id), branchesBySchool.get(row.id)),
    );
    return {
      schools: schoolRows,
      total: Number(total),
      page,
      pageSize,
      totalPages: Math.ceil(Number(total) / pageSize),
      summary: {
        registeredSchools: Number(registeredTotal),
        multiBranchSchools: Number(multiBranchTotal),
      },
    };
  }

  static async getById(schoolId, actor) {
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
    const [counts, branches, ownerships, documents, logoUrl] =
      await Promise.all([
        schoolCounts(database, [schoolId]),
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
        documentType: document.documentType,
        label:
          schoolDocumentLabels[document.documentType] ??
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
      ...schoolView(school, counts.get(schoolId), branches),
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
      documents: documentDetails,
    };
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
      if (error?.code === "23505") {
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
