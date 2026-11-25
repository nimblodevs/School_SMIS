import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import argon2 from "../../shared/argon2.js";
import { env } from "../../config/env.js";
import { getDatabase } from "../../db/client.js";
import {
  academicYears,
  activities,
  assets,
  classLevels,
  departments,
  employeeNumbers,
  leaveBalances,
  leaveRequests,
  leaveTypes,
  refreshSessions,
  schoolBranches,
  schools,
  staff,
  staffDocuments,
  staffEmergencyContacts,
  staffEmployments,
  staffHrSettings,
  staffModuleAccess,
  staffProfiles,
  staffQualifications,
  staffRoleAssignments,
  staffStatusChanges,
  staffStatutoryInfo,
  staffSubjectSpecializations,
  streams,
  subjectAllocations,
  subjects,
  teachers,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import {
  sendStaffHrAlertEmail,
  sendStaffLeaveDecisionEmail,
  sendStaffRoleAssignmentEmail,
  sendTemporaryCredentials,
} from "../../shared/email.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  DEFAULT_LEAVE_TYPES,
  EXIT_CHECKLIST_ITEMS,
  ONBOARDING_CHECKLIST_ITEMS,
  TERMINAL_STAFF_STATUSES,
  buildDefaultExitChecklist,
  buildDefaultOnboardingChecklist,
  buildStaffAlerts,
  buildStaffReports,
  calculateLeaveDays,
  canEditStatutory,
  canManageStaffHr,
  canViewStatutory,
  computeRetentionUntil,
  computeRetirementDate,
  datesOverlap,
  encryptSensitiveValue,
  formatStatutoryForActor,
  fullNameOf,
  maskNationalId,
  normalizeChecklist,
  normalizeIsoDate,
  normalizeRoleName,
} from "./staff.logic.js";

function cleanNullable(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function generateTempPassword(schoolCode = "SMIS") {
  return `SMIS-${schoolCode}-${randomBytes(10).toString("base64url")}`;
}

async function allocateEmployeeKey(database, schoolId, schoolCode, prefix, employeeNo) {
  const key = `${schoolCode}:${employeeNo}`;
  const existing = await database
    .select({ ownerKey: employeeNumbers.ownerKey })
    .from(employeeNumbers)
    .where(eq(employeeNumbers.ownerKey, key))
    .limit(1);
  if (existing.length > 0) return key;
  await database.insert(employeeNumbers).values({
    ownerKey: key,
    schoolId,
    employeeNo,
  });
  return key;
}

async function ensureHrSettings(database, schoolId) {
  const [existing] = await database
    .select()
    .from(staffHrSettings)
    .where(eq(staffHrSettings.schoolId, schoolId))
    .limit(1);
  if (existing) return existing;

  const created = {
    id: randomUUID(),
    schoolId,
    retirementAge: 60,
    twoLevelLeaveApproval: true,
    publicDirectoryEnabled: false,
    contractAlertDays: 60,
    probationAlertDays: 30,
    documentAlertDays: 60,
    overdueLeaveHours: 72,
    statutoryRetentionYears: 7,
    staffNoPrefix: "STF",
    nextStaffSequence: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await database.insert(staffHrSettings).values(created);
  return created;
}

async function ensureLeaveTypes(database, schoolId) {
  const existing = await database
    .select()
    .from(leaveTypes)
    .where(eq(leaveTypes.schoolId, schoolId))
    .orderBy(asc(leaveTypes.name));
  if (existing.length > 0) return existing;

  const rows = DEFAULT_LEAVE_TYPES.map((lt) => ({
    id: randomUUID(),
    schoolId,
    code: lt.code,
    name: lt.name,
    annualDays: String(lt.annualDays),
    requiresApproval: lt.requiresApproval,
    isPaid: lt.isPaid,
    allowCarryOver: lt.allowCarryOver,
    maxCarryOverDays: String(lt.maxCarryOverDays),
    description: null,
    isActive: true,
  }));
  await database.insert(leaveTypes).values(rows);
  return rows;
}

async function ensureDepartmentByName(database, schoolId, name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) return null;
  const existing = await database
    .select()
    .from(departments)
    .where(eq(departments.schoolId, schoolId));
  const match = existing.find(
    (d) => d.name.trim().toLowerCase() === cleanName.toLowerCase(),
  );
  if (match) return match;

  const row = {
    id: randomUUID(),
    schoolId,
    name: cleanName,
    code: cleanName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 8),
    description: null,
    headStaffId: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await database.insert(departments).values(row);
  return row;
}

async function ensureBaseline(database, schoolId) {
  const settings = await ensureHrSettings(database, schoolId);
  await ensureLeaveTypes(database, schoolId);

  const [existingProfiles, legacyTeachers, legacyStaff, userRows] =
    await Promise.all([
      database
        .select()
        .from(staffProfiles)
        .where(eq(staffProfiles.schoolId, schoolId)),
      database
        .select()
        .from(teachers)
        .where(eq(teachers.schoolId, schoolId)),
      database
        .select()
        .from(staff)
        .where(eq(staff.schoolId, schoolId)),
      database
        .select()
        .from(users)
        .where(eq(users.schoolId, schoolId)),
    ]);

  const userById = new Map(userRows.map((u) => [u.id, u]));
  const profileByLegacyTeacher = new Set(
    existingProfiles.map((p) => p.legacyTeacherId).filter(Boolean),
  );
  const profileByLegacyStaff = new Set(
    existingProfiles.map((p) => p.legacyStaffId).filter(Boolean),
  );
  const profileByUser = new Set(
    existingProfiles.map((p) => p.userId).filter(Boolean),
  );

  let seq = Number(settings.nextStaffSequence || 1);
  const prefix = settings.staffNoPrefix || "STF";
  const usedStaffNos = new Set(existingProfiles.map((p) => p.staffNo));

  const nextStaffNo = () => {
    let candidate;
    do {
      candidate = `${prefix}-${String(seq).padStart(3, "0")}`;
      seq += 1;
    } while (usedStaffNos.has(candidate));
    usedStaffNos.add(candidate);
    return candidate;
  };

  for (const teacher of legacyTeachers) {
    if (profileByLegacyTeacher.has(teacher.id)) continue;
    const linkedUser = userById.get(teacher.userId);
    const staffId = randomUUID();
    const staffNo = teacher.employeeKey?.split(":")[1] || nextStaffNo();
    const joinIso = teacher.hireDate
      ? new Date(teacher.hireDate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const profileRow = {
      id: staffId,
      schoolId,
      branchId: teacher.branchId || null,
      userId:
        teacher.userId && !profileByUser.has(teacher.userId)
          ? teacher.userId
          : null,
      legacyTeacherId: teacher.id,
      legacyStaffId: null,
      staffNo: usedStaffNos.has(staffNo) ? nextStaffNo() : staffNo,
      firstName: teacher.firstName,
      middleName: teacher.middleName || null,
      lastName: teacher.lastName,
      gender: null,
      dateOfBirth: null,
      nationalId: teacher.nationalIdNumber || null,
      passportNumber: teacher.passportNumber || null,
      phone: linkedUser?.phone || null,
      email: linkedUser?.email || null,
      address: null,
      category: "TEACHING",
      status: teacher.isActive ? "ACTIVE" : "RESIGNED",
      photoUrl: null,
      dateJoined: joinIso,
      dateLeft: teacher.isActive ? null : joinIso,
      onboardingChecklist: buildDefaultOnboardingChecklist({
        userAccount: Boolean(teacher.userId),
        statutoryNumbers: Boolean(
          teacher.kraPin || teacher.nssfNumber || teacher.shaNumber,
        ),
        idCopy: Boolean(teacher.nationalIdNumber || teacher.passportNumber),
      }),
      exitChecklist: buildDefaultExitChecklist(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    usedStaffNos.add(profileRow.staffNo);
    if (profileRow.userId) profileByUser.add(profileRow.userId);

    await database.insert(staffProfiles).values(profileRow);
    await database.insert(staffEmployments).values({
      id: randomUUID(),
      schoolId,
      staffId,
      employerType: "TSC",
      tscNumber: null,
      jobTitle: "Teacher",
      departmentId: null,
      contractType: "PERMANENT",
      startDate: joinIso,
      endDate: null,
      probationEndDate: null,
      reportsToStaffId: null,
      documentUrl: null,
      notes: "Synced from legacy teacher profile",
      isCurrent: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    if (teacher.kraPin || teacher.nssfNumber || teacher.shaNumber) {
      const kra = encryptSensitiveValue(teacher.kraPin);
      const nssf = encryptSensitiveValue(teacher.nssfNumber);
      const sha = encryptSensitiveValue(teacher.shaNumber);
      await database.insert(staffStatutoryInfo).values({
        id: randomUUID(),
        schoolId,
        staffId,
        kraPinEncrypted: kra.encrypted,
        kraPinLast4: kra.last4,
        nssfNoEncrypted: nssf.encrypted,
        nssfNoLast4: nssf.last4,
        shaNoEncrypted: sha.encrypted,
        shaNoLast4: sha.last4,
        bankName: null,
        bankBranch: null,
        bankAccountName: null,
        bankAccountEncrypted: null,
        bankAccountLast4: null,
        pendingBankChange: null,
        updatedById: null,
        approvedById: null,
        retentionUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  for (const legacy of legacyStaff) {
    if (profileByLegacyStaff.has(legacy.id)) continue;
    const linkedUser = userById.get(legacy.userId);
    const staffId = randomUUID();
    const staffNo = legacy.employeeKey?.split(":")[1] || nextStaffNo();
    const joinIso = legacy.hireDate
      ? new Date(legacy.hireDate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const dept = await ensureDepartmentByName(database, schoolId, legacy.department);
    const category =
      /bursar|registrar|account|secretary|principal|deputy|admin/i.test(
        `${legacy.jobTitle || ""} ${legacy.department || ""}`,
      )
        ? "ADMIN"
        : "SUPPORT";

    const profileRow = {
      id: staffId,
      schoolId,
      branchId: legacy.branchId || null,
      userId:
        legacy.userId && !profileByUser.has(legacy.userId) ? legacy.userId : null,
      legacyTeacherId: null,
      legacyStaffId: legacy.id,
      staffNo: usedStaffNos.has(staffNo) ? nextStaffNo() : staffNo,
      firstName: legacy.firstName,
      middleName: legacy.middleName || null,
      lastName: legacy.lastName,
      gender: null,
      dateOfBirth: null,
      nationalId: legacy.nationalIdNumber || null,
      passportNumber: legacy.passportNumber || null,
      phone: linkedUser?.phone || null,
      email: linkedUser?.email || null,
      address: null,
      category,
      status: legacy.isActive ? "ACTIVE" : "RESIGNED",
      photoUrl: null,
      dateJoined: joinIso,
      dateLeft: legacy.isActive ? null : joinIso,
      onboardingChecklist: buildDefaultOnboardingChecklist({
        userAccount: Boolean(legacy.userId),
        statutoryNumbers: Boolean(
          legacy.kraPin || legacy.nssfNumber || legacy.shaNumber,
        ),
        idCopy: Boolean(legacy.nationalIdNumber || legacy.passportNumber),
      }),
      exitChecklist: buildDefaultExitChecklist(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    usedStaffNos.add(profileRow.staffNo);
    if (profileRow.userId) profileByUser.add(profileRow.userId);

    await database.insert(staffProfiles).values(profileRow);
    await database.insert(staffEmployments).values({
      id: randomUUID(),
      schoolId,
      staffId,
      employerType: "BOM",
      tscNumber: null,
      jobTitle: legacy.jobTitle || "Staff",
      departmentId: dept?.id || null,
      contractType: "PERMANENT",
      startDate: joinIso,
      endDate: null,
      probationEndDate: null,
      reportsToStaffId: null,
      documentUrl: null,
      notes: "Synced from legacy staff profile",
      isCurrent: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    if (legacy.kraPin || legacy.nssfNumber || legacy.shaNumber) {
      const kra = encryptSensitiveValue(legacy.kraPin);
      const nssf = encryptSensitiveValue(legacy.nssfNumber);
      const sha = encryptSensitiveValue(legacy.shaNumber);
      await database.insert(staffStatutoryInfo).values({
        id: randomUUID(),
        schoolId,
        staffId,
        kraPinEncrypted: kra.encrypted,
        kraPinLast4: kra.last4,
        nssfNoEncrypted: nssf.encrypted,
        nssfNoLast4: nssf.last4,
        shaNoEncrypted: sha.encrypted,
        shaNoLast4: sha.last4,
        bankName: null,
        bankBranch: null,
        bankAccountName: null,
        bankAccountEncrypted: null,
        bankAccountLast4: null,
        pendingBankChange: null,
        updatedById: null,
        approvedById: null,
        retentionUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  if (seq !== Number(settings.nextStaffSequence || 1)) {
    await database
      .update(staffHrSettings)
      .set({ nextStaffSequence: seq, updatedAt: new Date() })
      .where(eq(staffHrSettings.id, settings.id));
  }

  return settings;
}

async function getActorStaffProfile(database, schoolId, userId) {
  if (!userId) return null;
  const [profile] = await database
    .select()
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.userId, userId)))
    .limit(1);
  return profile || null;
}

async function getHodDepartmentIds(database, schoolId, actorStaffProfileId) {
  if (!actorStaffProfileId) return [];
  const [deptHeads, roleRows] = await Promise.all([
    database
      .select({ id: departments.id })
      .from(departments)
      .where(
        and(
          eq(departments.schoolId, schoolId),
          eq(departments.headStaffId, actorStaffProfileId),
          eq(departments.isActive, true),
        ),
      ),
    database
      .select({ departmentId: staffRoleAssignments.departmentId })
      .from(staffRoleAssignments)
      .where(
        and(
          eq(staffRoleAssignments.schoolId, schoolId),
          eq(staffRoleAssignments.staffId, actorStaffProfileId),
          eq(staffRoleAssignments.role, "HOD"),
          eq(staffRoleAssignments.isActive, true),
        ),
      ),
  ]);

  return Array.from(
    new Set([
      ...deptHeads.map((d) => d.id),
      ...roleRows.map((r) => r.departmentId).filter(Boolean),
    ]),
  );
}

function formatProfileSummary(profile, currentEmployment, deptMap, branchMap, actor, settings) {
  const role = normalizeRoleName(actor?.role);
  const canReadFullNationalId =
    canManageStaffHr(actor) || canViewStatutory(actor) || actor?.id === profile.userId;

  return {
    id: profile.id,
    schoolId: profile.schoolId,
    branchId: profile.branchId,
    branchName: profile.branchId ? branchMap.get(profile.branchId) || null : null,
    userId: profile.userId,
    legacyTeacherId: profile.legacyTeacherId,
    legacyStaffId: profile.legacyStaffId,
    staffNo: profile.staffNo,
    firstName: profile.firstName,
    middleName: profile.middleName,
    lastName: profile.lastName,
    fullName: fullNameOf(profile),
    gender: profile.gender,
    dateOfBirth: role === "STUDENT" || role === "PARENT" ? null : profile.dateOfBirth,
    retirementDate: profile.dateOfBirth
      ? computeRetirementDate(profile.dateOfBirth, settings?.retirementAge ?? 60)
      : null,
    nationalId: canReadFullNationalId ? profile.nationalId : maskNationalId(profile.nationalId),
    nationalIdMasked: maskNationalId(profile.nationalId),
    passportNumber: canReadFullNationalId ? profile.passportNumber : null,
    phone: profile.phone,
    email: profile.email,
    address: canReadFullNationalId ? profile.address : null,
    category: profile.category,
    status: profile.status,
    photoUrl: profile.photoUrl,
    dateJoined: profile.dateJoined,
    dateLeft: profile.dateLeft,
    onboardingChecklist: profile.onboardingChecklist || {},
    exitChecklist: profile.exitChecklist || {},
    currentEmployment: currentEmployment
      ? {
          id: currentEmployment.id,
          employerType: currentEmployment.employerType,
          tscNumber: currentEmployment.tscNumber,
          jobTitle: currentEmployment.jobTitle,
          departmentId: currentEmployment.departmentId,
          departmentName: currentEmployment.departmentId
            ? deptMap.get(currentEmployment.departmentId) || null
            : null,
          contractType: currentEmployment.contractType,
          startDate: currentEmployment.startDate,
          endDate: currentEmployment.endDate,
          probationEndDate: currentEmployment.probationEndDate,
          reportsToStaffId: currentEmployment.reportsToStaffId,
          isCurrent: currentEmployment.isCurrent,
        }
      : null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

async function assertStaffAccessible(database, schoolId, staffId, actor) {
  const [profile] = await database
    .select()
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.id, staffId)))
    .limit(1);
  if (!profile) {
    throw new NotFoundError("Staff profile not found");
  }
  if (
    normalizeRoleName(actor?.role) === "BRANCH_ADMIN" &&
    actor.branchId &&
    profile.branchId &&
    profile.branchId !== actor.branchId
  ) {
    throw new ForbiddenError(
      "Branch administrators can only access staff assigned to their branch",
    );
  }
  return profile;
}

async function ensureDuplicateFreeIdentifiers(
  database,
  schoolId,
  { nationalId, tscNumber, excludeStaffId = null, excludeEmploymentId = null },
) {
  const cleanNationalId = cleanNullable(nationalId);
  if (cleanNationalId) {
    const existingProfiles = await database
      .select({ id: staffProfiles.id, nationalId: staffProfiles.nationalId })
      .from(staffProfiles)
      .where(eq(staffProfiles.schoolId, schoolId));
    const dup = existingProfiles.find(
      (p) =>
        p.id !== excludeStaffId &&
        p.nationalId &&
        p.nationalId.trim().toUpperCase() === cleanNationalId.toUpperCase(),
    );
    if (dup) {
      throw new ConflictError("A staff profile with this National ID already exists");
    }
  }

  const cleanTsc = cleanNullable(tscNumber);
  if (cleanTsc) {
    const existingEmployments = await database
      .select({
        id: staffEmployments.id,
        staffId: staffEmployments.staffId,
        tscNumber: staffEmployments.tscNumber,
      })
      .from(staffEmployments)
      .where(eq(staffEmployments.schoolId, schoolId));
    const dup = existingEmployments.find(
      (e) =>
        e.id !== excludeEmploymentId &&
        e.staffId !== excludeStaffId &&
        e.tscNumber &&
        e.tscNumber.trim().toUpperCase() === cleanTsc.toUpperCase(),
    );
    if (dup) {
      throw new ConflictError("This TSC number is already registered to another staff member");
    }
  }
}

export class StaffService {
  static async getMetadata(schoolId, actor) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const [
      deptRows,
      branchRows,
      subjectRows,
      yearRows,
      classRows,
      streamRows,
      activityRows,
      leaveTypeRows,
      staffRows,
    ] = await Promise.all([
      database
        .select()
        .from(departments)
        .where(eq(departments.schoolId, schoolId))
        .orderBy(asc(departments.name)),
      database
        .select({ id: schoolBranches.id, name: schoolBranches.name })
        .from(schoolBranches)
        .where(eq(schoolBranches.schoolId, schoolId))
        .orderBy(asc(schoolBranches.name)),
      database
        .select({ id: subjects.id, name: subjects.name, code: subjects.code })
        .from(subjects)
        .where(eq(subjects.schoolId, schoolId))
        .orderBy(asc(subjects.name)),
      database
        .select()
        .from(academicYears)
        .where(eq(academicYears.schoolId, schoolId))
        .orderBy(desc(academicYears.startDate)),
      database
        .select({ id: classLevels.id, name: classLevels.name, sortOrder: classLevels.sortOrder })
        .from(classLevels)
        .where(eq(classLevels.schoolId, schoolId))
        .orderBy(asc(classLevels.sortOrder)),
      database
        .select({ id: streams.id, name: streams.name, classLevelId: streams.classLevelId })
        .from(streams)
        .where(eq(streams.schoolId, schoolId))
        .orderBy(asc(streams.name)),
      database
        .select({ id: activities.id, name: activities.name, type: activities.type })
        .from(activities)
        .where(eq(activities.schoolId, schoolId))
        .orderBy(asc(activities.name)),
      database
        .select()
        .from(leaveTypes)
        .where(eq(leaveTypes.schoolId, schoolId))
        .orderBy(asc(leaveTypes.name)),
      database
        .select({
          id: staffProfiles.id,
          staffNo: staffProfiles.staffNo,
          firstName: staffProfiles.firstName,
          middleName: staffProfiles.middleName,
          lastName: staffProfiles.lastName,
          category: staffProfiles.category,
          status: staffProfiles.status,
          branchId: staffProfiles.branchId,
        })
        .from(staffProfiles)
        .where(eq(staffProfiles.schoolId, schoolId))
        .orderBy(asc(staffProfiles.firstName), asc(staffProfiles.lastName)),
    ]);

    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const hodDepartmentIds = await getHodDepartmentIds(database, schoolId, myProfile?.id);

    return {
      settings,
      departments: deptRows,
      branches: branchRows,
      subjects: subjectRows,
      academicYears: yearRows,
      classLevels: classRows,
      streams: streamRows,
      activities: activityRows,
      leaveTypes: leaveTypeRows.map((lt) => ({
        ...lt,
        daysPerYear: Number(lt.annualDays || 0),
        annualDays: Number(lt.annualDays || 0),
        maxCarryOverDays: Number(lt.maxCarryOverDays || 0),
      })),
      staffOptions: staffRows.map((s) => ({
        id: s.id,
        staffNo: s.staffNo,
        fullName: fullNameOf(s),
        category: s.category,
        status: s.status,
        branchId: s.branchId,
      })),
      onboardingChecklistItems: ONBOARDING_CHECKLIST_ITEMS,
      exitChecklistItems: EXIT_CHECKLIST_ITEMS,
      actorCapabilities: {
        canManageHr: canManageStaffHr(actor),
        canViewStatutory: canViewStatutory(actor),
        canEditStatutory: canEditStatutory(actor),
        isHod: hodDepartmentIds.length > 0,
        hodDepartmentIds,
        myStaffId: myProfile?.id || null,
      },
    };
  }

  static async listStaff(schoolId, actor, query = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const role = normalizeRoleName(actor?.role);

    const [profiles, employments, deptRows, branchRows] = await Promise.all([
      database
        .select()
        .from(staffProfiles)
        .where(eq(staffProfiles.schoolId, schoolId))
        .orderBy(asc(staffProfiles.firstName), asc(staffProfiles.lastName)),
      database
        .select()
        .from(staffEmployments)
        .where(eq(staffEmployments.schoolId, schoolId)),
      database
        .select()
        .from(departments)
        .where(eq(departments.schoolId, schoolId)),
      database
        .select({ id: schoolBranches.id, name: schoolBranches.name })
        .from(schoolBranches)
        .where(eq(schoolBranches.schoolId, schoolId)),
    ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
    const branchMap = new Map(branchRows.map((b) => [b.id, b.name]));
    const currentEmpByStaff = new Map(
      employments.filter((e) => e.isCurrent).map((e) => [e.staffId, e]),
    );

    let hodDeptSet = null;
    if (!canManageStaffHr(actor) && role !== "BURSAR") {
      const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
      const hodIds = await getHodDepartmentIds(database, schoolId, myProfile?.id);
      if (hodIds.length === 0) {
        throw new ForbiddenError("You do not have permission to browse the full staff directory");
      }
      hodDeptSet = new Set(hodIds);
    }

    const searchTerm = query.search?.trim().toLowerCase() || "";
    const includeExited = query.includeExited === "true" || Boolean(query.status);

    let items = profiles.filter((p) => {
      if (role === "BRANCH_ADMIN" && actor.branchId && p.branchId !== actor.branchId) {
        return false;
      }
      if (!includeExited && TERMINAL_STAFF_STATUSES.includes(p.status)) {
        return false;
      }
      const emp = currentEmpByStaff.get(p.id);
      if (hodDeptSet && (!emp?.departmentId || !hodDeptSet.has(emp.departmentId))) {
        return false;
      }
      if (query.category && p.category !== query.category) return false;
      if (query.status && p.status !== query.status) return false;
      if (query.branchId && p.branchId !== query.branchId) return false;
      if (query.departmentId && emp?.departmentId !== query.departmentId) return false;
      if (query.employerType && emp?.employerType !== query.employerType) return false;
      if (searchTerm) {
        const haystack = [
          fullNameOf(p),
          p.staffNo,
          p.email,
          p.phone,
          emp?.jobTitle,
          emp?.tscNumber,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(searchTerm)) return false;
      }
      return true;
    });

    const total = items.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 25);
    const paged = items.slice((page - 1) * pageSize, page * pageSize);

    return {
      staff: paged.map((p) =>
        formatProfileSummary(p, currentEmpByStaff.get(p.id), deptMap, branchMap, actor, settings),
      ),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      summary: {
        totalActive: profiles.filter((p) => p.status === "ACTIVE").length,
        onLeave: profiles.filter((p) => p.status === "ON_LEAVE").length,
        teaching: profiles.filter(
          (p) => p.category === "TEACHING" && !TERMINAL_STAFF_STATUSES.includes(p.status),
        ).length,
        admin: profiles.filter(
          (p) => p.category === "ADMIN" && !TERMINAL_STAFF_STATUSES.includes(p.status),
        ).length,
        support: profiles.filter(
          (p) => p.category === "SUPPORT" && !TERMINAL_STAFF_STATUSES.includes(p.status),
        ).length,
      },
    };
  }

  static async listPublicDirectory(schoolId, actor) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const role = normalizeRoleName(actor?.role);
    if (["STUDENT", "PARENT"].includes(role) && !settings.publicDirectoryEnabled) {
      throw new ForbiddenError("The public staff directory is disabled by school administration");
    }

    const [profiles, employments, deptRows, specRows, subjectRows, roleRows] =
      await Promise.all([
        database
          .select()
          .from(staffProfiles)
          .where(eq(staffProfiles.schoolId, schoolId))
          .orderBy(asc(staffProfiles.firstName), asc(staffProfiles.lastName)),
        database
          .select()
          .from(staffEmployments)
          .where(and(eq(staffEmployments.schoolId, schoolId), eq(staffEmployments.isCurrent, true))),
        database
          .select()
          .from(departments)
          .where(eq(departments.schoolId, schoolId)),
        database
          .select()
          .from(staffSubjectSpecializations)
          .where(eq(staffSubjectSpecializations.schoolId, schoolId)),
        database
          .select({ id: subjects.id, name: subjects.name })
          .from(subjects)
          .where(eq(subjects.schoolId, schoolId)),
        database
          .select()
          .from(staffRoleAssignments)
          .where(and(eq(staffRoleAssignments.schoolId, schoolId), eq(staffRoleAssignments.isActive, true))),
      ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
    const empMap = new Map(employments.map((e) => [e.staffId, e]));
    const subjectMap = new Map(subjectRows.map((s) => [s.id, s.name]));

    const entries = profiles
      .filter((p) => !TERMINAL_STAFF_STATUSES.includes(p.status))
      .map((p) => {
        const emp = empMap.get(p.id);
        const mySubjects = specRows
          .filter((s) => s.staffId === p.id)
          .map((s) => subjectMap.get(s.subjectId))
          .filter(Boolean);
        const myRoles = roleRows
          .filter((r) => r.staffId === p.id)
          .map((r) => r.customTitle || r.role);
        return {
          id: p.id,
          fullName: fullNameOf(p),
          photoUrl: p.photoUrl,
          category: p.category,
          jobTitle: emp?.jobTitle || null,
          department: emp?.departmentId ? deptMap.get(emp.departmentId) || null : null,
          subjects: Array.from(new Set(mySubjects)),
          roles: Array.from(new Set(myRoles)),
        };
      });

    return { enabled: settings.publicDirectoryEnabled, directory: entries };
  }

  static async createStaff(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);

    if (normalizeRoleName(actor?.role) === "BRANCH_ADMIN" && actor.branchId) {
      if (input.branchId && input.branchId !== actor.branchId) {
        throw new ForbiddenError("Branch administrators can only create staff in their own branch");
      }
      input.branchId = actor.branchId;
    }

    await ensureDuplicateFreeIdentifiers(database, schoolId, {
      nationalId: input.nationalId,
      tscNumber: input.employment?.tscNumber,
    });

    const [schoolRow] = await database
      .select({ id: schools.id, schoolCode: schools.schoolCode, schoolName: schools.schoolName })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    const schoolCode = schoolRow?.schoolCode || "SMIS";

    let seq = Number(settings.nextStaffSequence || 1);
    let staffNo = cleanNullable(input.staffNo);
    if (!staffNo) {
      staffNo = `${settings.staffNoPrefix || "STF"}-${String(seq).padStart(3, "0")}`;
      seq += 1;
      await database
        .update(staffHrSettings)
        .set({ nextStaffSequence: seq, updatedAt: new Date() })
        .where(eq(staffHrSettings.id, settings.id));
    } else {
      const existingNo = await database
        .select({ id: staffProfiles.id })
        .from(staffProfiles)
        .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.staffNo, staffNo)))
        .limit(1);
      if (existingNo.length > 0) {
        throw new ConflictError(`Staff number ${staffNo} is already in use`);
      }
    }

    const staffId = randomUUID();
    const dateJoined = normalizeIsoDate(input.dateJoined) || new Date().toISOString().slice(0, 10);
    const now = new Date();

    let createdUserId = null;
    let legacyTeacherId = null;
    let legacyStaffId = null;
    let tempPassword = null;

    if (input.createLoginAccount) {
      const cleanEmail = cleanNullable(input.email);
      if (!cleanEmail) {
        throw new BadRequestError("An email address is required when creating a login account");
      }
      const existingEmail = await database
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, cleanEmail.toLowerCase()))
        .limit(1);
      if (existingEmail.length > 0) {
        throw new ConflictError("A user account with this email already exists");
      }
      createdUserId = randomUUID();
      tempPassword = generateTempPassword(schoolCode);
      const passwordHash = await argon2.hash(tempPassword);
      const accountRole =
        input.accountRole || (input.category === "TEACHING" ? "TEACHER" : "STAFF");
      const baseUsername = `${input.firstName}.${input.lastName}`
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "")
        .slice(0, 24);
      const username = `${baseUsername || "staff"}.${staffNo.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

      await database.insert(users).values({
        id: createdUserId,
        schoolId,
        branchId: cleanNullable(input.branchId),
        fullName: fullNameOf(input),
        username,
        email: cleanEmail.toLowerCase(),
        phone: cleanNullable(input.phone),
        passwordHash,
        role: accountRole,
        isActive: true,
        mustChangePassword: true,
        authProvider: "PASSWORD",
        createdAt: now,
        updatedAt: now,
      });

      if (accountRole === "STAFF" && Array.isArray(input.modulePermissions)) {
        const uniqueMods = Array.from(new Set(input.modulePermissions.filter(Boolean)));
        if (uniqueMods.length > 0) {
          await database.insert(staffModuleAccess).values(
            uniqueMods.map((mod) => ({
              id: randomUUID(),
              schoolId,
              userId: createdUserId,
              module: mod,
              canViewStatutory:
                mod === "STAFF_MANAGEMENT" ? Boolean(input.canViewStatutory) : false,
              grantedById: actor.id,
              createdAt: now,
            })),
          );
        }
      }

      if (accountRole === "TEACHER") {
        legacyTeacherId = randomUUID();
        const empKey = await allocateEmployeeKey(database, schoolId, schoolCode, settings.staffNoPrefix, staffNo);
        await database.insert(teachers).values({
          id: legacyTeacherId,
          schoolId,
          branchId: cleanNullable(input.branchId),
          userId: createdUserId,
          firstName: input.firstName,
          middleName: cleanNullable(input.middleName),
          lastName: input.lastName,
          nationalIdNumber: cleanNullable(input.nationalId),
          passportNumber: cleanNullable(input.passportNumber),
          employeeKey: empKey,
          hireDate: new Date(`${dateJoined}T00:00:00.000Z`),
          isActive: true,
          createdAt: now,
        });
      } else {
        legacyStaffId = randomUUID();
        const empKey = await allocateEmployeeKey(database, schoolId, schoolCode, settings.staffNoPrefix, staffNo);
        await database.insert(staff).values({
          id: legacyStaffId,
          schoolId,
          branchId: cleanNullable(input.branchId),
          userId: createdUserId,
          firstName: input.firstName,
          middleName: cleanNullable(input.middleName),
          lastName: input.lastName,
          nationalIdNumber: cleanNullable(input.nationalId),
          passportNumber: cleanNullable(input.passportNumber),
          employeeKey: empKey,
          department: "General",
          jobTitle: input.employment?.jobTitle || "Staff",
          hireDate: new Date(`${dateJoined}T00:00:00.000Z`),
          isActive: true,
          createdAt: now,
        });
      }
    }

    const checklist = buildDefaultOnboardingChecklist({
      contractSigned: Boolean(input.employment),
      idCopy: Boolean(cleanNullable(input.nationalId) || cleanNullable(input.passportNumber)),
      emergencyContact: Boolean(input.emergencyContact),
      userAccount: Boolean(createdUserId),
    });

    const profileRow = {
      id: staffId,
      schoolId,
      branchId: cleanNullable(input.branchId),
      userId: createdUserId,
      legacyTeacherId,
      legacyStaffId,
      staffNo,
      firstName: input.firstName,
      middleName: cleanNullable(input.middleName),
      lastName: input.lastName,
      gender: input.gender || null,
      dateOfBirth: normalizeIsoDate(input.dateOfBirth),
      nationalId: cleanNullable(input.nationalId),
      passportNumber: cleanNullable(input.passportNumber),
      phone: cleanNullable(input.phone),
      email: cleanNullable(input.email)?.toLowerCase() || null,
      address: cleanNullable(input.address),
      category: input.category,
      status: "ACTIVE",
      photoUrl: cleanNullable(input.photoUrl),
      dateJoined,
      dateLeft: null,
      onboardingChecklist: checklist,
      exitChecklist: buildDefaultExitChecklist(),
      createdAt: now,
      updatedAt: now,
    };

    await database.insert(staffProfiles).values(profileRow);

    if (input.employment) {
      await database.insert(staffEmployments).values({
        id: randomUUID(),
        schoolId,
        staffId,
        employerType: input.employment.employerType,
        tscNumber: cleanNullable(input.employment.tscNumber),
        jobTitle: input.employment.jobTitle,
        departmentId: cleanNullable(input.employment.departmentId),
        contractType: input.employment.contractType,
        startDate: normalizeIsoDate(input.employment.startDate) || dateJoined,
        endDate: normalizeIsoDate(input.employment.endDate),
        probationEndDate: normalizeIsoDate(input.employment.probationEndDate),
        reportsToStaffId: cleanNullable(input.employment.reportsToStaffId),
        documentUrl: null,
        notes: cleanNullable(input.employment.notes),
        isCurrent: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (input.emergencyContact) {
      await database.insert(staffEmergencyContacts).values({
        id: randomUUID(),
        schoolId,
        staffId,
        name: input.emergencyContact.name,
        relationship: input.emergencyContact.relationship,
        phone: input.emergencyContact.phone,
        altPhone: cleanNullable(input.emergencyContact.altPhone),
        isPrimary: true,
        createdAt: now,
      });
    }

    if (createdUserId && tempPassword && profileRow.email) {
      await sendTemporaryCredentials({
        to: profileRow.email,
        fullName: fullNameOf(profileRow),
        username: `${input.firstName}.${input.lastName}`.toLowerCase(),
        temporaryPassword: tempPassword,
        schoolName: schoolRow?.schoolName || "School SMIS",
      }).catch(() => {});
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: staffId,
      ...auditCtx,
      metadata: {
        staffNo,
        fullName: fullNameOf(profileRow),
        category: profileRow.category,
        createdLoginAccount: Boolean(createdUserId),
      },
    });

    return this.getStaffProfile(schoolId, staffId, actor, auditCtx);
  }

  static async getStaffProfile(schoolId, staffId, actor, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);

    const role = normalizeRoleName(actor?.role);
    const isSelf = actor?.id === profile.userId;
    if (!canManageStaffHr(actor) && role !== "BURSAR" && !isSelf) {
      const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
      const hodDeptIds = await getHodDepartmentIds(database, schoolId, myProfile?.id);
      const [emp] = await database
        .select()
        .from(staffEmployments)
        .where(
          and(
            eq(staffEmployments.schoolId, schoolId),
            eq(staffEmployments.staffId, staffId),
            eq(staffEmployments.isCurrent, true),
          ),
        )
        .limit(1);
      if (!emp?.departmentId || !hodDeptIds.includes(emp.departmentId)) {
        throw new ForbiddenError("You do not have permission to view this staff profile");
      }
    }

    const [
      employments,
      qualifications,
      specializations,
      roleAssignments,
      documents,
      emergencyContacts,
      statutoryRowList,
      statusChanges,
      deptRows,
      branchRows,
      subjectRows,
      yearRows,
      classRows,
      streamRows,
      activityRows,
      leaveRows,
      leaveBalanceRows,
      leaveTypeRows,
      linkedUserList,
      moduleRows,
      allocations,
      assignedAssetRows,
    ] = await Promise.all([
      database
        .select()
        .from(staffEmployments)
        .where(and(eq(staffEmployments.schoolId, schoolId), eq(staffEmployments.staffId, staffId)))
        .orderBy(desc(staffEmployments.isCurrent), desc(staffEmployments.startDate)),
      database
        .select()
        .from(staffQualifications)
        .where(and(eq(staffQualifications.schoolId, schoolId), eq(staffQualifications.staffId, staffId)))
        .orderBy(desc(staffQualifications.yearAwarded)),
      database
        .select()
        .from(staffSubjectSpecializations)
        .where(and(eq(staffSubjectSpecializations.schoolId, schoolId), eq(staffSubjectSpecializations.staffId, staffId))),
      database
        .select()
        .from(staffRoleAssignments)
        .where(and(eq(staffRoleAssignments.schoolId, schoolId), eq(staffRoleAssignments.staffId, staffId)))
        .orderBy(desc(staffRoleAssignments.isActive), desc(staffRoleAssignments.createdAt)),
      database
        .select()
        .from(staffDocuments)
        .where(and(eq(staffDocuments.schoolId, schoolId), eq(staffDocuments.staffId, staffId)))
        .orderBy(desc(staffDocuments.createdAt)),
      database
        .select()
        .from(staffEmergencyContacts)
        .where(and(eq(staffEmergencyContacts.schoolId, schoolId), eq(staffEmergencyContacts.staffId, staffId)))
        .orderBy(desc(staffEmergencyContacts.isPrimary)),
      database
        .select()
        .from(staffStatutoryInfo)
        .where(and(eq(staffStatutoryInfo.schoolId, schoolId), eq(staffStatutoryInfo.staffId, staffId)))
        .limit(1),
      database
        .select()
        .from(staffStatusChanges)
        .where(and(eq(staffStatusChanges.schoolId, schoolId), eq(staffStatusChanges.staffId, staffId)))
        .orderBy(desc(staffStatusChanges.createdAt)),
      database.select().from(departments).where(eq(departments.schoolId, schoolId)),
      database.select({ id: schoolBranches.id, name: schoolBranches.name }).from(schoolBranches).where(eq(schoolBranches.schoolId, schoolId)),
      database.select({ id: subjects.id, name: subjects.name, code: subjects.code }).from(subjects).where(eq(subjects.schoolId, schoolId)),
      database.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)),
      database.select().from(classLevels).where(eq(classLevels.schoolId, schoolId)),
      database.select().from(streams).where(eq(streams.schoolId, schoolId)),
      database.select().from(activities).where(eq(activities.schoolId, schoolId)),
      database
        .select()
        .from(leaveRequests)
        .where(
          and(
            eq(leaveRequests.schoolId, schoolId),
            or(
              eq(leaveRequests.staffProfileId, staffId),
              profile.legacyTeacherId ? eq(leaveRequests.teacherId, profile.legacyTeacherId) : sql`false`,
              profile.legacyStaffId ? eq(leaveRequests.staffId, profile.legacyStaffId) : sql`false`,
            ),
          ),
        )
        .orderBy(desc(leaveRequests.createdAt)),
      database
        .select()
        .from(leaveBalances)
        .where(
          and(
            eq(leaveBalances.schoolId, schoolId),
            or(
              eq(leaveBalances.staffProfileId, staffId),
              profile.legacyTeacherId ? eq(leaveBalances.teacherId, profile.legacyTeacherId) : sql`false`,
              profile.legacyStaffId ? eq(leaveBalances.staffId, profile.legacyStaffId) : sql`false`,
            ),
          ),
        ),
      database.select().from(leaveTypes).where(eq(leaveTypes.schoolId, schoolId)),
      profile.userId
        ? database
            .select({
              id: users.id,
              username: users.username,
              email: users.email,
              role: users.role,
              isActive: users.isActive,
              mustChangePassword: users.mustChangePassword,
              lastLoginAt: users.lastLoginAt,
            })
            .from(users)
            .where(eq(users.id, profile.userId))
            .limit(1)
        : Promise.resolve([]),
      profile.userId
        ? database
            .select({
              module: staffModuleAccess.module,
              canViewStatutory: staffModuleAccess.canViewStatutory,
            })
            .from(staffModuleAccess)
            .where(eq(staffModuleAccess.userId, profile.userId))
        : Promise.resolve([]),
      profile.legacyTeacherId
        ? database
            .select()
            .from(subjectAllocations)
            .where(
              and(
                eq(subjectAllocations.schoolId, schoolId),
                eq(subjectAllocations.teacherId, profile.legacyTeacherId),
              ),
            )
        : Promise.resolve([]),
      database
        .select({
          id: assets.id,
          assetTag: assets.assetTag,
          name: assets.name,
          category: assets.category,
          condition: assets.condition,
          status: assets.status,
          location: assets.location,
        })
        .from(assets)
        .where(
          and(
            eq(assets.schoolId, schoolId),
            eq(assets.assignedToStaffId, staffId),
          ),
        ),
    ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
    const branchMap = new Map(branchRows.map((b) => [b.id, b.name]));
    const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));
    const yearMap = new Map(yearRows.map((y) => [y.id, y.name]));
    const classMap = new Map(classRows.map((c) => [c.id, c.name]));
    const streamMap = new Map(streamRows.map((s) => [s.id, s.name]));
    const activityMap = new Map(activityRows.map((a) => [a.id, a.name]));
    const leaveTypeMap = new Map(leaveTypeRows.map((lt) => [lt.id, lt.name]));

    const currentEmployment = employments.find((e) => e.isCurrent) || employments[0] || null;
    const summary = formatProfileSummary(profile, currentEmployment, deptMap, branchMap, actor, settings);

    const statutoryRow = statutoryRowList[0] || null;
    const statutory = formatStatutoryForActor(statutoryRow, actor, { reveal: false });

    const linkedUser = linkedUserList[0]
      ? {
          ...linkedUserList[0],
          modulePermissions: moduleRows.map((m) => m.module),
          canViewStatutory: moduleRows.some(
            (m) => m.module === "STAFF_MANAGEMENT" && Boolean(m.canViewStatutory),
          ),
        }
      : null;

    return {
      profile: summary,
      employments: employments.map((e) => ({
        ...e,
        departmentName: e.departmentId ? deptMap.get(e.departmentId) || null : null,
      })),
      qualifications,
      specializations: specializations.map((sp) => ({
        ...sp,
        subjectName: subjectMap.get(sp.subjectId)?.name || "Subject",
        subjectCode: subjectMap.get(sp.subjectId)?.code || null,
      })),
      roleAssignments: roleAssignments.map((r) => ({
        ...r,
        academicYearName: yearMap.get(r.academicYearId) || null,
        className: r.classLevelId ? classMap.get(r.classLevelId) || null : null,
        streamName: r.streamId ? streamMap.get(r.streamId) || null : null,
        departmentName: r.departmentId ? deptMap.get(r.departmentId) || null : null,
        activityName: r.activityId ? activityMap.get(r.activityId) || null : null,
      })),
      documents,
      emergencyContacts,
      statutory,
      statusChanges,
      leaveBalances: leaveBalanceRows.map((b) => ({
        ...b,
        leaveTypeName: leaveTypeMap.get(b.leaveTypeId) || "Leave",
        entitledDays: Number(b.entitledDays || 0),
        usedDays: Number(b.usedDays || 0),
        carriedForwardDays: Number(b.carriedForwardDays || 0),
        remainingDays:
          Number(b.entitledDays || 0) +
          Number(b.carriedForwardDays || 0) -
          Number(b.usedDays || 0),
      })),
      leaveRequests: leaveRows.map((r) => ({
        ...r,
        leaveTypeName: leaveTypeMap.get(r.leaveTypeId) || "Leave",
        daysRequested: Number(r.daysRequested || 0),
      })),
      account: linkedUser,
      assignedAssets: assignedAssetRows.filter((a) => a.status !== "DISPOSED"),
      teachingLoad: {
        totalLessonsPerWeek: allocations.reduce((s, a) => s + Number(a.lessonsPerWeek || 0), 0),
        allocationsCount: allocations.length,
        allocations: allocations.map((a) => ({
          id: a.id,
          subjectName: subjectMap.get(a.subjectId)?.name || "Subject",
          className: classMap.get(a.classLevelId) || null,
          streamName: streamMap.get(a.streamId) || null,
          lessonsPerWeek: a.lessonsPerWeek,
        })),
      },
    };
  }

  static async updateStaffProfile(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const existing = await assertStaffAccessible(database, schoolId, staffId, actor);

    if (input.nationalId !== undefined) {
      await ensureDuplicateFreeIdentifiers(database, schoolId, {
        nationalId: input.nationalId,
        excludeStaffId: staffId,
      });
    }

    const patch = {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.middleName !== undefined ? { middleName: cleanNullable(input.middleName) } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(input.gender !== undefined ? { gender: input.gender || null } : {}),
      ...(input.dateOfBirth !== undefined ? { dateOfBirth: normalizeIsoDate(input.dateOfBirth) } : {}),
      ...(input.nationalId !== undefined ? { nationalId: cleanNullable(input.nationalId) } : {}),
      ...(input.passportNumber !== undefined ? { passportNumber: cleanNullable(input.passportNumber) } : {}),
      ...(input.phone !== undefined ? { phone: cleanNullable(input.phone) } : {}),
      ...(input.email !== undefined ? { email: cleanNullable(input.email)?.toLowerCase() || null } : {}),
      ...(input.address !== undefined ? { address: cleanNullable(input.address) } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.branchId !== undefined ? { branchId: cleanNullable(input.branchId) } : {}),
      ...(input.photoUrl !== undefined ? { photoUrl: cleanNullable(input.photoUrl) } : {}),
      ...(input.dateJoined !== undefined && input.dateJoined ? { dateJoined: normalizeIsoDate(input.dateJoined) } : {}),
      updatedAt: new Date(),
    };

    const nextChecklist = normalizeChecklist(
      {
        ...(existing.onboardingChecklist || {}),
        idCopy:
          Boolean(patch.nationalId ?? existing.nationalId) ||
          Boolean(patch.passportNumber ?? existing.passportNumber),
      },
      ONBOARDING_CHECKLIST_ITEMS,
    );
    patch.onboardingChecklist = nextChecklist;

    await database
      .update(staffProfiles)
      .set(patch)
      .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.id, staffId)));

    // Keep linked user name/phone/branch synced when modified
    if (existing.userId && (patch.firstName || patch.lastName || patch.phone !== undefined || patch.branchId !== undefined)) {
      const nextPerson = { ...existing, ...patch };
      await database
        .update(users)
        .set({
          fullName: fullNameOf(nextPerson),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          ...(patch.branchId !== undefined ? { branchId: patch.branchId } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.userId));
    }

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: staffId,
      ...auditCtx,
      metadata: { updatedFields: Object.keys(input) },
    });

    return this.getStaffProfile(schoolId, staffId, actor, auditCtx);
  }

  static async addEmployment(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);

    if (input.endDate && input.endDate < input.startDate) {
      throw new BadRequestError("Contract end date cannot precede start date");
    }

    await ensureDuplicateFreeIdentifiers(database, schoolId, {
      tscNumber: input.tscNumber,
      excludeStaffId: staffId,
    });

    const now = new Date();
    if (input.isCurrent !== false) {
      await database
        .update(staffEmployments)
        .set({
          isCurrent: false,
          updatedAt: now,
        })
        .where(
          and(
            eq(staffEmployments.schoolId, schoolId),
            eq(staffEmployments.staffId, staffId),
            eq(staffEmployments.isCurrent, true),
          ),
        );
    }

    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      employerType: input.employerType,
      tscNumber: cleanNullable(input.tscNumber),
      jobTitle: input.jobTitle,
      departmentId: cleanNullable(input.departmentId),
      contractType: input.contractType || "PERMANENT",
      startDate: normalizeIsoDate(input.startDate),
      endDate: normalizeIsoDate(input.endDate),
      probationEndDate: normalizeIsoDate(input.probationEndDate),
      reportsToStaffId: cleanNullable(input.reportsToStaffId),
      documentUrl: cleanNullable(input.documentUrl),
      notes: cleanNullable(input.notes),
      isCurrent: input.isCurrent !== false,
      createdAt: now,
      updatedAt: now,
    };

    await database.insert(staffEmployments).values(row);

    const nextChecklist = normalizeChecklist(
      { ...(profile.onboardingChecklist || {}), contractSigned: true },
      ONBOARDING_CHECKLIST_ITEMS,
    );
    await database
      .update(staffProfiles)
      .set({ onboardingChecklist: nextChecklist, updatedAt: now })
      .where(eq(staffProfiles.id, staffId));

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffEmployment",
      entityId: row.id,
      ...auditCtx,
      metadata: {
        staffId,
        jobTitle: row.jobTitle,
        employerType: row.employerType,
        contractType: row.contractType,
      },
    });

    return { employment: row };
  }

  static async updateEmployment(schoolId, staffId, employmentId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);

    const [existing] = await database
      .select()
      .from(staffEmployments)
      .where(
        and(
          eq(staffEmployments.schoolId, schoolId),
          eq(staffEmployments.staffId, staffId),
          eq(staffEmployments.id, employmentId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Employment record not found");

    const nextStart = input.startDate ? normalizeIsoDate(input.startDate) : existing.startDate;
    const nextEnd = input.endDate !== undefined ? normalizeIsoDate(input.endDate) : existing.endDate;
    if (nextEnd && nextStart && nextEnd < nextStart) {
      throw new BadRequestError("Contract end date cannot precede start date");
    }

    if (input.tscNumber !== undefined) {
      await ensureDuplicateFreeIdentifiers(database, schoolId, {
        tscNumber: input.tscNumber,
        excludeStaffId: staffId,
        excludeEmploymentId: employmentId,
      });
    }

    const now = new Date();
    if (input.isCurrent === true && !existing.isCurrent) {
      await database
        .update(staffEmployments)
        .set({ isCurrent: false, updatedAt: now })
        .where(
          and(
            eq(staffEmployments.schoolId, schoolId),
            eq(staffEmployments.staffId, staffId),
            eq(staffEmployments.isCurrent, true),
          ),
        );
    }

    const patch = {
      ...(input.employerType !== undefined ? { employerType: input.employerType } : {}),
      ...(input.tscNumber !== undefined ? { tscNumber: cleanNullable(input.tscNumber) } : {}),
      ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
      ...(input.departmentId !== undefined ? { departmentId: cleanNullable(input.departmentId) } : {}),
      ...(input.contractType !== undefined ? { contractType: input.contractType } : {}),
      ...(input.startDate !== undefined ? { startDate: nextStart } : {}),
      ...(input.endDate !== undefined ? { endDate: nextEnd } : {}),
      ...(input.probationEndDate !== undefined
        ? { probationEndDate: normalizeIsoDate(input.probationEndDate) }
        : {}),
      ...(input.reportsToStaffId !== undefined
        ? { reportsToStaffId: cleanNullable(input.reportsToStaffId) }
        : {}),
      ...(input.documentUrl !== undefined ? { documentUrl: cleanNullable(input.documentUrl) } : {}),
      ...(input.notes !== undefined ? { notes: cleanNullable(input.notes) } : {}),
      ...(input.isCurrent !== undefined ? { isCurrent: input.isCurrent } : {}),
      updatedAt: now,
    };

    await database
      .update(staffEmployments)
      .set(patch)
      .where(eq(staffEmployments.id, employmentId));

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffEmployment",
      entityId: employmentId,
      ...auditCtx,
      metadata: { staffId, updatedFields: Object.keys(input) },
    });

    return { employment: { ...existing, ...patch } };
  }

  static async addQualification(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const now = new Date();
    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      type: input.type,
      title: input.title,
      institution: input.institution,
      yearAwarded: input.yearAwarded ?? null,
      gradeOrLevel: cleanNullable(input.gradeOrLevel),
      registrationNo: cleanNullable(input.registrationNo),
      documentUrl: cleanNullable(input.documentUrl),
      expiresAt: normalizeIsoDate(input.expiresAt),
      createdAt: now,
    };
    await database.insert(staffQualifications).values(row);

    const nextChecklist = normalizeChecklist(
      { ...(profile.onboardingChecklist || {}), certificates: true },
      ONBOARDING_CHECKLIST_ITEMS,
    );
    await database
      .update(staffProfiles)
      .set({ onboardingChecklist: nextChecklist, updatedAt: now })
      .where(eq(staffProfiles.id, staffId));

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffQualification",
      entityId: row.id,
      ...auditCtx,
      metadata: { staffId, title: row.title, type: row.type },
    });

    return { qualification: row };
  }

  static async deleteQualification(schoolId, staffId, qualId, actor, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);
    const [existing] = await database
      .select()
      .from(staffQualifications)
      .where(
        and(
          eq(staffQualifications.schoolId, schoolId),
          eq(staffQualifications.staffId, staffId),
          eq(staffQualifications.id, qualId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Qualification record not found");

    await database.delete(staffQualifications).where(eq(staffQualifications.id, qualId));

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffQualification",
      entityId: qualId,
      ...auditCtx,
      metadata: { staffId, title: existing.title },
    });

    return { deleted: true };
  }

  static async upsertSpecialization(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);

    const existingList = await database
      .select()
      .from(staffSubjectSpecializations)
      .where(
        and(
          eq(staffSubjectSpecializations.schoolId, schoolId),
          eq(staffSubjectSpecializations.staffId, staffId),
          eq(staffSubjectSpecializations.subjectId, input.subjectId),
          eq(staffSubjectSpecializations.level, input.level || "SECONDARY"),
        ),
      )
      .limit(1);

    if (existingList[0]) {
      const updated = {
        ...existingList[0],
        isQualified: input.isQualified !== false,
        notes: cleanNullable(input.notes),
      };
      await database
        .update(staffSubjectSpecializations)
        .set({
          isQualified: updated.isQualified,
          notes: updated.notes,
        })
        .where(eq(staffSubjectSpecializations.id, existingList[0].id));
      return { specialization: updated };
    }

    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      subjectId: input.subjectId,
      level: input.level || "SECONDARY",
      isQualified: input.isQualified !== false,
      notes: cleanNullable(input.notes),
      createdAt: new Date(),
    };
    await database.insert(staffSubjectSpecializations).values(row);

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffSubjectSpecialization",
      entityId: row.id,
      ...auditCtx,
      metadata: { staffId, subjectId: row.subjectId, level: row.level },
    });

    return { specialization: row };
  }

  static async deleteSpecialization(schoolId, staffId, specId, actor, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);
    const [existing] = await database
      .select()
      .from(staffSubjectSpecializations)
      .where(
        and(
          eq(staffSubjectSpecializations.schoolId, schoolId),
          eq(staffSubjectSpecializations.staffId, staffId),
          eq(staffSubjectSpecializations.id, specId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Specialization not found");

    await database
      .delete(staffSubjectSpecializations)
      .where(eq(staffSubjectSpecializations.id, specId));

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffSubjectSpecialization",
      entityId: specId,
      ...auditCtx,
      metadata: { staffId, subjectId: existing.subjectId },
    });

    return { deleted: true };
  }

  static async listRoleAssignments(schoolId, query = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const [roles, profiles, years, classRows, streamRows, deptRows, activityRows] =
      await Promise.all([
        database
          .select()
          .from(staffRoleAssignments)
          .where(eq(staffRoleAssignments.schoolId, schoolId))
          .orderBy(desc(staffRoleAssignments.isActive), desc(staffRoleAssignments.createdAt)),
        database
          .select()
          .from(staffProfiles)
          .where(eq(staffProfiles.schoolId, schoolId)),
        database.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)),
        database.select().from(classLevels).where(eq(classLevels.schoolId, schoolId)),
        database.select().from(streams).where(eq(streams.schoolId, schoolId)),
        database.select().from(departments).where(eq(departments.schoolId, schoolId)),
        database.select().from(activities).where(eq(activities.schoolId, schoolId)),
      ]);

    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const yearMap = new Map(years.map((y) => [y.id, y.name]));
    const classMap = new Map(classRows.map((c) => [c.id, c.name]));
    const streamMap = new Map(streamRows.map((s) => [s.id, s.name]));
    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
    const activityMap = new Map(activityRows.map((a) => [a.id, a.name]));

    const filtered = roles.filter((r) => {
      if (query.academicYearId && r.academicYearId !== query.academicYearId) return false;
      if (query.role && r.role !== query.role) return false;
      if (query.staffId && r.staffId !== query.staffId) return false;
      if (query.activeOnly === "true" && !r.isActive) return false;
      return true;
    });

    return {
      roleAssignments: filtered.map((r) => {
        const p = profileMap.get(r.staffId);
        return {
          ...r,
          staffName: p ? fullNameOf(p) : "Staff",
          staffNo: p?.staffNo || null,
          academicYearName: yearMap.get(r.academicYearId) || null,
          className: r.classLevelId ? classMap.get(r.classLevelId) || null : null,
          streamName: r.streamId ? streamMap.get(r.streamId) || null : null,
          departmentName: r.departmentId ? deptMap.get(r.departmentId) || null : null,
          activityName: r.activityId ? activityMap.get(r.activityId) || null : null,
        };
      }),
    };
  }

  static async createRoleAssignment(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);

    if (input.role === "CLASS_TEACHER" && !input.streamId) {
      throw new BadRequestError("Stream is required when assigning a Class Teacher role");
    }

    if (input.role === "CLASS_TEACHER" && input.isActive !== false && input.streamId) {
      const existingClassTeachers = await database
        .select()
        .from(staffRoleAssignments)
        .where(
          and(
            eq(staffRoleAssignments.schoolId, schoolId),
            eq(staffRoleAssignments.academicYearId, input.academicYearId),
            eq(staffRoleAssignments.role, "CLASS_TEACHER"),
            eq(staffRoleAssignments.streamId, input.streamId),
            eq(staffRoleAssignments.isActive, true),
          ),
        );
      if (existingClassTeachers.length > 0) {
        throw new ConflictError(
          "This stream already has an active Class Teacher for the selected academic year",
        );
      }
    }

    const now = new Date();
    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      academicYearId: input.academicYearId,
      role: input.role,
      classLevelId: cleanNullable(input.classLevelId),
      streamId: cleanNullable(input.streamId),
      departmentId: cleanNullable(input.departmentId),
      activityId: cleanNullable(input.activityId),
      customTitle: cleanNullable(input.customTitle),
      isActive: input.isActive !== false,
      rolledFromId: null,
      createdAt: now,
      updatedAt: now,
    };

    await database.insert(staffRoleAssignments).values(row);

    if (profile.email) {
      await sendStaffRoleAssignmentEmail({
        to: profile.email,
        staffName: fullNameOf(profile),
        roleLabel: input.customTitle || input.role.replaceAll("_", " "),
        academicYearName: "Academic Year",
        scopeLabel: input.streamId ? "Class Stream Responsibility" : null,
      }).catch(() => {});
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffRoleAssignment",
      entityId: row.id,
      ...auditCtx,
      metadata: {
        staffId,
        role: row.role,
        academicYearId: row.academicYearId,
        streamId: row.streamId,
        departmentId: row.departmentId,
      },
    });

    return { roleAssignment: row };
  }

  static async deleteRoleAssignment(schoolId, staffId, assignmentId, actor, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);
    const [existing] = await database
      .select()
      .from(staffRoleAssignments)
      .where(
        and(
          eq(staffRoleAssignments.schoolId, schoolId),
          eq(staffRoleAssignments.staffId, staffId),
          eq(staffRoleAssignments.id, assignmentId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Role assignment not found");

    await database
      .delete(staffRoleAssignments)
      .where(eq(staffRoleAssignments.id, assignmentId));

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffRoleAssignment",
      entityId: assignmentId,
      ...auditCtx,
      metadata: { staffId, role: existing.role },
    });

    return { deleted: true };
  }

  static async rollForwardRoleAssignments(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    if (input.fromAcademicYearId === input.toAcademicYearId) {
      throw new BadRequestError("Source and target academic years must be different");
    }

    const [sourceRows, targetRows, profiles] = await Promise.all([
      database
        .select()
        .from(staffRoleAssignments)
        .where(
          and(
            eq(staffRoleAssignments.schoolId, schoolId),
            eq(staffRoleAssignments.academicYearId, input.fromAcademicYearId),
            eq(staffRoleAssignments.isActive, true),
          ),
        ),
      database
        .select()
        .from(staffRoleAssignments)
        .where(
          and(
            eq(staffRoleAssignments.schoolId, schoolId),
            eq(staffRoleAssignments.academicYearId, input.toAcademicYearId),
          ),
        ),
      database
        .select({ id: staffProfiles.id, status: staffProfiles.status })
        .from(staffProfiles)
        .where(eq(staffProfiles.schoolId, schoolId)),
    ]);

    const activeStaffSet = new Set(
      profiles
        .filter((p) => !TERMINAL_STAFF_STATUSES.includes(p.status))
        .map((p) => p.id),
    );

    if (input.overwriteExisting && targetRows.length > 0) {
      await database
        .delete(staffRoleAssignments)
        .where(
          and(
            eq(staffRoleAssignments.schoolId, schoolId),
            eq(staffRoleAssignments.academicYearId, input.toAcademicYearId),
          ),
        );
    }

    const existingTargetKeys = new Set(
      (input.overwriteExisting ? [] : targetRows).map(
        (r) => `${r.staffId}:${r.role}:${r.streamId || ""}:${r.departmentId || ""}`,
      ),
    );
    const activeTargetClassTeacherStreams = new Set(
      (input.overwriteExisting ? [] : targetRows)
        .filter((r) => r.role === "CLASS_TEACHER" && r.isActive && r.streamId)
        .map((r) => r.streamId),
    );

    const now = new Date();
    const created = [];
    const skipped = [];

    for (const src of sourceRows) {
      if (!activeStaffSet.has(src.staffId)) {
        skipped.push({ sourceId: src.id, reason: "Staff exited" });
        continue;
      }
      const key = `${src.staffId}:${src.role}:${src.streamId || ""}:${src.departmentId || ""}`;
      if (existingTargetKeys.has(key)) {
        skipped.push({ sourceId: src.id, reason: "Already assigned" });
        continue;
      }
      if (
        src.role === "CLASS_TEACHER" &&
        src.streamId &&
        activeTargetClassTeacherStreams.has(src.streamId)
      ) {
        skipped.push({ sourceId: src.id, reason: "Stream already has class teacher" });
        continue;
      }

      const row = {
        id: randomUUID(),
        schoolId,
        staffId: src.staffId,
        academicYearId: input.toAcademicYearId,
        role: src.role,
        classLevelId: src.classLevelId,
        streamId: src.streamId,
        departmentId: src.departmentId,
        activityId: src.activityId,
        customTitle: src.customTitle,
        isActive: true,
        rolledFromId: src.id,
        createdAt: now,
        updatedAt: now,
      };
      await database.insert(staffRoleAssignments).values(row);
      created.push(row);
      existingTargetKeys.add(key);
      if (row.role === "CLASS_TEACHER" && row.streamId) {
        activeTargetClassTeacherStreams.add(row.streamId);
      }
    }

    await recordAudit({
      action: "ROLL_FORWARD",
      actorId: actor.id,
      schoolId,
      entityType: "StaffRoleAssignment",
      entityId: input.toAcademicYearId,
      ...auditCtx,
      metadata: {
        fromAcademicYearId: input.fromAcademicYearId,
        toAcademicYearId: input.toAcademicYearId,
        createdCount: created.length,
        skippedCount: skipped.length,
      },
    });

    return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
  }

  static async addDocument(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const now = new Date();
    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      type: input.type,
      title: input.title,
      fileUrl: input.fileUrl,
      expiresAt: normalizeIsoDate(input.expiresAt),
      notes: cleanNullable(input.notes),
      uploadedById: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    await database.insert(staffDocuments).values(row);

    const checklistPatch = {};
    if (input.type === "CONTRACT" || input.type === "APPOINTMENT_LETTER") {
      checklistPatch.contractSigned = true;
    } else if (input.type === "ID_COPY") {
      checklistPatch.idCopy = true;
    } else if (input.type === "CERTIFICATE") {
      checklistPatch.certificates = true;
    }
    if (Object.keys(checklistPatch).length > 0) {
      await database
        .update(staffProfiles)
        .set({
          onboardingChecklist: normalizeChecklist(
            { ...(profile.onboardingChecklist || {}), ...checklistPatch },
            ONBOARDING_CHECKLIST_ITEMS,
          ),
          updatedAt: now,
        })
        .where(eq(staffProfiles.id, staffId));
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffDocument",
      entityId: row.id,
      ...auditCtx,
      metadata: { staffId, type: row.type, title: row.title },
    });

    return { document: row };
  }

  static async deleteDocument(schoolId, staffId, docId, actor, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);
    const [existing] = await database
      .select()
      .from(staffDocuments)
      .where(
        and(
          eq(staffDocuments.schoolId, schoolId),
          eq(staffDocuments.staffId, staffId),
          eq(staffDocuments.id, docId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Document not found");

    await database.delete(staffDocuments).where(eq(staffDocuments.id, docId));

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffDocument",
      entityId: docId,
      ...auditCtx,
      metadata: { staffId, title: existing.title },
    });

    return { deleted: true };
  }

  static async upsertEmergencyContact(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const now = new Date();

    if (input.isPrimary) {
      await database
        .update(staffEmergencyContacts)
        .set({ isPrimary: false })
        .where(
          and(
            eq(staffEmergencyContacts.schoolId, schoolId),
            eq(staffEmergencyContacts.staffId, staffId),
          ),
        );
    }

    const row = {
      id: randomUUID(),
      schoolId,
      staffId,
      name: input.name,
      relationship: input.relationship,
      phone: input.phone,
      altPhone: cleanNullable(input.altPhone),
      isPrimary: Boolean(input.isPrimary),
      createdAt: now,
    };
    await database.insert(staffEmergencyContacts).values(row);

    await database
      .update(staffProfiles)
      .set({
        onboardingChecklist: normalizeChecklist(
          { ...(profile.onboardingChecklist || {}), emergencyContact: true },
          ONBOARDING_CHECKLIST_ITEMS,
        ),
        updatedAt: now,
      })
      .where(eq(staffProfiles.id, staffId));

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffEmergencyContact",
      entityId: row.id,
      ...auditCtx,
      metadata: { staffId, name: row.name },
    });

    return { emergencyContact: row };
  }

  static async deleteEmergencyContact(schoolId, staffId, contactId, actor, auditCtx = {}) {
    const database = getDatabase();
    await assertStaffAccessible(database, schoolId, staffId, actor);
    const [existing] = await database
      .select()
      .from(staffEmergencyContacts)
      .where(
        and(
          eq(staffEmergencyContacts.schoolId, schoolId),
          eq(staffEmergencyContacts.staffId, staffId),
          eq(staffEmergencyContacts.id, contactId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Emergency contact not found");

    await database
      .delete(staffEmergencyContacts)
      .where(eq(staffEmergencyContacts.id, contactId));

    await recordAudit({
      action: "DELETE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffEmergencyContact",
      entityId: contactId,
      ...auditCtx,
      metadata: { staffId, name: existing.name },
    });

    return { deleted: true };
  }

  static async getStatutoryInfo(schoolId, staffId, actor, { reveal = false } = {}, auditCtx = {}) {
    const database = getDatabase();
    if (!canViewStatutory(actor)) {
      throw new ForbiddenError(
        "Statutory and bank details require Admin, Manager, Bursar, or explicit statutory access",
      );
    }
    await assertStaffAccessible(database, schoolId, staffId, actor);

    const [row] = await database
      .select()
      .from(staffStatutoryInfo)
      .where(and(eq(staffStatutoryInfo.schoolId, schoolId), eq(staffStatutoryInfo.staffId, staffId)))
      .limit(1);

    await recordAudit({
      action: reveal ? "STATUTORY_REVEAL" : "STATUTORY_VIEW",
      actorId: actor.id,
      schoolId,
      entityType: "StaffStatutoryInfo",
      entityId: staffId,
      ...auditCtx,
      metadata: { staffId, reveal: Boolean(reveal) },
    });

    return {
      statutory: formatStatutoryForActor(row, actor, { reveal: Boolean(reveal) }),
    };
  }

  static async updateStatutoryInfo(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    if (!canEditStatutory(actor)) {
      throw new ForbiddenError(
        "Updating statutory or bank records requires Admin, Manager, or authorized statutory access",
      );
    }
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const settings = await ensureBaseline(database, schoolId);
    const now = new Date();

    const [existing] = await database
      .select()
      .from(staffStatutoryInfo)
      .where(and(eq(staffStatutoryInfo.schoolId, schoolId), eq(staffStatutoryInfo.staffId, staffId)))
      .limit(1);

    const bankChanged =
      input.bankAccount !== undefined ||
      input.bankName !== undefined ||
      input.bankBranch !== undefined ||
      input.bankAccountName !== undefined;

    if (bankChanged && existing?.bankAccountEncrypted && !cleanNullable(input.reason)) {
      throw new BadRequestError("A reason is required when modifying existing bank account details");
    }

    const kraData =
      input.kraPin !== undefined
        ? encryptSensitiveValue(input.kraPin)
        : {
            encrypted: existing?.kraPinEncrypted || null,
            last4: existing?.kraPinLast4 || null,
          };
    const nssfData =
      input.nssfNo !== undefined
        ? encryptSensitiveValue(input.nssfNo)
        : {
            encrypted: existing?.nssfNoEncrypted || null,
            last4: existing?.nssfNoLast4 || null,
          };
    const shaData =
      input.shaNo !== undefined
        ? encryptSensitiveValue(input.shaNo)
        : {
            encrypted: existing?.shaNoEncrypted || null,
            last4: existing?.shaNoLast4 || null,
          };

    let bankAccountData = {
      encrypted: existing?.bankAccountEncrypted || null,
      last4: existing?.bankAccountLast4 || null,
    };
    let pendingBankChange = existing?.pendingBankChange || null;
    let nextBankName = existing?.bankName || null;
    let nextBankBranch = existing?.bankBranch || null;
    let nextBankAccountName = existing?.bankAccountName || null;

    if (bankChanged && input.requireTwoPersonApproval) {
      const candidateAcc =
        input.bankAccount !== undefined
          ? encryptSensitiveValue(input.bankAccount)
          : bankAccountData;
      pendingBankChange = {
        bankName: input.bankName !== undefined ? cleanNullable(input.bankName) : nextBankName,
        bankBranch:
          input.bankBranch !== undefined ? cleanNullable(input.bankBranch) : nextBankBranch,
        bankAccountName:
          input.bankAccountName !== undefined
            ? cleanNullable(input.bankAccountName)
            : nextBankAccountName,
        bankAccountEncrypted: candidateAcc.encrypted,
        bankAccountLast4: candidateAcc.last4,
        reason: cleanNullable(input.reason) || "Bank details update",
        requestedById: actor.id,
        requestedAt: now.toISOString(),
      };
    } else if (bankChanged) {
      if (input.bankAccount !== undefined) {
        bankAccountData = encryptSensitiveValue(input.bankAccount);
      }
      if (input.bankName !== undefined) nextBankName = cleanNullable(input.bankName);
      if (input.bankBranch !== undefined) nextBankBranch = cleanNullable(input.bankBranch);
      if (input.bankAccountName !== undefined) {
        nextBankAccountName = cleanNullable(input.bankAccountName);
      }
      pendingBankChange = null;
    }

    const retentionUntil = profile.dateLeft
      ? computeRetentionUntil(profile.dateLeft, settings.statutoryRetentionYears)
      : existing?.retentionUntil || null;

    const payload = {
      kraPinEncrypted: kraData.encrypted,
      kraPinLast4: kraData.last4,
      nssfNoEncrypted: nssfData.encrypted,
      nssfNoLast4: nssfData.last4,
      shaNoEncrypted: shaData.encrypted,
      shaNoLast4: shaData.last4,
      bankName: nextBankName,
      bankBranch: nextBankBranch,
      bankAccountName: nextBankAccountName,
      bankAccountEncrypted: bankAccountData.encrypted,
      bankAccountLast4: bankAccountData.last4,
      pendingBankChange,
      updatedById: actor.id,
      approvedById: pendingBankChange ? existing?.approvedById || null : actor.id,
      retentionUntil,
      updatedAt: now,
    };

    let saved;
    if (existing) {
      await database
        .update(staffStatutoryInfo)
        .set(payload)
        .where(eq(staffStatutoryInfo.id, existing.id));
      saved = { ...existing, ...payload };
    } else {
      saved = {
        id: randomUUID(),
        schoolId,
        staffId,
        ...payload,
        createdAt: now,
      };
      await database.insert(staffStatutoryInfo).values(saved);
    }

    await database
      .update(staffProfiles)
      .set({
        onboardingChecklist: normalizeChecklist(
          {
            ...(profile.onboardingChecklist || {}),
            statutoryNumbers: Boolean(kraData.last4 || nssfData.last4 || shaData.last4),
          },
          ONBOARDING_CHECKLIST_ITEMS,
        ),
        updatedAt: now,
      })
      .where(eq(staffProfiles.id, staffId));

    await recordAudit({
      action: pendingBankChange ? "STATUTORY_BANK_CHANGE_REQUESTED" : "STATUTORY_UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffStatutoryInfo",
      entityId: staffId,
      ...auditCtx,
      metadata: {
        staffId,
        reason: cleanNullable(input.reason),
        pendingTwoPersonApproval: Boolean(pendingBankChange),
      },
    });

    return {
      statutory: formatStatutoryForActor(saved, actor, { reveal: true }),
    };
  }

  static async approvePendingBankChange(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    if (!canEditStatutory(actor)) {
      throw new ForbiddenError("Only authorized HR administrators can approve bank detail changes");
    }
    await assertStaffAccessible(database, schoolId, staffId, actor);

    const [existing] = await database
      .select()
      .from(staffStatutoryInfo)
      .where(and(eq(staffStatutoryInfo.schoolId, schoolId), eq(staffStatutoryInfo.staffId, staffId)))
      .limit(1);
    if (!existing?.pendingBankChange) {
      throw new NotFoundError("No pending bank account change found for this staff member");
    }

    if (
      existing.pendingBankChange.requestedById === actor.id &&
      input.decision === "APPROVE"
    ) {
      throw new ForbiddenError(
        "Two-person approval requires a different administrator to approve this bank account change",
      );
    }

    const now = new Date();
    const pending = existing.pendingBankChange;
    const patch =
      input.decision === "APPROVE"
        ? {
            bankName: pending.bankName,
            bankBranch: pending.bankBranch,
            bankAccountName: pending.bankAccountName,
            bankAccountEncrypted: pending.bankAccountEncrypted,
            bankAccountLast4: pending.bankAccountLast4,
            pendingBankChange: null,
            approvedById: actor.id,
            updatedAt: now,
          }
        : {
            pendingBankChange: null,
            updatedAt: now,
          };

    await database
      .update(staffStatutoryInfo)
      .set(patch)
      .where(eq(staffStatutoryInfo.id, existing.id));

    await recordAudit({
      action:
        input.decision === "APPROVE"
          ? "STATUTORY_BANK_CHANGE_APPROVED"
          : "STATUTORY_BANK_CHANGE_REJECTED",
      actorId: actor.id,
      schoolId,
      entityType: "StaffStatutoryInfo",
      entityId: staffId,
      ...auditCtx,
      metadata: { staffId, note: cleanNullable(input.note) },
    });

    return {
      statutory: formatStatutoryForActor({ ...existing, ...patch }, actor, { reveal: true }),
    };
  }

  static async executeStatusTransition(database, schoolId, profile, settings, toStatus, effectiveDate, exitChecklistOverride, actorId) {
    const now = new Date();
    const isTerminal = TERMINAL_STAFF_STATUSES.includes(toStatus);
    const shouldDisableAccount = isTerminal || toStatus === "SUSPENDED";
    const mergedExitChecklist = normalizeChecklist(
      {
        ...(profile.exitChecklist || {}),
        ...(exitChecklistOverride || {}),
        ...(shouldDisableAccount && profile.userId ? { disableLogin: true } : {}),
      },
      EXIT_CHECKLIST_ITEMS,
    );

    const dateLeft = isTerminal ? normalizeIsoDate(effectiveDate) : null;

    await database
      .update(staffProfiles)
      .set({
        status: toStatus,
        dateLeft: isTerminal ? dateLeft : toStatus === "ACTIVE" ? null : profile.dateLeft,
        exitChecklist: isTerminal ? mergedExitChecklist : profile.exitChecklist,
        updatedAt: now,
      })
      .where(eq(staffProfiles.id, profile.id));

    if (isTerminal) {
      await database
        .update(staffRoleAssignments)
        .set({ isActive: false, updatedAt: now })
        .where(
          and(
            eq(staffRoleAssignments.schoolId, schoolId),
            eq(staffRoleAssignments.staffId, profile.id),
          ),
        );

      await database
        .update(staffEmployments)
        .set({
          endDate: dateLeft,
          isCurrent: false,
          updatedAt: now,
        })
        .where(
          and(
            eq(staffEmployments.schoolId, schoolId),
            eq(staffEmployments.staffId, profile.id),
            eq(staffEmployments.isCurrent, true),
          ),
        );

      const retentionUntil = computeRetentionUntil(dateLeft, settings.statutoryRetentionYears);
      await database
        .update(staffStatutoryInfo)
        .set({ retentionUntil, updatedAt: now })
        .where(eq(staffStatutoryInfo.staffId, profile.id));
    }

    if (profile.userId) {
      if (shouldDisableAccount) {
        await database
          .update(users)
          .set({
            isActive: false,
            currentSessionId: null,
            updatedAt: now,
          })
          .where(eq(users.id, profile.userId));
        await database
          .delete(refreshSessions)
          .where(eq(refreshSessions.userId, profile.userId));
        if (isTerminal) {
          await database
            .delete(staffModuleAccess)
            .where(eq(staffModuleAccess.userId, profile.userId));
        }
      } else if (toStatus === "ACTIVE") {
        await database
          .update(users)
          .set({ isActive: true, updatedAt: now })
          .where(eq(users.id, profile.userId));
      }
    }

    if (profile.legacyTeacherId) {
      await database
        .update(teachers)
        .set({ isActive: !shouldDisableAccount })
        .where(eq(teachers.id, profile.legacyTeacherId));
    }
    if (profile.legacyStaffId) {
      await database
        .update(staff)
        .set({ isActive: !shouldDisableAccount })
        .where(eq(staff.id, profile.legacyStaffId));
    }
  }

  static async changeStaffStatus(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);

    const needsTwoPerson =
      Boolean(input.requireTwoPersonApproval) && input.toStatus === "TERMINATED";
    const now = new Date();
    const effectiveDate = normalizeIsoDate(input.effectiveDate);

    const changeRow = {
      id: randomUUID(),
      schoolId,
      staffId,
      fromStatus: profile.status,
      toStatus: input.toStatus,
      effectiveDate,
      reason: input.reason,
      approvalStatus: needsTwoPerson ? "PENDING" : "EXECUTED",
      requestedById: actor.id,
      approvedById: needsTwoPerson ? null : actor.id,
      approvedAt: needsTwoPerson ? null : now,
      exitChecklist: input.exitChecklist
        ? normalizeChecklist(input.exitChecklist, EXIT_CHECKLIST_ITEMS)
        : profile.exitChecklist || {},
      notes: cleanNullable(input.notes),
      createdAt: now,
    };

    await database.insert(staffStatusChanges).values(changeRow);

    if (!needsTwoPerson) {
      await this.executeStatusTransition(
        database,
        schoolId,
        profile,
        settings,
        input.toStatus,
        effectiveDate,
        input.exitChecklist,
        actor.id,
      );
    }

    await recordAudit({
      action: needsTwoPerson ? "STAFF_STATUS_CHANGE_REQUESTED" : "STAFF_STATUS_CHANGED",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: staffId,
      ...auditCtx,
      metadata: {
        changeId: changeRow.id,
        fromStatus: profile.status,
        toStatus: input.toStatus,
        effectiveDate,
        reason: input.reason,
        pendingApproval: needsTwoPerson,
      },
    });

    return {
      statusChange: changeRow,
      pendingApproval: needsTwoPerson,
    };
  }

  static async approveStatusChange(schoolId, staffId, changeId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);

    const [change] = await database
      .select()
      .from(staffStatusChanges)
      .where(
        and(
          eq(staffStatusChanges.schoolId, schoolId),
          eq(staffStatusChanges.staffId, staffId),
          eq(staffStatusChanges.id, changeId),
        ),
      )
      .limit(1);
    if (!change) throw new NotFoundError("Status change request not found");
    if (change.approvalStatus !== "PENDING") {
      throw new BadRequestError("This status change has already been processed");
    }
    if (change.requestedById === actor.id && input.decision === "APPROVE") {
      throw new ForbiddenError(
        "Two-person approval requires a different administrator to approve termination",
      );
    }

    const now = new Date();
    const nextApprovalStatus = input.decision === "APPROVE" ? "EXECUTED" : "REJECTED";
    await database
      .update(staffStatusChanges)
      .set({
        approvalStatus: nextApprovalStatus,
        approvedById: actor.id,
        approvedAt: now,
        notes: cleanNullable(input.note) || change.notes,
      })
      .where(eq(staffStatusChanges.id, changeId));

    if (input.decision === "APPROVE") {
      await this.executeStatusTransition(
        database,
        schoolId,
        profile,
        settings,
        change.toStatus,
        change.effectiveDate,
        change.exitChecklist,
        actor.id,
      );
    }

    await recordAudit({
      action:
        input.decision === "APPROVE"
          ? "STAFF_STATUS_CHANGE_APPROVED"
          : "STAFF_STATUS_CHANGE_REJECTED",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: staffId,
      ...auditCtx,
      metadata: { changeId, toStatus: change.toStatus, note: cleanNullable(input.note) },
    });

    return {
      statusChange: {
        ...change,
        approvalStatus: nextApprovalStatus,
        approvedById: actor.id,
        approvedAt: now,
      },
    };
  }

  static async updateChecklist(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const isOnboarding = input.checklistType === "ONBOARDING";
    const items = isOnboarding ? ONBOARDING_CHECKLIST_ITEMS : EXIT_CHECKLIST_ITEMS;
    const normalized = normalizeChecklist(
      {
        ...(isOnboarding ? profile.onboardingChecklist : profile.exitChecklist),
        ...input.items,
      },
      items,
    );

    const patch = isOnboarding
      ? { onboardingChecklist: normalized, updatedAt: new Date() }
      : { exitChecklist: normalized, updatedAt: new Date() };

    await database
      .update(staffProfiles)
      .set(patch)
      .where(eq(staffProfiles.id, staffId));

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffChecklist",
      entityId: staffId,
      ...auditCtx,
      metadata: { checklistType: input.checklistType, checklist: normalized },
    });

    return { checklistType: input.checklistType, checklist: normalized };
  }

  static async manageAccount(schoolId, staffId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const profile = await assertStaffAccessible(database, schoolId, staffId, actor);
    const now = new Date();

    if (input.action === "DISABLE") {
      if (!profile.userId) {
        throw new BadRequestError("No login account is linked to this staff member");
      }
      await database
        .update(users)
        .set({ isActive: false, currentSessionId: null, updatedAt: now })
        .where(eq(users.id, profile.userId));
      await database
        .delete(refreshSessions)
        .where(eq(refreshSessions.userId, profile.userId));
      await recordAudit({
        action: "STAFF_ACCOUNT_DISABLED",
        actorId: actor.id,
        schoolId,
        entityType: "StaffProfile",
        entityId: staffId,
        ...auditCtx,
        metadata: { userId: profile.userId },
      });
      return { disabled: true, userId: profile.userId };
    }

    if (input.action === "LINK") {
      if (!input.userId) throw new BadRequestError("userId is required to link an account");
      const [userRow] = await database
        .select()
        .from(users)
        .where(and(eq(users.id, input.userId), eq(users.schoolId, schoolId)))
        .limit(1);
      if (!userRow) throw new NotFoundError("User account not found in this school");

      const existingLink = await database
        .select({ id: staffProfiles.id })
        .from(staffProfiles)
        .where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.userId, input.userId)))
        .limit(1);
      if (existingLink.length > 0 && existingLink[0].id !== staffId) {
        throw new ConflictError("This user account is already linked to another staff member");
      }

      await database
        .update(staffProfiles)
        .set({
          userId: input.userId,
          onboardingChecklist: normalizeChecklist(
            { ...(profile.onboardingChecklist || {}), userAccount: true },
            ONBOARDING_CHECKLIST_ITEMS,
          ),
          updatedAt: now,
        })
        .where(eq(staffProfiles.id, staffId));

      await recordAudit({
        action: "STAFF_ACCOUNT_LINKED",
        actorId: actor.id,
        schoolId,
        entityType: "StaffProfile",
        entityId: staffId,
        ...auditCtx,
        metadata: { userId: input.userId },
      });
      return { linked: true, userId: input.userId };
    }

    if (input.action === "CREATE") {
      if (profile.userId) {
        throw new ConflictError("This staff profile already has a linked login account");
      }
      const targetEmail = (cleanNullable(input.email) || cleanNullable(profile.email))?.toLowerCase();
      if (!targetEmail) {
        throw new BadRequestError("An email address is required to create a login account");
      }
      const dupEmail = await database
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, targetEmail))
        .limit(1);
      if (dupEmail.length > 0) {
        throw new ConflictError("A user account with this email already exists");
      }

      const [schoolRow] = await database
        .select({ schoolCode: schools.schoolCode, schoolName: schools.schoolName })
        .from(schools)
        .where(eq(schools.id, schoolId))
        .limit(1);
      const schoolCode = schoolRow?.schoolCode || "SMIS";
      const tempPassword = generateTempPassword(schoolCode);
      const passwordHash = await argon2.hash(tempPassword);
      const userId = randomUUID();
      const accountRole =
        input.role || (profile.category === "TEACHING" ? "TEACHER" : "STAFF");
      const username = `${profile.firstName}.${profile.lastName}`
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "")
        .slice(0, 24) + `.${profile.staffNo.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

      await database.insert(users).values({
        id: userId,
        schoolId,
        branchId: profile.branchId,
        fullName: fullNameOf(profile),
        username,
        email: targetEmail,
        phone: profile.phone,
        passwordHash,
        role: accountRole,
        isActive: !TERMINAL_STAFF_STATUSES.includes(profile.status),
        mustChangePassword: true,
        authProvider: "PASSWORD",
        createdAt: now,
        updatedAt: now,
      });

      if (accountRole === "STAFF" && Array.isArray(input.modulePermissions)) {
        const mods = Array.from(new Set(input.modulePermissions.filter(Boolean)));
        if (mods.length > 0) {
          await database.insert(staffModuleAccess).values(
            mods.map((mod) => ({
              id: randomUUID(),
              schoolId,
              userId,
              module: mod,
              canViewStatutory:
                mod === "STAFF_MANAGEMENT" ? Boolean(input.canViewStatutory) : false,
              grantedById: actor.id,
              createdAt: now,
            })),
          );
        }
      }

      await database
        .update(staffProfiles)
        .set({
          userId,
          email: targetEmail,
          onboardingChecklist: normalizeChecklist(
            { ...(profile.onboardingChecklist || {}), userAccount: true },
            ONBOARDING_CHECKLIST_ITEMS,
          ),
          updatedAt: now,
        })
        .where(eq(staffProfiles.id, staffId));

      await sendTemporaryCredentials({
        to: targetEmail,
        fullName: fullNameOf(profile),
        username,
        temporaryPassword: tempPassword,
        schoolName: schoolRow?.schoolName || "School SMIS",
      }).catch(() => {});

      await recordAudit({
        action: "STAFF_ACCOUNT_CREATED",
        actorId: actor.id,
        schoolId,
        entityType: "StaffProfile",
        entityId: staffId,
        ...auditCtx,
        metadata: { userId, role: accountRole },
      });

      return { created: true, userId, username };
    }

    // UPDATE_ACCESS
    if (!profile.userId) {
      throw new NotFoundError("No login account is linked to update");
    }
    const [targetUser] = await database
      .select()
      .from(users)
      .where(eq(users.id, profile.userId))
      .limit(1);
    if (!targetUser) throw new NotFoundError("Linked user account not found");

    const nextRole = input.role || targetUser.role;
    const nextIsActive =
      input.isActive !== undefined ? input.isActive : targetUser.isActive;
    await database
      .update(users)
      .set({
        role: nextRole,
        isActive: nextIsActive,
        ...(nextIsActive ? {} : { currentSessionId: null }),
        updatedAt: now,
      })
      .where(eq(users.id, profile.userId));

    if (!nextIsActive) {
      await database
        .delete(refreshSessions)
        .where(eq(refreshSessions.userId, profile.userId));
    }

    if (input.modulePermissions !== undefined || input.canViewStatutory !== undefined) {
      await database
        .delete(staffModuleAccess)
        .where(eq(staffModuleAccess.userId, profile.userId));
      const mods = Array.from(new Set((input.modulePermissions || []).filter(Boolean)));
      if (input.canViewStatutory && !mods.includes("STAFF_MANAGEMENT")) {
        mods.push("STAFF_MANAGEMENT");
      }
      if (mods.length > 0) {
        await database.insert(staffModuleAccess).values(
          mods.map((mod) => ({
            id: randomUUID(),
            schoolId,
            userId: profile.userId,
            module: mod,
            canViewStatutory:
              mod === "STAFF_MANAGEMENT" ? Boolean(input.canViewStatutory) : false,
            grantedById: actor.id,
            createdAt: now,
          })),
        );
      }
    }

    await recordAudit({
      action: "STAFF_ACCESS_UPDATED",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: staffId,
      ...auditCtx,
      metadata: {
        userId: profile.userId,
        role: nextRole,
        isActive: nextIsActive,
        modulePermissions: input.modulePermissions,
        canViewStatutory: Boolean(input.canViewStatutory),
      },
    });

    return { updated: true, userId: profile.userId };
  }

  // Departments CRUD
  static async listDepartments(schoolId) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const [deptRows, profiles, employments] = await Promise.all([
      database
        .select()
        .from(departments)
        .where(eq(departments.schoolId, schoolId))
        .orderBy(asc(departments.name)),
      database.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)),
      database
        .select()
        .from(staffEmployments)
        .where(and(eq(staffEmployments.schoolId, schoolId), eq(staffEmployments.isCurrent, true))),
    ]);

    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const countMap = new Map();
    for (const emp of employments) {
      if (!emp.departmentId) continue;
      const p = profileMap.get(emp.staffId);
      if (!p || TERMINAL_STAFF_STATUSES.includes(p.status)) continue;
      countMap.set(emp.departmentId, (countMap.get(emp.departmentId) || 0) + 1);
    }

    return {
      departments: deptRows.map((d) => {
        const head = d.headStaffId ? profileMap.get(d.headStaffId) : null;
        return {
          ...d,
          headStaffName: head ? fullNameOf(head) : null,
          staffCount: countMap.get(d.id) || 0,
        };
      }),
    };
  }

  static async createDepartment(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const existing = await database
      .select()
      .from(departments)
      .where(eq(departments.schoolId, schoolId));
    if (
      existing.some(
        (d) => d.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
      )
    ) {
      throw new ConflictError("A department with this name already exists");
    }

    const now = new Date();
    const row = {
      id: randomUUID(),
      schoolId,
      name: input.name.trim(),
      code: cleanNullable(input.code),
      description: cleanNullable(input.description),
      headStaffId: cleanNullable(input.headStaffId),
      isActive: input.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    await database.insert(departments).values(row);

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Department",
      entityId: row.id,
      ...auditCtx,
      metadata: { name: row.name, headStaffId: row.headStaffId },
    });

    return { department: row };
  }

  static async updateDepartment(schoolId, deptId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(departments)
      .where(and(eq(departments.schoolId, schoolId), eq(departments.id, deptId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Department not found");

    if (input.name) {
      const others = await database
        .select()
        .from(departments)
        .where(eq(departments.schoolId, schoolId));
      if (
        others.some(
          (d) =>
            d.id !== deptId &&
            d.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
        )
      ) {
        throw new ConflictError("Another department already uses this name");
      }
    }

    const patch = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.code !== undefined ? { code: cleanNullable(input.code) } : {}),
      ...(input.description !== undefined ? { description: cleanNullable(input.description) } : {}),
      ...(input.headStaffId !== undefined ? { headStaffId: cleanNullable(input.headStaffId) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    };
    await database.update(departments).set(patch).where(eq(departments.id, deptId));

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Department",
      entityId: deptId,
      ...auditCtx,
      metadata: { updatedFields: Object.keys(input) },
    });

    return { department: { ...existing, ...patch } };
  }

  // Leave Types & Balances
  static async listLeaveTypes(schoolId) {
    const database = getDatabase();
    const rows = await ensureLeaveTypes(database, schoolId);
    return {
      leaveTypes: rows.map((lt) => ({
        ...lt,
        daysPerYear: Number(lt.annualDays || 0),
        annualDays: Number(lt.annualDays || 0),
        maxCarryOverDays: Number(lt.maxCarryOverDays || 0),
      })),
    };
  }

  static async createLeaveType(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await ensureLeaveTypes(database, schoolId);
    const existing = await database
      .select()
      .from(leaveTypes)
      .where(eq(leaveTypes.schoolId, schoolId));
    if (
      existing.some(
        (lt) => lt.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
      )
    ) {
      throw new ConflictError("A leave type with this name already exists");
    }

    const row = {
      id: randomUUID(),
      schoolId,
      code:
        cleanNullable(input.code)?.toUpperCase() ||
        input.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 20),
      name: input.name.trim(),
      annualDays: String(input.annualDays),
      requiresApproval: input.requiresApproval !== false,
      isPaid: input.isPaid !== false,
      allowCarryOver: Boolean(input.allowCarryOver),
      maxCarryOverDays: String(input.maxCarryOverDays || 0),
      description: cleanNullable(input.description),
      isActive: input.isActive !== false,
    };
    await database.insert(leaveTypes).values(row);

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveType",
      entityId: row.id,
      ...auditCtx,
      metadata: { name: row.name, annualDays: input.annualDays },
    });

    return {
      leaveType: {
        ...row,
        daysPerYear: Number(row.annualDays),
        annualDays: Number(row.annualDays),
        maxCarryOverDays: Number(row.maxCarryOverDays),
      },
    };
  }

  static async updateLeaveType(schoolId, leaveTypeId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const [existing] = await database
      .select()
      .from(leaveTypes)
      .where(and(eq(leaveTypes.schoolId, schoolId), eq(leaveTypes.id, leaveTypeId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Leave type not found");

    const patch = {
      ...(input.code !== undefined ? { code: cleanNullable(input.code)?.toUpperCase() } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.annualDays !== undefined ? { annualDays: String(input.annualDays) } : {}),
      ...(input.requiresApproval !== undefined ? { requiresApproval: input.requiresApproval } : {}),
      ...(input.isPaid !== undefined ? { isPaid: input.isPaid } : {}),
      ...(input.allowCarryOver !== undefined ? { allowCarryOver: input.allowCarryOver } : {}),
      ...(input.maxCarryOverDays !== undefined
        ? { maxCarryOverDays: String(input.maxCarryOverDays) }
        : {}),
      ...(input.description !== undefined ? { description: cleanNullable(input.description) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };

    await database.update(leaveTypes).set(patch).where(eq(leaveTypes.id, leaveTypeId));

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveType",
      entityId: leaveTypeId,
      ...auditCtx,
      metadata: { updatedFields: Object.keys(input) },
    });

    const merged = { ...existing, ...patch };
    return {
      leaveType: {
        ...merged,
        daysPerYear: Number(merged.annualDays),
        annualDays: Number(merged.annualDays),
        maxCarryOverDays: Number(merged.maxCarryOverDays),
      },
    };
  }

  static async getOrInitBalance(database, schoolId, profile, leaveType, year) {
    const rows = await database
      .select()
      .from(leaveBalances)
      .where(
        and(
          eq(leaveBalances.schoolId, schoolId),
          eq(leaveBalances.leaveTypeId, leaveType.id),
          eq(leaveBalances.year, year),
          or(
            eq(leaveBalances.staffProfileId, profile.id),
            profile.legacyTeacherId ? eq(leaveBalances.teacherId, profile.legacyTeacherId) : sql`false`,
            profile.legacyStaffId ? eq(leaveBalances.staffId, profile.legacyStaffId) : sql`false`,
          ),
        ),
      )
      .limit(1);

    if (rows[0]) return rows[0];

    const created = {
      id: randomUUID(),
      schoolId,
      leaveTypeId: leaveType.id,
      teacherId: profile.legacyTeacherId || null,
      staffId: profile.legacyStaffId || null,
      staffProfileId: profile.id,
      year,
      entitledDays: String(leaveType.annualDays),
      usedDays: "0",
      carriedForwardDays: "0",
    };
    await database.insert(leaveBalances).values(created);
    return created;
  }

  static async listLeaveBalances(schoolId, actor, query = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const year = Number(query.year || new Date().getFullYear());

    const [profiles, leaveTypeRows, balances] = await Promise.all([
      database.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)),
      database.select().from(leaveTypes).where(eq(leaveTypes.schoolId, schoolId)),
      database
        .select()
        .from(leaveBalances)
        .where(and(eq(leaveBalances.schoolId, schoolId), eq(leaveBalances.year, year))),
    ]);

    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const targetStaffId = canManageStaffHr(actor)
      ? query.staffId || null
      : myProfile?.id || "__none__";

    const filteredProfiles = targetStaffId
      ? profiles.filter((p) => p.id === targetStaffId)
      : profiles.filter((p) => !TERMINAL_STAFF_STATUSES.includes(p.status));

    const results = [];
    for (const p of filteredProfiles) {
      for (const lt of leaveTypeRows.filter((t) => t.isActive)) {
        const existing = balances.find(
          (b) =>
            b.leaveTypeId === lt.id &&
            (b.staffProfileId === p.id ||
              (p.legacyTeacherId && b.teacherId === p.legacyTeacherId) ||
              (p.legacyStaffId && b.staffId === p.legacyStaffId)),
        );
        const entitled = Number(existing?.entitledDays ?? lt.annualDays);
        const carried = Number(existing?.carriedForwardDays ?? 0);
        const used = Number(existing?.usedDays ?? 0);
        results.push({
          id: existing?.id || `${p.id}-${lt.id}-${year}`,
          staffId: p.id,
          staffNo: p.staffNo,
          staffName: fullNameOf(p),
          leaveTypeId: lt.id,
          leaveTypeName: lt.name,
          isPaid: lt.isPaid,
          year,
          entitledDays: entitled,
          carriedForwardDays: carried,
          usedDays: used,
          remainingDays: Math.max(0, entitled + carried - used),
        });
      }
    }

    return { year, balances: results };
  }

  static async adjustLeaveBalance(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const profile = await assertStaffAccessible(database, schoolId, input.staffId, actor);
    const [lt] = await database
      .select()
      .from(leaveTypes)
      .where(and(eq(leaveTypes.schoolId, schoolId), eq(leaveTypes.id, input.leaveTypeId)))
      .limit(1);
    if (!lt) throw new NotFoundError("Leave type not found");

    const bal = await this.getOrInitBalance(database, schoolId, profile, lt, input.year);
    await database
      .update(leaveBalances)
      .set({
        entitledDays: String(input.entitledDays),
        carriedForwardDays: String(input.carriedForwardDays || 0),
        staffProfileId: profile.id,
      })
      .where(eq(leaveBalances.id, bal.id));

    await recordAudit({
      action: "LEAVE_BALANCE_ADJUSTED",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveBalance",
      entityId: bal.id,
      ...auditCtx,
      metadata: {
        staffId: profile.id,
        leaveTypeId: lt.id,
        year: input.year,
        entitledDays: input.entitledDays,
        carriedForwardDays: input.carriedForwardDays || 0,
      },
    });

    return {
      balance: {
        ...bal,
        entitledDays: Number(input.entitledDays),
        carriedForwardDays: Number(input.carriedForwardDays || 0),
        usedDays: Number(bal.usedDays || 0),
      },
    };
  }

  // Leave Requests Workflow
  static async listLeaveRequests(schoolId, actor, query = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const [requests, profiles, leaveTypeRows, employments, deptRows] =
      await Promise.all([
        database
          .select()
          .from(leaveRequests)
          .where(eq(leaveRequests.schoolId, schoolId))
          .orderBy(desc(leaveRequests.createdAt)),
        database.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)),
        database.select().from(leaveTypes).where(eq(leaveTypes.schoolId, schoolId)),
        database
          .select()
          .from(staffEmployments)
          .where(and(eq(staffEmployments.schoolId, schoolId), eq(staffEmployments.isCurrent, true))),
        database.select().from(departments).where(eq(departments.schoolId, schoolId)),
      ]);

    const profileById = new Map(profiles.map((p) => [p.id, p]));
    const profileByLegacyTeacher = new Map(
      profiles.filter((p) => p.legacyTeacherId).map((p) => [p.legacyTeacherId, p]),
    );
    const profileByLegacyStaff = new Map(
      profiles.filter((p) => p.legacyStaffId).map((p) => [p.legacyStaffId, p]),
    );
    const ltMap = new Map(leaveTypeRows.map((lt) => [lt.id, lt]));
    const empByStaff = new Map(employments.map((e) => [e.staffId, e]));
    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));

    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const hodDeptIds = await getHodDepartmentIds(database, schoolId, myProfile?.id);
    const hodDeptSet = new Set(hodDeptIds);
    const isHrManager = canManageStaffHr(actor);

    const resolveProfile = (r) =>
      (r.staffProfileId && profileById.get(r.staffProfileId)) ||
      (r.teacherId && profileByLegacyTeacher.get(r.teacherId)) ||
      (r.staffId && profileByLegacyStaff.get(r.staffId)) ||
      null;

    const filtered = requests.filter((r) => {
      const p = resolveProfile(r);
      const emp = p ? empByStaff.get(p.id) : null;
      if (!isHrManager) {
        const isMine = p && myProfile && p.id === myProfile.id;
        const isMyDept = emp?.departmentId && hodDeptSet.has(emp.departmentId);
        if (!isMine && !isMyDept) return false;
      }
      if (query.status && r.status !== query.status) return false;
      if (query.staffId && p?.id !== query.staffId) return false;
      if (query.mine === "true" && (!myProfile || p?.id !== myProfile.id)) return false;
      return true;
    });

    return {
      leaveRequests: filtered.map((r) => {
        const p = resolveProfile(r);
        const emp = p ? empByStaff.get(p.id) : null;
        const lt = ltMap.get(r.leaveTypeId);
        const cover = r.coverStaffId ? profileById.get(r.coverStaffId) : null;
        return {
          ...r,
          daysRequested: Number(r.daysRequested || 0),
          staffProfileId: p?.id || r.staffProfileId || null,
          staffNo: p?.staffNo || null,
          staffName: p ? fullNameOf(p) : "Staff member",
          departmentId: emp?.departmentId || null,
          departmentName: emp?.departmentId ? deptMap.get(emp.departmentId) || null : null,
          leaveTypeName: lt?.name || "Leave",
          isPaid: lt?.isPaid ?? true,
          coverStaffName: cover ? fullNameOf(cover) : null,
        };
      }),
    };
  }

  static async createLeaveRequest(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const isHrManager = canManageStaffHr(actor);

    let targetProfile = null;
    if (isHrManager && input.staffId) {
      targetProfile = await assertStaffAccessible(database, schoolId, input.staffId, actor);
    } else if (myProfile) {
      if (input.staffId && input.staffId !== myProfile.id && !isHrManager) {
        throw new ForbiddenError("You can only submit leave requests for yourself");
      }
      targetProfile = myProfile;
    }

    if (!targetProfile) {
      throw new NotFoundError("No staff profile is linked to your account");
    }

    if (TERMINAL_STAFF_STATUSES.includes(targetProfile.status)) {
      throw new BadRequestError("Exited staff members cannot submit leave requests");
    }

    const startDate = normalizeIsoDate(input.startDate);
    const endDate = normalizeIsoDate(input.endDate);
    if (!startDate || !endDate || endDate < startDate) {
      throw new BadRequestError("Leave end date must be on or after the start date");
    }

    const daysRequested =
      input.daysRequested ?? calculateLeaveDays(startDate, endDate, { excludeWeekends: true });
    if (!daysRequested || daysRequested <= 0) {
      throw new BadRequestError("Requested leave days must be greater than zero");
    }

    const [lt] = await database
      .select()
      .from(leaveTypes)
      .where(and(eq(leaveTypes.schoolId, schoolId), eq(leaveTypes.id, input.leaveTypeId)))
      .limit(1);
    if (!lt || !lt.isActive) {
      throw new NotFoundError("Active leave type not found");
    }

    // Overlap prevention against existing PENDING/APPROVED leave requests
    const existingRequests = await database
      .select()
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.schoolId, schoolId),
          or(
            eq(leaveRequests.staffProfileId, targetProfile.id),
            targetProfile.legacyTeacherId
              ? eq(leaveRequests.teacherId, targetProfile.legacyTeacherId)
              : sql`false`,
            targetProfile.legacyStaffId
              ? eq(leaveRequests.staffId, targetProfile.legacyStaffId)
              : sql`false`,
          ),
        ),
      );
    const conflicting = existingRequests.find(
      (r) =>
        (r.status === "PENDING" || r.status === "APPROVED") &&
        datesOverlap(startDate, endDate, r.startDate, r.endDate),
    );
    if (conflicting) {
      throw new ConflictError(
        `Dates overlap with an existing ${conflicting.status.toLowerCase()} leave request (${conflicting.startDate} to ${conflicting.endDate})`,
      );
    }

    const leaveYear = Number(startDate.slice(0, 4));
    const balance = await this.getOrInitBalance(database, schoolId, targetProfile, lt, leaveYear);
    const availableDays =
      Number(balance.entitledDays || 0) +
      Number(balance.carriedForwardDays || 0) -
      Number(balance.usedDays || 0);

    if (lt.isPaid && daysRequested > availableDays) {
      throw new BadRequestError(
        `Insufficient ${lt.name} balance: requested ${daysRequested} day(s), available ${availableDays} day(s)`,
      );
    }

    // Determine approval routing (optional two-level HOD -> Admin)
    const [currentEmp] = await database
      .select()
      .from(staffEmployments)
      .where(
        and(
          eq(staffEmployments.schoolId, schoolId),
          eq(staffEmployments.staffId, targetProfile.id),
          eq(staffEmployments.isCurrent, true),
        ),
      )
      .limit(1);

    let hasHod = false;
    if (settings.twoLevelLeaveApproval && currentEmp?.departmentId) {
      const [dept] = await database
        .select()
        .from(departments)
        .where(eq(departments.id, currentEmp.departmentId))
        .limit(1);
      if (dept?.headStaffId && dept.headStaffId !== targetProfile.id) {
        hasHod = true;
      }
    }

    const autoApprove = !lt.requiresApproval;
    const approvalStage = autoApprove
      ? "APPROVED"
      : hasHod
        ? "PENDING_HOD"
        : "PENDING_ADMIN";
    const status = autoApprove ? "APPROVED" : "PENDING";
    const now = new Date();

    const row = {
      id: randomUUID(),
      schoolId,
      leaveTypeId: lt.id,
      teacherId: targetProfile.legacyTeacherId || null,
      staffId: targetProfile.legacyStaffId || null,
      staffProfileId: targetProfile.id,
      coverStaffId: cleanNullable(input.coverStaffId),
      startDate,
      endDate,
      daysRequested: String(daysRequested),
      reason: input.reason,
      approvalStage,
      hodReviewedById: null,
      hodReviewedAt: null,
      hodNote: null,
      status,
      reviewedById: autoApprove ? actor.id : null,
      reviewedAt: autoApprove ? now : null,
      reviewNote: autoApprove ? "Auto-approved (no approval required)" : null,
      createdAt: now,
    };

    await database.insert(leaveRequests).values(row);

    if (autoApprove) {
      await database
        .update(leaveBalances)
        .set({
          usedDays: String(Number(balance.usedDays || 0) + daysRequested),
        })
        .where(eq(leaveBalances.id, balance.id));
    }

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveRequest",
      entityId: row.id,
      ...auditCtx,
      metadata: {
        staffId: targetProfile.id,
        leaveType: lt.name,
        startDate,
        endDate,
        daysRequested,
        approvalStage,
      },
    });

    return {
      leaveRequest: {
        ...row,
        daysRequested,
        staffName: fullNameOf(targetProfile),
        leaveTypeName: lt.name,
      },
    };
  }

  static async approveLeaveRequest(schoolId, requestId, actor, input = {}, auditCtx = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const [reqRow] = await database
      .select()
      .from(leaveRequests)
      .where(and(eq(leaveRequests.schoolId, schoolId), eq(leaveRequests.id, requestId)))
      .limit(1);
    if (!reqRow) throw new NotFoundError("Leave request not found");
    if (reqRow.status !== "PENDING") {
      throw new BadRequestError(`Cannot approve a leave request that is ${reqRow.status}`);
    }

    const [profile] = await database
      .select()
      .from(staffProfiles)
      .where(
        and(
          eq(staffProfiles.schoolId, schoolId),
          reqRow.staffProfileId
            ? eq(staffProfiles.id, reqRow.staffProfileId)
            : reqRow.teacherId
              ? eq(staffProfiles.legacyTeacherId, reqRow.teacherId)
              : eq(staffProfiles.legacyStaffId, reqRow.staffId),
        ),
      )
      .limit(1);
    if (!profile) throw new NotFoundError("Staff profile for leave request not found");

    const isHrManager = canManageStaffHr(actor);
    const actorProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const hodDeptIds = await getHodDepartmentIds(database, schoolId, actorProfile?.id);
    const [currentEmp] = await database
      .select()
      .from(staffEmployments)
      .where(
        and(
          eq(staffEmployments.schoolId, schoolId),
          eq(staffEmployments.staffId, profile.id),
          eq(staffEmployments.isCurrent, true),
        ),
      )
      .limit(1);

    const isDeptHod =
      Boolean(currentEmp?.departmentId) && hodDeptIds.includes(currentEmp.departmentId);

    if (!isHrManager && !(isDeptHod && reqRow.approvalStage === "PENDING_HOD")) {
      throw new ForbiddenError("You do not have permission to approve this leave request stage");
    }

    if (profile.userId && profile.userId === actor.id && !["ADMIN", "SUPER_ADMIN"].includes(normalizeRoleName(actor.role))) {
      throw new ForbiddenError("You cannot approve your own leave request");
    }

    const [lt] = await database
      .select()
      .from(leaveTypes)
      .where(eq(leaveTypes.id, reqRow.leaveTypeId))
      .limit(1);
    const now = new Date();
    const coverStaffId =
      input.coverStaffId !== undefined ? cleanNullable(input.coverStaffId) : reqRow.coverStaffId;

    // HOD step only advances to PENDING_ADMIN when actor is not HR Admin/Manager
    if (reqRow.approvalStage === "PENDING_HOD" && !isHrManager) {
      await database
        .update(leaveRequests)
        .set({
          approvalStage: "PENDING_ADMIN",
          hodReviewedById: actor.id,
          hodReviewedAt: now,
          hodNote: cleanNullable(input.note),
          coverStaffId,
        })
        .where(eq(leaveRequests.id, reqRow.id));

      if (profile.email) {
        await sendStaffLeaveDecisionEmail({
          to: profile.email,
          staffName: fullNameOf(profile),
          leaveTypeName: lt?.name,
          startDate: reqRow.startDate,
          endDate: reqRow.endDate,
          daysRequested: Number(reqRow.daysRequested),
          decision: "APPROVED",
          stage: "PENDING_ADMIN",
          note: input.note,
        }).catch(() => {});
      }

      await recordAudit({
        action: "LEAVE_HOD_RECOMMENDED",
        actorId: actor.id,
        schoolId,
        entityType: "LeaveRequest",
        entityId: reqRow.id,
        ...auditCtx,
        metadata: { staffId: profile.id, note: cleanNullable(input.note) },
      });

      return {
        leaveRequest: {
          ...reqRow,
          approvalStage: "PENDING_ADMIN",
          hodReviewedById: actor.id,
          hodReviewedAt: now,
          hodNote: cleanNullable(input.note),
          coverStaffId,
        },
      };
    }

    // Final Admin/HR approval
    const leaveYear = Number(String(reqRow.startDate).slice(0, 4));
    const days = Number(reqRow.daysRequested || 0);
    if (lt) {
      const balance = await this.getOrInitBalance(database, schoolId, profile, lt, leaveYear);
      await database
        .update(leaveBalances)
        .set({
          usedDays: String(Number(balance.usedDays || 0) + days),
          staffProfileId: profile.id,
        })
        .where(eq(leaveBalances.id, balance.id));
    }

    await database
      .update(leaveRequests)
      .set({
        status: "APPROVED",
        approvalStage: "APPROVED",
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: cleanNullable(input.note),
        coverStaffId,
      })
      .where(eq(leaveRequests.id, reqRow.id));

    const todayIso = new Date().toISOString().slice(0, 10);
    if (reqRow.startDate <= todayIso && reqRow.endDate >= todayIso && profile.status === "ACTIVE") {
      await database
        .update(staffProfiles)
        .set({ status: "ON_LEAVE", updatedAt: now })
        .where(eq(staffProfiles.id, profile.id));
    }

    if (profile.email) {
      await sendStaffLeaveDecisionEmail({
        to: profile.email,
        staffName: fullNameOf(profile),
        leaveTypeName: lt?.name,
        startDate: reqRow.startDate,
        endDate: reqRow.endDate,
        daysRequested: days,
        decision: "APPROVED",
        stage: "APPROVED",
        note: input.note,
      }).catch(() => {});
    }

    await recordAudit({
      action: "LEAVE_APPROVED",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveRequest",
      entityId: reqRow.id,
      ...auditCtx,
      metadata: {
        staffId: profile.id,
        daysRequested: days,
        startDate: reqRow.startDate,
        endDate: reqRow.endDate,
        coverStaffId,
      },
    });

    return {
      leaveRequest: {
        ...reqRow,
        status: "APPROVED",
        approvalStage: "APPROVED",
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: cleanNullable(input.note),
        coverStaffId,
      },
    };
  }

  static async rejectLeaveRequest(schoolId, requestId, actor, input = {}, auditCtx = {}) {
    const database = getDatabase();
    const [reqRow] = await database
      .select()
      .from(leaveRequests)
      .where(and(eq(leaveRequests.schoolId, schoolId), eq(leaveRequests.id, requestId)))
      .limit(1);
    if (!reqRow) throw new NotFoundError("Leave request not found");
    if (reqRow.status !== "PENDING") {
      throw new BadRequestError(`Cannot reject a leave request that is ${reqRow.status}`);
    }

    const [profile] = await database
      .select()
      .from(staffProfiles)
      .where(
        and(
          eq(staffProfiles.schoolId, schoolId),
          reqRow.staffProfileId
            ? eq(staffProfiles.id, reqRow.staffProfileId)
            : reqRow.teacherId
              ? eq(staffProfiles.legacyTeacherId, reqRow.teacherId)
              : eq(staffProfiles.legacyStaffId, reqRow.staffId),
        ),
      )
      .limit(1);

    const isHrManager = canManageStaffHr(actor);
    if (!isHrManager) {
      const actorProfile = await getActorStaffProfile(database, schoolId, actor?.id);
      const hodDeptIds = await getHodDepartmentIds(database, schoolId, actorProfile?.id);
      const [emp] = profile
        ? await database
            .select()
            .from(staffEmployments)
            .where(
              and(
                eq(staffEmployments.schoolId, schoolId),
                eq(staffEmployments.staffId, profile.id),
                eq(staffEmployments.isCurrent, true),
              ),
            )
            .limit(1)
        : [];
      const isDeptHod = emp?.departmentId && hodDeptIds.includes(emp.departmentId);
      if (!isDeptHod) {
        throw new ForbiddenError("You do not have permission to reject this leave request");
      }
    }

    const now = new Date();
    await database
      .update(leaveRequests)
      .set({
        status: "REJECTED",
        approvalStage: "REJECTED",
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: cleanNullable(input.note),
      })
      .where(eq(leaveRequests.id, reqRow.id));

    if (profile?.email) {
      const [lt] = await database
        .select()
        .from(leaveTypes)
        .where(eq(leaveTypes.id, reqRow.leaveTypeId))
        .limit(1);
      await sendStaffLeaveDecisionEmail({
        to: profile.email,
        staffName: fullNameOf(profile),
        leaveTypeName: lt?.name,
        startDate: reqRow.startDate,
        endDate: reqRow.endDate,
        daysRequested: Number(reqRow.daysRequested),
        decision: "REJECTED",
        stage: "REJECTED",
        note: input.note,
      }).catch(() => {});
    }

    await recordAudit({
      action: "LEAVE_REJECTED",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveRequest",
      entityId: reqRow.id,
      ...auditCtx,
      metadata: { staffId: profile?.id || null, note: cleanNullable(input.note) },
    });

    return {
      leaveRequest: {
        ...reqRow,
        status: "REJECTED",
        approvalStage: "REJECTED",
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: cleanNullable(input.note),
      },
    };
  }

  static async cancelLeaveRequest(schoolId, requestId, actor, auditCtx = {}) {
    const database = getDatabase();
    const [reqRow] = await database
      .select()
      .from(leaveRequests)
      .where(and(eq(leaveRequests.schoolId, schoolId), eq(leaveRequests.id, requestId)))
      .limit(1);
    if (!reqRow) throw new NotFoundError("Leave request not found");
    if (reqRow.status === "CANCELLED" || reqRow.status === "REJECTED") {
      throw new BadRequestError(`Leave request is already ${reqRow.status}`);
    }

    const actorProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    const isOwner =
      actorProfile &&
      (reqRow.staffProfileId === actorProfile.id ||
        (actorProfile.legacyTeacherId && reqRow.teacherId === actorProfile.legacyTeacherId) ||
        (actorProfile.legacyStaffId && reqRow.staffId === actorProfile.legacyStaffId));
    const isHrManager = canManageStaffHr(actor);

    if (!isHrManager && !isOwner) {
      throw new ForbiddenError("You can only cancel your own leave requests");
    }
    if (!isHrManager && reqRow.status !== "PENDING") {
      throw new ForbiddenError("Approved leave can only be cancelled by HR administration");
    }

    const wasApproved = reqRow.status === "APPROVED";
    await database
      .update(leaveRequests)
      .set({ status: "CANCELLED", approvalStage: "CANCELLED" })
      .where(eq(leaveRequests.id, reqRow.id));

    if (wasApproved && reqRow.staffProfileId) {
      const leaveYear = Number(String(reqRow.startDate).slice(0, 4));
      const [bal] = await database
        .select()
        .from(leaveBalances)
        .where(
          and(
            eq(leaveBalances.schoolId, schoolId),
            eq(leaveBalances.staffProfileId, reqRow.staffProfileId),
            eq(leaveBalances.leaveTypeId, reqRow.leaveTypeId),
            eq(leaveBalances.year, leaveYear),
          ),
        )
        .limit(1);
      if (bal) {
        const refunded = Math.max(
          0,
          Number(bal.usedDays || 0) - Number(reqRow.daysRequested || 0),
        );
        await database
          .update(leaveBalances)
          .set({ usedDays: String(refunded) })
          .where(eq(leaveBalances.id, bal.id));
      }
    }

    await recordAudit({
      action: "LEAVE_CANCELLED",
      actorId: actor.id,
      schoolId,
      entityType: "LeaveRequest",
      entityId: reqRow.id,
      ...auditCtx,
      metadata: { wasApproved },
    });

    return { leaveRequest: { ...reqRow, status: "CANCELLED", approvalStage: "CANCELLED" } };
  }

  // Self-service (/staff/me)
  static async getSelfService(schoolId, actor) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    if (!myProfile) {
      throw new NotFoundError("No staff profile is linked to your account");
    }
    return this.getStaffProfile(schoolId, myProfile.id, actor);
  }

  static async updateSelfService(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    await ensureBaseline(database, schoolId);
    const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
    if (!myProfile) {
      throw new NotFoundError("No staff profile is linked to your account");
    }

    const now = new Date();
    const patch = {
      ...(input.phone !== undefined ? { phone: cleanNullable(input.phone) } : {}),
      ...(input.address !== undefined ? { address: cleanNullable(input.address) } : {}),
      updatedAt: now,
    };

    if (input.phone !== undefined || input.address !== undefined) {
      await database
        .update(staffProfiles)
        .set(patch)
        .where(eq(staffProfiles.id, myProfile.id));
      if (input.phone !== undefined && myProfile.userId) {
        await database
          .update(users)
          .set({ phone: cleanNullable(input.phone), updatedAt: now })
          .where(eq(users.id, myProfile.userId));
      }
    }

    if (Array.isArray(input.emergencyContacts)) {
      await database
        .delete(staffEmergencyContacts)
        .where(
          and(
            eq(staffEmergencyContacts.schoolId, schoolId),
            eq(staffEmergencyContacts.staffId, myProfile.id),
          ),
        );
      if (input.emergencyContacts.length > 0) {
        await database.insert(staffEmergencyContacts).values(
          input.emergencyContacts.map((c, idx) => ({
            id: randomUUID(),
            schoolId,
            staffId: myProfile.id,
            name: c.name,
            relationship: c.relationship,
            phone: c.phone,
            altPhone: cleanNullable(c.altPhone),
            isPrimary: idx === 0 ? true : Boolean(c.isPrimary),
            createdAt: now,
          })),
        );
      }
    }

    await recordAudit({
      action: "SELF_SERVICE_UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffProfile",
      entityId: myProfile.id,
      ...auditCtx,
      metadata: { updatedFields: Object.keys(input) },
    });

    return this.getStaffProfile(schoolId, myProfile.id, actor);
  }

  // Settings, Alerts, Reports
  static async getSettings(schoolId) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    return { settings };
  }

  static async updateSettings(schoolId, actor, input, auditCtx = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const patch = {
      ...(input.retirementAge !== undefined ? { retirementAge: input.retirementAge } : {}),
      ...(input.twoLevelLeaveApproval !== undefined
        ? { twoLevelLeaveApproval: input.twoLevelLeaveApproval }
        : {}),
      ...(input.publicDirectoryEnabled !== undefined
        ? { publicDirectoryEnabled: input.publicDirectoryEnabled }
        : {}),
      ...(input.contractAlertDays !== undefined
        ? { contractAlertDays: input.contractAlertDays }
        : {}),
      ...(input.probationAlertDays !== undefined
        ? { probationAlertDays: input.probationAlertDays }
        : {}),
      ...(input.documentAlertDays !== undefined
        ? { documentAlertDays: input.documentAlertDays }
        : {}),
      ...(input.overdueLeaveHours !== undefined
        ? { overdueLeaveHours: input.overdueLeaveHours }
        : {}),
      ...(input.statutoryRetentionYears !== undefined
        ? { statutoryRetentionYears: input.statutoryRetentionYears }
        : {}),
      ...(input.staffNoPrefix !== undefined
        ? { staffNoPrefix: input.staffNoPrefix.toUpperCase() }
        : {}),
      updatedAt: new Date(),
    };
    await database
      .update(staffHrSettings)
      .set(patch)
      .where(eq(staffHrSettings.id, settings.id));

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "StaffHrSettings",
      entityId: settings.id,
      ...auditCtx,
      metadata: patch,
    });

    return { settings: { ...settings, ...patch } };
  }

  static async getAlerts(schoolId, actor, { sendNotifications = false } = {}) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const [profiles, employments, docs, quals, leaveRows] = await Promise.all([
      database.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)),
      database.select().from(staffEmployments).where(eq(staffEmployments.schoolId, schoolId)),
      database.select().from(staffDocuments).where(eq(staffDocuments.schoolId, schoolId)),
      database.select().from(staffQualifications).where(eq(staffQualifications.schoolId, schoolId)),
      database
        .select()
        .from(leaveRequests)
        .where(and(eq(leaveRequests.schoolId, schoolId), eq(leaveRequests.status, "PENDING"))),
    ]);

    const result = buildStaffAlerts({
      profiles,
      employments,
      documents: docs,
      qualifications: quals,
      leaveRequests: leaveRows,
      settings,
    });

    if (sendNotifications && result.alerts.length > 0 && actor?.email) {
      const highAlerts = result.alerts.slice(0, 5);
      await sendStaffHrAlertEmail({
        to: actor.email,
        recipientName: actor.fullName,
        alertTitle: `${result.alerts.length} HR compliance alert(s) require review`,
        summary: highAlerts.map((a) => `${a.staffName}: ${a.title}`).join("; "),
      }).catch(() => {});
    }

    return result;
  }

  static async getReports(schoolId, actor) {
    const database = getDatabase();
    const settings = await ensureBaseline(database, schoolId);
    const [
      profiles,
      employments,
      deptRows,
      leaveTypeRows,
      leaveRows,
      roleRows,
      allocations,
      subjectRows,
      streamRows,
      classRows,
    ] = await Promise.all([
      database.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)),
      database.select().from(staffEmployments).where(eq(staffEmployments.schoolId, schoolId)),
      database.select().from(departments).where(eq(departments.schoolId, schoolId)),
      database.select().from(leaveTypes).where(eq(leaveTypes.schoolId, schoolId)),
      database.select().from(leaveRequests).where(eq(leaveRequests.schoolId, schoolId)),
      database.select().from(staffRoleAssignments).where(eq(staffRoleAssignments.schoolId, schoolId)),
      database.select().from(subjectAllocations).where(eq(subjectAllocations.schoolId, schoolId)),
      database.select({ id: subjects.id, name: subjects.name }).from(subjects).where(eq(subjects.schoolId, schoolId)),
      database.select({ id: streams.id, name: streams.name }).from(streams).where(eq(streams.schoolId, schoolId)),
      database.select({ id: classLevels.id, name: classLevels.name }).from(classLevels).where(eq(classLevels.schoolId, schoolId)),
    ]);

    const role = normalizeRoleName(actor?.role);
    let scopedProfiles = profiles;
    if (!canManageStaffHr(actor) && role !== "BURSAR") {
      const myProfile = await getActorStaffProfile(database, schoolId, actor?.id);
      const hodDeptIds = await getHodDepartmentIds(database, schoolId, myProfile?.id);
      if (hodDeptIds.length === 0) {
        throw new ForbiddenError("You do not have permission to view HR reports");
      }
      const hodSet = new Set(hodDeptIds);
      const currentEmp = new Map(
        employments.filter((e) => e.isCurrent).map((e) => [e.staffId, e]),
      );
      scopedProfiles = profiles.filter((p) =>
        hodSet.has(currentEmp.get(p.id)?.departmentId),
      );
    }

    return buildStaffReports({
      profiles: scopedProfiles,
      employments,
      departments: deptRows,
      leaveTypes: leaveTypeRows,
      leaveRequests: leaveRows,
      roleAssignments: roleRows,
      allocations,
      subjects: subjectRows,
      streams: streamRows,
      classLevels: classRows,
      settings,
    });
  }
}
