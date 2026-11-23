import argon2 from "../../shared/argon2.js";
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, eq, ilike, inArray, isNull, isNotNull, or, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  employeeNumbers,
  parentStudents,
  parents,
  refreshSessions,
  schoolBranches,
  schools,
  staff,
  students,
  teachers,
  users,
} from "../../db/schema.js";
import { env } from "../../config/env.js";
import { recordAudit } from "../../shared/audit.js";
import { sendTemporaryCredentials } from "../../shared/email.js";
import { unwrapDatabaseError } from "../../shared/school-contact-email.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import { resolveSchoolId } from "../../shared/ownership.js";
import { schoolInitials } from "../../shared/sequences.js";

function generateTemporaryPassword(schoolCode) {
  return `SMIS-${schoolCode}-${randomBytes(12).toString("base64url")}`;
}

const PROFILE_ROLE_GROUPS = {
  EMPLOYEE: ["TEACHER", "STAFF", "MANAGER", "BURSAR"],
  STUDENT: ["STUDENT"],
  PARENT: ["PARENT"],
  ADMINISTRATION: ["ADMIN", "BRANCH_ADMIN"],
};

export function isRoleCompatibleWithProfile(profileType, role) {
  return PROFILE_ROLE_GROUPS[profileType]?.includes(role) || false;
}

export class UserService {
  static async findManagedUser(userId, actor, database) {
    const [target] = await database
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.schoolId, actor.schoolId)))
      .limit(1);
    if (!target) throw new NotFoundError("User not found");
    if (
      target.role === "SUPER_ADMIN" ||
      (target.role === "ADMIN" && actor.role !== "SUPER_ADMIN")
    ) {
      throw new ForbiddenError("You cannot manage this account");
    }
    if (actor.role === "BRANCH_ADMIN") {
      if (
        !actor.branchId ||
        target.branchId !== actor.branchId ||
        !["TEACHER", "STAFF", "STUDENT"].includes(target.role)
      ) {
        throw new ForbiddenError(
          "Branch administrators can only manage people assigned to their branch",
        );
      }
    }
    if (target.id === actor.id && actor.role === "SUPER_ADMIN") {
      throw new ForbiddenError(
        "You cannot change your own account through user management",
      );
    }
    return target;
  }

  static async getAccountDetails(userId, actor) {
    const database = getDatabase();
    const target = await this.findManagedUser(userId, actor, database);
    const [teacher, staffProfile, student, parent, branch] = await Promise.all([
      database
        .select({
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          employeeKey: teachers.employeeKey,
          hireDate: teachers.hireDate,
        })
        .from(teachers)
        .where(and(eq(teachers.userId, target.id), eq(teachers.schoolId, actor.schoolId)))
        .limit(1),
      database
        .select({
          firstName: staff.firstName,
          middleName: staff.middleName,
          lastName: staff.lastName,
          employeeKey: staff.employeeKey,
          department: staff.department,
          jobTitle: staff.jobTitle,
          hireDate: staff.hireDate,
        })
        .from(staff)
        .where(and(eq(staff.userId, target.id), eq(staff.schoolId, actor.schoolId)))
        .limit(1),
      database
        .select({
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
          isSuspended: students.isSuspended,
          dateOfBirth: students.dateOfBirth,
          gender: students.gender,
          admissionDate: students.admissionDate,
          isActive: students.isActive,
        })
        .from(students)
        .where(and(eq(students.userId, target.id), eq(students.schoolId, actor.schoolId)))
        .limit(1),
      database
        .select({
          id: parents.id,
          firstName: parents.firstName,
          middleName: parents.middleName,
          lastName: parents.lastName,
          relation: parents.relation,
          phone: parents.phone,
        })
        .from(parents)
        .where(and(eq(parents.userId, target.id), eq(parents.schoolId, actor.schoolId)))
        .limit(1),
      target.branchId
        ? database
            .select({ name: schoolBranches.name })
            .from(schoolBranches)
            .where(
              and(
                eq(schoolBranches.id, target.branchId),
                eq(schoolBranches.schoolId, actor.schoolId),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
    ]);
    const parentStudentRows = parent[0]
      ? await database
          .select({
            id: students.id,
            firstName: students.firstName,
            middleName: students.middleName,
            lastName: students.lastName,
            admissionNo: students.admissionNo,
          })
          .from(parentStudents)
          .innerJoin(students, eq(parentStudents.studentId, students.id))
          .where(
            and(
              eq(parentStudents.parentId, parent[0].id),
              eq(students.schoolId, actor.schoolId),
            ),
          )
      : [];
    const employeeProfile = teacher[0] || staffProfile[0];
    const personProfile =
      employeeProfile || student[0]
        ? employeeProfile || student[0]
        : parent[0]
          ? {
              firstName: parent[0].firstName,
              middleName: parent[0].middleName,
              lastName: parent[0].lastName,
              relation: parent[0].relation,
              phone: parent[0].phone,
              children: parentStudentRows,
            }
          : null;
    const [employeeNumber] = employeeProfile?.employeeKey
      ? await database
          .select({ employeeNo: employeeNumbers.employeeNo })
          .from(employeeNumbers)
          .where(eq(employeeNumbers.ownerKey, employeeProfile.employeeKey))
          .limit(1)
      : [];
    const profile = employeeProfile
      ? {
          firstName: employeeProfile.firstName,
          middleName: employeeProfile.middleName,
          lastName: employeeProfile.lastName,
          ...(employeeProfile.hireDate
            ? { hireDate: employeeProfile.hireDate }
            : {}),
          ...(employeeProfile.department
            ? {
                department: employeeProfile.department,
                jobTitle: employeeProfile.jobTitle,
              }
            : {}),
          employeeNo: employeeNumber?.employeeNo || null,
        }
      : personProfile;

    return {
      id: target.id,
      fullName: target.fullName,
      username: target.username,
      email: target.email,
      phone: target.phone,
      role: target.role,
      schoolId: target.schoolId,
      branchId: target.branchId,
      branchName: branch[0]?.name || null,
      branchAdminTitle: target.branchAdminTitle,
      isActive: target.isActive,
      mustChangePassword: target.mustChangePassword,
      authProvider: target.authProvider,
      lastLoginAt: target.lastLoginAt,
      createdAt: target.createdAt,
      profile,
    };
  }

  static async updateAccount(
    userId,
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const database = getDatabase();
    const target = await this.findManagedUser(userId, actor, database);
    if (
      actor.role === "BRANCH_ADMIN" &&
      input.branchId !== undefined &&
      input.branchId !== actor.branchId
    ) {
      throw new ForbiddenError(
        "Branch administrators cannot move people between branches",
      );
    }
    const branchId =
      input.branchId === undefined
        ? input.role === "ADMIN"
          ? null
          : target.branchId
        : input.branchId;
    const nextRole = input.role ?? target.role;
    if (nextRole === "ADMIN" && branchId !== null) {
      throw new BadRequestError(
        "School administrator accounts cannot be assigned to a branch",
      );
    }
    if (
      actor.role === "BRANCH_ADMIN" &&
      ["MANAGER", "BURSAR", "ADMIN"].includes(nextRole)
    ) {
      throw new ForbiddenError(
        "Branch administrators cannot assign school-wide finance or administration roles",
      );
    }
    let profileType = "ADMINISTRATION";
    let parentProfileId = null;
    {
      const [teacherProfile, staffProfile, studentProfile, parentProfile] =
        await Promise.all([
          database
            .select({ id: teachers.id })
            .from(teachers)
            .where(
              and(
                eq(teachers.userId, target.id),
                eq(teachers.schoolId, actor.schoolId),
              ),
            )
            .limit(1),
          database
            .select({ id: staff.id })
            .from(staff)
            .where(
              and(
                eq(staff.userId, target.id),
                eq(staff.schoolId, actor.schoolId),
              ),
            )
            .limit(1),
          database
            .select({ id: students.id })
            .from(students)
            .where(
              and(
                eq(students.userId, target.id),
                eq(students.schoolId, actor.schoolId),
              ),
            )
            .limit(1),
          database
            .select({ id: parents.id })
            .from(parents)
            .where(
              and(
                eq(parents.userId, target.id),
                eq(parents.schoolId, actor.schoolId),
              ),
            )
            .limit(1),
        ]);
      const profileTypes = [
        teacherProfile.length ? "EMPLOYEE" : null,
        staffProfile.length ? "EMPLOYEE" : null,
        studentProfile.length ? "STUDENT" : null,
        parentProfile.length ? "PARENT" : null,
      ].filter(Boolean);
      if (profileTypes.length > 1) {
        throw new BadRequestError(
          "The account is linked to incompatible school profiles",
        );
      }
      profileType = profileTypes[0] || "ADMINISTRATION";
      parentProfileId = parentProfile[0]?.id || null;
    }
    const hasPersonProfile = [
      "EMPLOYEE",
      "STUDENT",
      "PARENT",
    ].includes(profileType);
    if (
      (input.relation !== undefined || input.studentIds !== undefined) &&
      !parentProfileId
    ) {
      throw new BadRequestError(
        "Relation and linked students can only be updated for parent accounts",
      );
    }
    if (hasPersonProfile && input.fullName !== undefined) {
      throw new BadRequestError(
        "Update employee names using firstName and lastName fields",
      );
    }
    if (!hasPersonProfile && input.firstName !== undefined) {
      throw new BadRequestError(
        "First and last name fields are only available for employee, student, and parent accounts",
      );
    }
    if (
      input.role !== undefined &&
      !isRoleCompatibleWithProfile(profileType, nextRole)
    ) {
      throw new BadRequestError(
        "The selected role is incompatible with this account's school profile",
      );
    }
    if (branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, branchId),
            eq(schoolBranches.schoolId, actor.schoolId),
          ),
        )
        .limit(1);
      if (!branch)
        throw new BadRequestError(
          "The selected branch does not belong to this school",
        );
    }
    if (nextRole === "BRANCH_ADMIN" && branchId === null) {
      throw new BadRequestError(
        "Branch administrators must remain assigned to a branch",
      );
    }
    const nextBranchAdminTitle =
      nextRole === "BRANCH_ADMIN"
        ? (input.branchAdminTitle ?? target.branchAdminTitle)
        : null;
    if (nextRole === "BRANCH_ADMIN" && !nextBranchAdminTitle) {
      throw new BadRequestError(
        "Branch administrators must have a designation",
      );
    }
    if (nextRole !== "BRANCH_ADMIN" && input.branchAdminTitle !== undefined) {
      throw new BadRequestError(
        "Branch administrator title can only be set for branch administrators",
      );
    }
    try {
      const updated = await database.transaction(async (tx) => {
        const scopeChanged =
          (input.role !== undefined && input.role !== target.role) ||
          (input.branchId !== undefined &&
            input.branchId !== target.branchId) ||
          (input.role === "ADMIN" && target.branchId !== null);
        const [user] = await tx
          .update(users)
          .set({
            ...(input.firstName !== undefined
              ? {
                  fullName: [input.firstName, input.middleName, input.lastName]
                    .filter(Boolean)
                    .join(" "),
                }
              : input.fullName !== undefined
                ? { fullName: input.fullName }
                : {}),
            ...(input.email !== undefined ? { email: input.email } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            ...(input.branchId !== undefined ||
            (input.role !== undefined &&
              ["ADMIN", "BRANCH_ADMIN"].includes(nextRole))
              ? { branchId }
              : {}),
            ...(input.role !== undefined ? { role: nextRole } : {}),
            ...(input.role !== undefined || input.branchAdminTitle !== undefined
              ? { branchAdminTitle: nextBranchAdminTitle }
              : {}),
            ...(scopeChanged ? { currentSessionId: null } : {}),
            updatedAt: new Date(),
          })
          .where(
            and(eq(users.id, target.id), eq(users.schoolId, actor.schoolId)),
          )
          .returning({
            id: users.id,
            fullName: users.fullName,
            username: users.username,
            email: users.email,
            phone: users.phone,
            role: users.role,
            schoolId: users.schoolId,
            branchId: users.branchId,
            branchAdminTitle: users.branchAdminTitle,
            isActive: users.isActive,
          });
        if (!user) throw new NotFoundError("User not found");
        if (scopeChanged) {
          await tx
            .update(refreshSessions)
            .set({ revokedAt: new Date(), updatedAt: new Date() })
            .where(
              and(
                eq(refreshSessions.userId, target.id),
                isNull(refreshSessions.revokedAt),
              ),
            );
        }
        if (input.branchId !== undefined) {
          for (const profile of [teachers, staff, students]) {
            await tx
              .update(profile)
              .set({ branchId })
              .where(
                and(
                  eq(profile.userId, target.id),
                  eq(profile.schoolId, actor.schoolId),
                ),
              );
          }
        }
        if (input.firstName !== undefined) {
          for (const profile of [teachers, staff, students, parents]) {
            await tx
              .update(profile)
              .set({
                firstName: input.firstName,
                middleName: input.middleName || null,
                lastName: input.lastName,
              })
              .where(
                and(
                  eq(profile.userId, target.id),
                  eq(profile.schoolId, actor.schoolId),
                ),
              );
          }
        }
        if (
          parentProfileId &&
          (input.email !== undefined ||
            input.phone !== undefined ||
            input.relation !== undefined)
        ) {
          await tx
            .update(parents)
            .set({
              ...(input.email !== undefined ? { email: input.email } : {}),
              ...(input.phone !== undefined ? { phone: input.phone } : {}),
              ...(input.relation !== undefined
                ? { relation: input.relation }
                : {}),
            })
            .where(
              and(
                eq(parents.id, parentProfileId),
                eq(parents.schoolId, actor.schoolId),
              ),
            );
        }
        if (parentProfileId && input.studentIds !== undefined) {
          let linkedStudents = [];
          if (input.studentIds.length) {
            linkedStudents = await tx
              .select({ id: students.id, branchId: students.branchId })
              .from(students)
              .where(
                and(
                  eq(students.schoolId, actor.schoolId),
                  or(
                    inArray(students.id, input.studentIds),
                    inArray(students.userId, input.studentIds),
                  ),
                ),
              );
            if (linkedStudents.length !== new Set(input.studentIds).size) {
              throw new BadRequestError(
                "Every linked student must belong to this school",
              );
            }
            if (
              actor.role === "BRANCH_ADMIN" &&
              linkedStudents.some(
                ({ branchId: studentBranchId }) =>
                  studentBranchId !== actor.branchId,
              )
            ) {
              throw new ForbiddenError(
                "Branch administrators can only link students in their assigned branch",
              );
            }
          }
          await tx
            .delete(parentStudents)
            .where(eq(parentStudents.parentId, parentProfileId));
          if (linkedStudents.length) {
            await tx.insert(parentStudents).values(
              linkedStudents.map((student, index) => ({
                parentId: parentProfileId,
                studentId: student.id,
                isPrimaryContact: index === 0,
                isFinanciallyResponsible: index === 0,
              })),
            );
          }
        }
        return user;
      });
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId: actor.schoolId,
        entityType: "User",
        entityId: target.id,
        ipAddress,
        userAgent,
        metadata: { updatedFields: Object.keys(input) },
      });
      return updated;
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23505") {
        throw new ConflictError(
          "A user with this email, username, or phone already exists",
        );
      }
      throw error;
    }
  }

  static async setAccountStatus(
    userId,
    isActive,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const database = getDatabase();
    const target = await this.findManagedUser(userId, actor, database);
    const updated = await database.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set({
          isActive,
          ...(isActive ? {} : { currentSessionId: null }),
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, target.id), eq(users.schoolId, actor.schoolId)))
        .returning({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          role: users.role,
          schoolId: users.schoolId,
          branchId: users.branchId,
          isActive: users.isActive,
        });
      if (!user) throw new NotFoundError("User not found");
      if (!isActive) {
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date(), updatedAt: new Date() })
          .where(
            and(
              eq(refreshSessions.userId, target.id),
              isNull(refreshSessions.revokedAt),
            ),
          );
      }
      return user;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId: actor.schoolId,
      entityType: "User",
      entityId: target.id,
      ipAddress,
      userAgent,
      metadata: { role: target.role, isActive },
    });
    return updated;
  }

  static async provisionEmployee(
    role,
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const schoolId = resolveSchoolId(actor, input.schoolId);
    const branchId =
      actor.role === "BRANCH_ADMIN" ? actor.branchId : (input.branchId ?? null);
    if (actor.role === "BRANCH_ADMIN") {
      if (!branchId) {
        throw new ForbiddenError("Branch administrator has no assigned branch");
      }
      if (input.branchId && input.branchId !== branchId) {
        throw new ForbiddenError(
          "Branch administrators can only provision accounts for their assigned branch",
        );
      }
    }
    const database = getDatabase();
    const [school] = await database
      .select({
        id: schools.id,
        name: schools.schoolName,
        schoolCode: schools.schoolCode,
        isActive: schools.isActive,
      })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    if (!school.isActive)
      throw new BadRequestError("The school account is inactive");
    if (branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch)
        throw new BadRequestError(
          "The selected branch does not belong to this school",
        );
    }
    if (!/^(?:\d{5}|[A-Z][A-Z0-9-]{1,11})$/i.test(school.schoolCode)) {
      throw new BadRequestError("The school must have a valid school code");
    }

    const temporaryPassword = generateTemporaryPassword(school.schoolCode);
    const userId = randomUUID();
    const profileId = randomUUID();
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });
    let generatedOwnerKey;
    let generatedEmployeeNo;

    const user = await database.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          or(eq(users.email, input.email), eq(users.username, input.username)),
        )
        .limit(1);
      if (existingUser)
        throw new BadRequestError(
          "A user with this email or username already exists",
        );

      const sequenceColumn =
        role === "TEACHER"
          ? schools.nextTeacherSequence
          : schools.nextStaffSequence;
      const [sequence] = await tx
        .update(schools)
        .set({
          [role === "TEACHER" ? "nextTeacherSequence" : "nextStaffSequence"]:
            sql`${sequenceColumn} + 1`,
        })
        .where(eq(schools.id, schoolId))
        .returning({
          nextSequence:
            role === "TEACHER"
              ? schools.nextTeacherSequence
              : schools.nextStaffSequence,
        });
      const ownerKey = `${role === "TEACHER" ? "T" : "S"}:${profileId}`;
      const employeeNo = `${role === "TEACHER" ? "T" : "S"}${schoolInitials(school.name)}${String(sequence.nextSequence).padStart(4, "0")}`;
      generatedOwnerKey = ownerKey;
      generatedEmployeeNo = employeeNo;
      await tx.insert(employeeNumbers).values({
        id: randomUUID(),
        schoolId,
        employeeNo,
        ownerKey,
      });

      const [createdUser] = await tx
        .insert(users)
        .values({
          id: userId,
          username: input.username,
          fullName: [input.firstName, input.middleName, input.lastName]
            .filter(Boolean)
            .join(" "),
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          mustChangePassword: true,
          role,
          schoolId,
          branchId,
        })
        .returning();

      const profile = {
        id: profileId,
        schoolId,
        branchId,
        userId: createdUser.id,
        employeeKey: ownerKey,
        firstName: input.firstName,
        middleName: input.middleName ?? null,
        lastName: input.lastName,
        nationalIdNumber: input.nationalIdNumber ?? null,
        passportNumber: input.passportNumber ?? null,
        nssfNumber: input.nssfNumber ?? null,
        kraPin: input.kraPin ?? null,
        shaNumber: input.shaNumber ?? null,
        jobGroupId: input.jobGroupId ?? null,
        hireDate: input.hireDate,
      };
      if (role === "TEACHER") {
        await tx.insert(teachers).values(profile);
      } else {
        await tx.insert(staff).values({
          ...profile,
          department: input.department,
          jobTitle: input.jobTitle,
        });
      }
      return createdUser;
    });

    try {
      await sendTemporaryCredentials({
        to: user.email,
        firstName: input.firstName,
        role,
        temporaryPassword,
      });
    } catch (error) {
      await database
        .update(users)
        .set({ isActive: false })
        .where(eq(users.id, user.id));
      throw new BadRequestError(
        "Employee was created but credentials could not be delivered; the account has been deactivated.",
        null,
        { cause: error },
      );
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: role === "TEACHER" ? "Teacher" : "Staff",
      entityId: profileId,
      ipAddress,
      userAgent,
      metadata: {
        userId: user.id,
        email: user.email,
        credentialsDelivered: true,
      },
    });

    return {
      id: profileId,
      userId: user.id,
      email: user.email,
      role,
      schoolId,
      employeeKey: generatedOwnerKey,
      employeeNo: generatedEmployeeNo,
      mustChangePassword: true,
      ...(env.NODE_ENV !== "production" ? { temporaryPassword } : {}),
    };
  }

  static async provisionStudent(
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const schoolId = resolveSchoolId(actor, input.schoolId);
    const branchId =
      actor.role === "BRANCH_ADMIN" ? actor.branchId : (input.branchId ?? null);
    if (actor.role === "BRANCH_ADMIN" && !branchId) {
      throw new ForbiddenError("Branch administrator has no assigned branch");
    }
    if (actor.role === "BRANCH_ADMIN" && input.branchId && input.branchId !== branchId) {
      throw new ForbiddenError(
        "Branch administrators can only provision students for their assigned branch",
      );
    }
    const database = getDatabase();
    const [school] = await database
      .select({
        id: schools.id,
        name: schools.schoolName,
        schoolCode: schools.schoolCode,
        isActive: schools.isActive,
      })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    if (!school.isActive) throw new BadRequestError("The school account is inactive");
    if (branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(and(eq(schoolBranches.id, branchId), eq(schoolBranches.schoolId, schoolId)))
        .limit(1);
      if (!branch)
        throw new BadRequestError("The selected branch does not belong to this school");
    }
    if (!/^(?:\d{5}|[A-Z][A-Z0-9-]{1,11})$/i.test(school.schoolCode)) {
      throw new BadRequestError("The school must have a valid school code");
    }

    const temporaryPassword = generateTemporaryPassword(school.schoolCode);
    const userId = randomUUID();
    const profileId = randomUUID();
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });
    let admissionNo = input.admissionNo;

    let user;
    try {
      user = await database.transaction(async (tx) => {
        if (admissionNo) {
          const [existingStudent] = await tx
            .select({ id: students.id })
            .from(students)
            .where(
              and(
                eq(students.schoolId, schoolId),
                eq(students.admissionNo, admissionNo),
              ),
            )
            .limit(1);
          if (existingStudent)
            throw new ConflictError("That admission number is already in use");
        } else {
          const [sequence] = await tx
            .update(schools)
            .set({
              nextStudentSequence: sql`${schools.nextStudentSequence} + 1`,
            })
            .where(eq(schools.id, schoolId))
            .returning({ nextSequence: schools.nextStudentSequence });
          admissionNo = `${schoolInitials(school.name)}${String(sequence.nextSequence).padStart(4, "0")}`;
        }
        const [createdUser] = await tx
          .insert(users)
          .values({
            id: userId,
            username: input.username,
            fullName: [input.firstName, input.middleName, input.lastName]
              .filter(Boolean)
              .join(" "),
            email: input.email,
            phone: input.phone ?? null,
            passwordHash,
            mustChangePassword: true,
            role: "STUDENT",
            schoolId,
            branchId,
          })
          .returning({
            id: users.id,
            username: users.username,
            fullName: users.fullName,
            email: users.email,
            role: users.role,
            schoolId: users.schoolId,
            branchId: users.branchId,
          });
        await tx.insert(students).values({
          id: profileId,
          schoolId,
          branchId,
          userId: createdUser.id,
          firstName: input.firstName,
          middleName: input.middleName ?? null,
          lastName: input.lastName,
          nationalIdNumber: input.nationalIdNumber ?? null,
          passportNumber: input.passportNumber ?? null,
          birthCertificateNumber: input.birthCertificateNumber ?? null,
          admissionNo,
          dateOfBirth: input.dateOfBirth ?? null,
          gender: input.gender ?? null,
          admissionDate: input.admissionDate ?? new Date(),
        });
        return createdUser;
      });
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23505") {
        throw new ConflictError(
          "A user or student with this email, username, phone, admission number, or identity document already exists",
        );
      }
      throw error;
    }

    try {
      await sendTemporaryCredentials({
        to: user.email,
        firstName: input.firstName,
        role: "Student",
        temporaryPassword,
      });
    } catch (error) {
      await database
        .update(users)
        .set({ isActive: false })
        .where(eq(users.id, user.id));
      throw new BadRequestError(
        "Student was created but credentials could not be delivered; the account has been deactivated.",
        null,
        { cause: error },
      );
    }
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: profileId,
      ipAddress,
      userAgent,
      metadata: { userId: user.id, credentialsDelivered: true },
    });
    return {
      ...user,
      studentId: profileId,
      admissionNo,
      mustChangePassword: true,
      ...(env.NODE_ENV !== "production" ? { temporaryPassword } : {}),
    };
  }

  static async provisionParent(
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const schoolId = resolveSchoolId(actor, input.schoolId);
    const database = getDatabase();
    const [school] = await database
      .select({
        id: schools.id,
        schoolCode: schools.schoolCode,
        isActive: schools.isActive,
      })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    if (!school.isActive) throw new BadRequestError("The school account is inactive");
    if (!/^(?:\d{5}|[A-Z][A-Z0-9-]{1,11})$/i.test(school.schoolCode)) {
      throw new BadRequestError("The school must have a valid school code");
    }

    const temporaryPassword = generateTemporaryPassword(school.schoolCode);
    const userId = randomUUID();
    const profileId = randomUUID();
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });
    let user;
    try {
      user = await database.transaction(async (tx) => {
        let linkedStudents = [];
        if (input.studentIds.length) {
          linkedStudents = await tx
            .select({ id: students.id, branchId: students.branchId })
            .from(students)
            .where(
              and(
                eq(students.schoolId, schoolId),
                or(
                  inArray(students.id, input.studentIds),
                  inArray(students.userId, input.studentIds),
                ),
              ),
            );
          if (linkedStudents.length !== new Set(input.studentIds).size) {
            throw new BadRequestError(
              "Every linked student must belong to this school",
            );
          }
          if (
            actor.role === "BRANCH_ADMIN" &&
            linkedStudents.some(({ branchId }) => branchId !== actor.branchId)
          ) {
            throw new ForbiddenError(
              "Branch administrators can only link students in their assigned branch",
            );
          }
        }
        const [createdUser] = await tx
          .insert(users)
          .values({
            id: userId,
            username: input.username,
            fullName: [input.firstName, input.middleName, input.lastName]
              .filter(Boolean)
              .join(" "),
            email: input.email,
            phone: input.phone ?? null,
            passwordHash,
            mustChangePassword: true,
            role: "PARENT",
            schoolId,
          })
          .returning({
            id: users.id,
            username: users.username,
            fullName: users.fullName,
            email: users.email,
            role: users.role,
            schoolId: users.schoolId,
          });
        await tx.insert(parents).values({
          id: profileId,
          schoolId,
          userId: createdUser.id,
          firstName: input.firstName,
          middleName: input.middleName ?? null,
          lastName: input.lastName,
          nationalIdNumber: input.nationalIdNumber ?? null,
          passportNumber: input.passportNumber ?? null,
          phone: input.phone ?? null,
          email: input.email,
          relation: input.relation,
        });
        if (linkedStudents.length) {
          await tx.insert(parentStudents).values(
            linkedStudents.map((student, index) => ({
              parentId: profileId,
              studentId: student.id,
              isPrimaryContact: index === 0,
              isFinanciallyResponsible: index === 0,
            })),
          );
        }
        return createdUser;
      });
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23505") {
        throw new ConflictError(
          "A user or parent with this email, username, phone, or identity document already exists",
        );
      }
      throw error;
    }

    try {
      await sendTemporaryCredentials({
        to: user.email,
        firstName: input.firstName,
        role: "Parent",
        temporaryPassword,
      });
    } catch (error) {
      await database
        .update(users)
        .set({ isActive: false })
        .where(eq(users.id, user.id));
      throw new BadRequestError(
        "Parent was created but credentials could not be delivered; the account has been deactivated.",
        null,
        { cause: error },
      );
    }
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Parent",
      entityId: profileId,
      ipAddress,
      userAgent,
      metadata: {
        userId: user.id,
        linkedStudents: input.studentIds.length,
        credentialsDelivered: true,
      },
    });
    return {
      ...user,
      parentId: profileId,
      mustChangePassword: true,
      ...(env.NODE_ENV !== "production" ? { temporaryPassword } : {}),
    };
  }

  static async provisionBranchAdmin(
    input,
    actor,
    { ipAddress, userAgent } = {},
  ) {
    const schoolId = resolveSchoolId(actor, input.schoolId);
    const database = getDatabase();
    const [school] = await database
      .select({
        id: schools.id,
        schoolCode: schools.schoolCode,
        isActive: schools.isActive,
      })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new NotFoundError("School not found");
    if (!school.isActive)
      throw new BadRequestError("The school account is inactive");

    const [branch] = await database
      .select({ id: schoolBranches.id })
      .from(schoolBranches)
      .where(
        and(
          eq(schoolBranches.id, input.branchId),
          eq(schoolBranches.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!branch)
      throw new BadRequestError(
        "The selected branch does not belong to this school",
      );
    if (!/^(?:\d{5}|[A-Z][A-Z0-9-]{1,11})$/i.test(school.schoolCode)) {
      throw new BadRequestError("The school must have a valid school code");
    }

    const temporaryPassword = generateTemporaryPassword(school.schoolCode);
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });
    let user;
    try {
      [user] = await database
        .insert(users)
        .values({
          id: randomUUID(),
          username: input.username,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          mustChangePassword: true,
          role: "BRANCH_ADMIN",
          schoolId,
          branchId: input.branchId,
          branchAdminTitle: input.branchAdminTitle,
        })
        .returning({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          schoolId: users.schoolId,
          branchId: users.branchId,
          branchAdminTitle: users.branchAdminTitle,
        });
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23505") {
        throw new ConflictError(
          "A user with this email, username, or phone already exists",
        );
      }
      throw error;
    }

    try {
      const title =
        input.branchAdminTitle === "HEAD_TEACHER"
          ? "Head Teacher"
          : input.branchAdminTitle === "PRINCIPAL"
            ? "Principal"
            : "Branch Admin";
      await sendTemporaryCredentials({
        to: user.email,
        firstName: input.fullName.split(/\s+/)[0],
        role: `Branch administrator (${title})`,
        temporaryPassword,
      });
    } catch (error) {
      await database
        .update(users)
        .set({ isActive: false })
        .where(eq(users.id, user.id));
      throw new BadRequestError(
        "Branch administrator was created but credentials could not be delivered; the account has been deactivated.",
        null,
        { cause: error },
      );
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "BranchAdmin",
      entityId: user.id,
      ipAddress,
      userAgent,
      metadata: {
        branchId: user.branchId,
        title: user.branchAdminTitle,
        email: user.email,
        credentialsDelivered: true,
      },
    });

    return {
      ...user,
      mustChangePassword: true,
      ...(env.NODE_ENV !== "production" ? { temporaryPassword } : {}),
    };
  }

  // Filters shared by the parents directory list and the single-parent lookup.
  static #parentDirectoryFilters(actor, { search, relation, isActive, branchId, parentId }) {
    const parentFullName = sql`btrim(concat_ws(' ', ${parents.firstName}, ${parents.middleName}, ${parents.lastName}))`;
    // Parents created at enrolment have no login account, so fall back to the
    // branch of their first linked student for scope display and filtering.
    const branchExpr = sql`coalesce(${users.branchId}, (
      select linked_student.branch_id
      from "student_parents" guardian_link
      inner join "students" linked_student on linked_student.id = guardian_link.student_id
      where guardian_link.parent_id = ${parents.id}
        and linked_student.branch_id is not null
      limit 1
    ))`;
    const filters = [eq(parents.schoolId, actor.schoolId)];
    if (parentId) filters.push(eq(parents.id, parentId));
    if (relation) filters.push(eq(parents.relation, relation));
    if (isActive === "true") filters.push(isNotNull(users.id), eq(users.isActive, true));
    if (isActive === "false") filters.push(isNotNull(users.id), eq(users.isActive, false));
    if (isActive === "none") filters.push(isNull(users.id));
    if (branchId === "unassigned") {
      filters.push(sql`${branchExpr} is null`);
    } else if (branchId) {
      filters.push(sql`${branchExpr} = ${branchId}`);
    }
    if (search) {
      const term = `%${search}%`;
      const tokens = search.split(/\s+/).filter(Boolean);
      const nameMatch =
        tokens.length > 1
          ? and(...tokens.map((token) => ilike(parentFullName, `%${token}%`)))
          : ilike(parentFullName, term);
      // Phone-style queries match on digits only, mirroring the admissions register.
      const phoneMatch = /^[\d\s+()-]+$/.test(search)
        ? (() => {
            const digits = search.replace(/\D/g, "");
            const needle =
              digits.length > 9 && digits.startsWith("0")
                ? digits.slice(-9)
                : digits;
            return ilike(sql`translate(${parents.phone}, ' ()+-', '')`, `%${needle}%`);
          })()
        : undefined;
      const childMatch = sql`exists (
        select 1
        from "student_parents" guardian_link
        inner join "students" linked_student on linked_student.id = guardian_link.student_id
        where guardian_link.parent_id = ${parents.id}
          and (
            btrim(concat_ws(' ', linked_student.first_name, linked_student.middle_name, linked_student.last_name)) ilike ${term}
            or linked_student.admission_no ilike ${term}
          )
      )`;
      filters.push(
        or(
          nameMatch,
          ilike(parents.firstName, term),
          ilike(parents.lastName, term),
          ilike(parents.email, term),
          ilike(parents.phone, term),
          phoneMatch,
          childMatch,
        ),
      );
    }
    return and(...filters);
  }

  static #parentSelectExpressions() {
    const parentFullName = sql`btrim(concat_ws(' ', ${parents.firstName}, ${parents.middleName}, ${parents.lastName}))`;
    // Parents created at enrolment have no login account, so fall back to the
    // branch of their first linked student for scope display.
    const branchExpr = sql`coalesce(${users.branchId}, (
      select linked_student.branch_id
      from "student_parents" guardian_link
      inner join "students" linked_student on linked_student.id = guardian_link.student_id
      where guardian_link.parent_id = ${parents.id}
        and linked_student.branch_id is not null
      limit 1
    ))`;
    const linkedStudentsExpr = sql`coalesce((
      select json_agg(json_build_object(
        'id', linked_student.id,
        'name', btrim(concat_ws(' ', linked_student.first_name, linked_student.middle_name, linked_student.last_name)),
        'admissionNo', linked_student.admission_no,
        'isSuspended', linked_student.is_suspended
      ) order by linked_student.admission_no)
      from "student_parents" guardian_link
      inner join "students" linked_student on linked_student.id = guardian_link.student_id
      where guardian_link.parent_id = ${parents.id}
    ), '[]'::json)`;
    return { parentFullName, branchExpr, linkedStudentsExpr };
  }

  static async listParents(actor, { page, pageSize, search, relation, isActive, branchId }) {
    const database = getDatabase();
    const { parentFullName, branchExpr, linkedStudentsExpr } =
      UserService.#parentSelectExpressions();
    const where = UserService.#parentDirectoryFilters(actor, {
      search,
      relation,
      isActive,
      branchId,
    });
    const [rows, [totalRow]] = await Promise.all([
      database
        .select({
          id: parents.id,
          firstName: parents.firstName,
          middleName: parents.middleName,
          lastName: parents.lastName,
          fullName: parentFullName,
          email: parents.email,
          phone: parents.phone,
          relation: parents.relation,
          nationalIdNumber: parents.nationalIdNumber,
          passportNumber: parents.passportNumber,
          createdAt: parents.createdAt,
          userId: users.id,
          username: users.username,
          accountActive: users.isActive,
          branchId: branchExpr,
          linkedStudents: linkedStudentsExpr,
        })
        .from(parents)
        .leftJoin(users, eq(users.id, parents.userId))
        .where(where)
        .orderBy(asc(parents.lastName), asc(parents.firstName))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      database
        .select({ total: count() })
        .from(parents)
        .leftJoin(users, eq(users.id, parents.userId))
        .where(where),
    ]);
    const total = Number(totalRow.total);
    return {
      parents: rows.map((row) => ({
        ...row,
        branchId: row.branchId || null,
        hasAccount: Boolean(row.userId),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  static async getParent(parentId, actor) {
    const database = getDatabase();
    const { parentFullName, branchExpr, linkedStudentsExpr } =
      UserService.#parentSelectExpressions();
    const where = UserService.#parentDirectoryFilters(actor, { parentId });
    const [row] = await database
      .select({
        id: parents.id,
        firstName: parents.firstName,
        middleName: parents.middleName,
        lastName: parents.lastName,
        fullName: parentFullName,
        email: parents.email,
        phone: parents.phone,
        relation: parents.relation,
        nationalIdNumber: parents.nationalIdNumber,
        passportNumber: parents.passportNumber,
        createdAt: parents.createdAt,
        userId: users.id,
        username: users.username,
        accountActive: users.isActive,
        branchId: branchExpr,
        linkedStudents: linkedStudentsExpr,
      })
      .from(parents)
      .leftJoin(users, eq(users.id, parents.userId))
      .where(where)
      .limit(1);
    if (!row) throw new NotFoundError("Parent not found");
    return { ...row, branchId: row.branchId || null, hasAccount: Boolean(row.userId) };
  }

  static async updateParent(parentId, input, actor, { ipAddress, userAgent } = {}) {
    const database = getDatabase();
    try {
      const parent = await database.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(parents)
          .where(
            and(eq(parents.id, parentId), eq(parents.schoolId, actor.schoolId)),
          )
          .limit(1);
        if (!existing) throw new NotFoundError("Parent not found");

        const patch = {};
        if (input.firstName !== undefined) patch.firstName = input.firstName;
        if (input.middleName !== undefined) patch.middleName = input.middleName || null;
        if (input.lastName !== undefined) patch.lastName = input.lastName;
        if (input.email !== undefined) patch.email = input.email || null;
        if (input.phone !== undefined) patch.phone = input.phone || null;
        if (input.relation !== undefined) patch.relation = input.relation;
        if (existing.userId && patch.email === null) {
          throw new BadRequestError(
            "Parent accounts with sign-in access require an email address",
          );
        }

        let updated = existing;
        if (Object.keys(patch).length) {
          [updated] = await tx
            .update(parents)
            .set(patch)
            .where(
              and(
                eq(parents.id, parentId),
                eq(parents.schoolId, actor.schoolId),
              ),
            )
            .returning();
        }

        if (existing.userId) {
          const namesAreChanging =
            input.firstName !== undefined ||
            input.middleName !== undefined ||
            input.lastName !== undefined;
          const userPatch = {};
          if (namesAreChanging) {
            userPatch.fullName = [
              patch.firstName ?? existing.firstName,
              patch.middleName !== undefined ? patch.middleName : existing.middleName,
              patch.lastName ?? existing.lastName,
            ]
              .filter(Boolean)
              .join(" ");
          }
          if (patch.email !== undefined) userPatch.email = patch.email;
          if (patch.phone !== undefined) userPatch.phone = patch.phone;
          if (input.branchId !== undefined) userPatch.branchId = input.branchId;
          if (Object.keys(userPatch).length) {
            await tx
              .update(users)
              .set(userPatch)
              .where(eq(users.id, existing.userId));
          }
        }

        if (input.studentIds !== undefined) {
          let linkedStudents = [];
          if (input.studentIds.length) {
            linkedStudents = await tx
              .select({ id: students.id })
              .from(students)
              .where(
                and(
                  eq(students.schoolId, actor.schoolId),
                  inArray(students.id, input.studentIds),
                ),
              );
            if (linkedStudents.length !== new Set(input.studentIds).size) {
              throw new BadRequestError(
                "Every linked student must belong to this school",
              );
            }
          }
          await tx
            .delete(parentStudents)
            .where(eq(parentStudents.parentId, parentId));
          if (linkedStudents.length) {
            await tx.insert(parentStudents).values(
              linkedStudents.map((student, index) => ({
                parentId,
                studentId: student.id,
                isPrimaryContact: index === 0,
                isFinanciallyResponsible: index === 0,
              })),
            );
          }
        }
        return updated;
      });
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId: actor.schoolId,
        entityType: "Parent",
        entityId: parentId,
        ipAddress,
        userAgent,
        metadata: { updatedFields: Object.keys(input) },
      });
      return parent;
    } catch (error) {
      if (unwrapDatabaseError(error)?.code === "23505") {
        throw new ConflictError(
          "A parent with this email, phone, or identity document already exists",
        );
      }
      throw error;
    }
  }
}
