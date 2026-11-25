// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Stateful Teachers & Staff Management HR mock store and API handlers.

import {
  BRANCH_MAIN_ID,
  BRANCH_WEST_ID,
  isoDaysFromToday,
  isoMinutesAgo,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";
import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";
import { devMockTimetableApi } from "./devMockTimetable.js";

const TERMINAL_STATUSES = ["RESIGNED", "RETIRED", "TERMINATED", "DECEASED"];

const ONBOARDING_CHECKLIST_ITEMS = [
  { key: "contractSigned", label: "Signed employment contract filed" },
  { key: "idCopy", label: "National ID / passport verified" },
  { key: "certificates", label: "Academic & professional certificates checked" },
  { key: "statutoryNumbers", label: "KRA PIN, NSSF & SHA numbers recorded" },
  { key: "emergencyContact", label: "Primary emergency contact recorded" },
  { key: "userAccount", label: "System login account & module access set" },
];

const EXIT_CHECKLIST_ITEMS = [
  { key: "keysReturned", label: "Keys, ID badge & campus access returned" },
  { key: "libraryCleared", label: "Library books & media returned" },
  { key: "assetsReturned", label: "Laptop, lab or school assets returned" },
  { key: "handoverCompleted", label: "Class/department handover notes signed" },
  { key: "financeCleared", label: "Finance / imprest clearance completed" },
  { key: "disableLogin", label: "System login & active sessions revoked" },
];

function nextId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
}

function fullNameOf(p) {
  return [p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(" ").trim();
}

function maskValue(value, keepLast = 4) {
  if (!value) return null;
  const s = String(value).trim();
  if (!s) return null;
  if (s.length <= keepLast) return "*".repeat(s.length);
  return `${"*".repeat(Math.max(4, s.length - keepLast))}${s.slice(-keepLast)}`;
}

function maskNationalId(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (s.length <= 4) return "*".repeat(s.length);
  return `${"*".repeat(s.length - 4)}${s.slice(-4)}`;
}

function computeRetirementDate(dob, retirementAge = 60) {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(String(dob).slice(0, 10))) return null;
  const [y, m, d] = String(dob).slice(0, 10).split("-").map(Number);
  const age = Math.max(40, Math.min(85, Number(retirementAge || 60)));
  return `${y + age}-${String(m).padStart(2, "0")}-${String(m === 2 && d === 29 ? 28 : d).padStart(2, "0")}`;
}

function computeRetentionUntil(dateLeft, retentionYears = 7) {
  if (!dateLeft || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateLeft).slice(0, 10))) return null;
  const [y, m, d] = String(dateLeft).slice(0, 10).split("-").map(Number);
  return `${y + Number(retentionYears || 7)}-${String(m).padStart(2, "0")}-${String(m === 2 && d === 29 ? 28 : d).padStart(2, "0")}`;
}

function daysBetweenIso(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const a = Date.parse(`${String(fromIso).slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${String(toIso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

function calculateLeaveDays(fromDate, toDate) {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  const start = Date.parse(`${String(fromDate).slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${String(toDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  let total = 0;
  let weekdays = 0;
  for (let ts = start; ts <= end; ts += 86_400_000) {
    total += 1;
    const day = new Date(ts).getUTCDay();
    if (day !== 0 && day !== 6) weekdays += 1;
  }
  return weekdays > 0 ? weekdays : total;
}

function datesOverlap(aStart, aEnd, bStart, bEnd) {
  return String(aStart).slice(0, 10) <= String(bEnd).slice(0, 10) && String(bStart).slice(0, 10) <= String(aEnd).slice(0, 10);
}

function isSafeDocumentUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/api/")) return true;
  if (/^data:(application\/pdf|image\/png|image\/jpeg|image\/webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getActor(store) {
  return store.currentUser || store.users?.[0] || { id: "dev-user-admin-001", role: "ADMIN" };
}

function canManageHr(actor) {
  const role = String(actor?.role || "").toUpperCase();
  if (["ADMIN", "SUPER_ADMIN", "MANAGER", "BRANCH_ADMIN"].includes(role)) return true;
  return role === "STAFF" && Array.isArray(actor?.modulePermissions) && actor.modulePermissions.includes("STAFF_MANAGEMENT");
}

function canViewStatutory(actor) {
  const role = String(actor?.role || "").toUpperCase();
  if (["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(role)) return true;
  return Boolean(actor?.canViewStatutoryStaff);
}

function canEditStatutory(actor) {
  const role = String(actor?.role || "").toUpperCase();
  if (["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(role)) return true;
  return Boolean(actor?.canViewStatutoryStaff);
}

function buildInitialStaffHrState() {
  const today = isoDaysFromToday(0);
  const currentYear = Number(today.slice(0, 4));

  const settings = {
    id: "dev-hr-settings-1",
    schoolId: DEV_MOCK_SCHOOL_ID,
    retirementAge: 60,
    twoLevelLeaveApproval: true,
    publicDirectoryEnabled: true,
    contractAlertDays: 60,
    probationAlertDays: 30,
    documentAlertDays: 60,
    overdueLeaveHours: 72,
    statutoryRetentionYears: 7,
    staffNoPrefix: "STF",
    nextStaffSequence: 10,
  };

  const departments = [
    { id: "dev-dept-math", schoolId: DEV_MOCK_SCHOOL_ID, name: "Mathematics", code: "MATH", description: "Junior & senior mathematics curriculum", headStaffId: "dev-sp-tch-1", isActive: true },
    { id: "dev-dept-sci", schoolId: DEV_MOCK_SCHOOL_ID, name: "Integrated Science", code: "SCI", description: "Biology, Chemistry, Physics & Science Labs", headStaffId: "dev-sp-tch-2", isActive: true },
    { id: "dev-dept-lang", schoolId: DEV_MOCK_SCHOOL_ID, name: "Languages & Humanities", code: "LANG", description: "English, Kiswahili, Social Studies", headStaffId: "dev-sp-tch-3", isActive: true },
    { id: "dev-dept-admin", schoolId: DEV_MOCK_SCHOOL_ID, name: "Administration & Registry", code: "ADM", description: "Campus leadership, admissions & school office", headStaffId: "dev-sp-ba-1", isActive: true },
    { id: "dev-dept-fin", schoolId: DEV_MOCK_SCHOOL_ID, name: "Finance & Bursary", code: "FIN", description: "Tuition billing, procurement & accounts", headStaffId: "dev-sp-bursar-1", isActive: true },
    { id: "dev-dept-ops", schoolId: DEV_MOCK_SCHOOL_ID, name: "Support & Campus Operations", code: "OPS", description: "Security, transport, catering & maintenance", headStaffId: null, isActive: true },
  ];

  const staffProfiles = [
    {
      id: "dev-sp-ba-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: "dev-user-ba-001",
      legacyTeacherId: null,
      legacyStaffId: null,
      staffNo: "EMP-002",
      firstName: "Samuel",
      middleName: "Kariuki",
      lastName: "Njoroge",
      gender: "MALE",
      dateOfBirth: "1974-08-18",
      nationalId: "13904512",
      passportNumber: null,
      phone: "+254712345001",
      email: "principal.main@acaciagrove.ac.ke",
      address: "Karen Hardy Estate, Nairobi",
      category: "ADMIN",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2020-01-06",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-ba-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_WEST_ID,
      userId: "dev-user-ba-002",
      legacyTeacherId: null,
      legacyStaffId: null,
      staffNo: "EMP-005",
      firstName: "Beatrice",
      middleName: "",
      lastName: "Mutiso",
      gender: "FEMALE",
      dateOfBirth: "1981-04-22",
      nationalId: "22184930",
      passportNumber: null,
      phone: "+254712345002",
      email: "head.westlands@acaciagrove.ac.ke",
      address: "Westlands Rhapta Rd, Nairobi",
      category: "ADMIN",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2021-05-03",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-tch-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: "dev-tch-1",
      legacyTeacherId: "dev-tch-1",
      legacyStaffId: null,
      staffNo: "TSC-408219",
      firstName: "Daniel",
      middleName: "",
      lastName: "Karanja",
      gender: "MALE",
      dateOfBirth: "1988-03-11",
      nationalId: "26490123",
      passportNumber: null,
      phone: "+254722114401",
      email: "daniel.karanja@acaciagrove.ac.ke",
      address: "Lang'ata Southlands, Nairobi",
      category: "TEACHING",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2022-01-10",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-tch-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: "dev-tch-2",
      legacyTeacherId: "dev-tch-2",
      legacyStaffId: null,
      staffNo: "TSC-392104",
      firstName: "Lydia",
      middleName: "",
      lastName: "Chebet",
      gender: "FEMALE",
      dateOfBirth: "1990-11-04",
      nationalId: "28910455",
      passportNumber: null,
      phone: "+254722114402",
      email: "lydia.chebet@acaciagrove.ac.ke",
      address: "Ngong Road, Nairobi",
      category: "TEACHING",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2022-09-01",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-tch-3",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_WEST_ID,
      userId: "dev-tch-3",
      legacyTeacherId: "dev-tch-3",
      legacyStaffId: null,
      staffNo: "TSC-417892",
      firstName: "Peter",
      middleName: "Otieno",
      lastName: "Omondi",
      gender: "MALE",
      dateOfBirth: "1986-06-29",
      nationalId: "25390118",
      passportNumber: null,
      phone: "+254722114403",
      email: "peter.omondi@acaciagrove.ac.ke",
      address: "Kilimani Lenana Rd, Nairobi",
      category: "TEACHING",
      status: "ON_LEAVE",
      photoUrl: null,
      dateJoined: "2023-01-09",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-stf-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: "dev-stf-1",
      legacyTeacherId: null,
      legacyStaffId: "dev-stf-1",
      staffNo: "STF-018",
      firstName: "Esther",
      middleName: "",
      lastName: "Nyambura",
      gender: "FEMALE",
      dateOfBirth: "1992-02-14",
      nationalId: "29481022",
      passportNumber: null,
      phone: "+254722114410",
      email: "esther.nyambura@acaciagrove.ac.ke",
      address: "Rongai Rimpa, Kajiado",
      category: "ADMIN",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2023-05-02",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-stf-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_WEST_ID,
      userId: "dev-stf-2",
      legacyTeacherId: null,
      legacyStaffId: "dev-stf-2",
      staffNo: "STF-024",
      firstName: "Josephat",
      middleName: "",
      lastName: "Kioko",
      gender: "MALE",
      dateOfBirth: "1996-09-19",
      nationalId: "33401928",
      passportNumber: null,
      phone: "+254722114411",
      email: "josephat.kioko@acaciagrove.ac.ke",
      address: "Kinoo, Kiambu",
      category: "SUPPORT",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: isoDaysFromToday(-45),
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: false, statutoryNumbers: false, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-bursar-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: "dev-user-bursar-001",
      legacyTeacherId: null,
      legacyStaffId: "dev-user-bursar-001",
      staffNo: "FIN-003",
      firstName: "Margaret",
      middleName: "",
      lastName: "Waweru",
      gender: "FEMALE",
      dateOfBirth: "1979-12-03",
      nationalId: "21490876",
      passportNumber: null,
      phone: "+254722114420",
      email: "bursar@acaciagrove.ac.ke",
      address: "Lavington James Gichuru Rd, Nairobi",
      category: "ADMIN",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2021-01-04",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: true },
      exitChecklist: {},
    },
    {
      id: "dev-sp-sup-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: BRANCH_MAIN_ID,
      userId: null,
      legacyTeacherId: null,
      legacyStaffId: null,
      staffNo: "STF-029",
      firstName: "Benson",
      middleName: "",
      lastName: "Muthoka",
      gender: "MALE",
      dateOfBirth: `${currentYear - 59}-02-10`,
      nationalId: "11092834",
      passportNumber: null,
      phone: "+254711902311",
      email: "benson.muthoka@acaciagrove.ac.ke",
      address: "Dagoretti Market, Nairobi",
      category: "SUPPORT",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined: "2018-02-01",
      dateLeft: null,
      onboardingChecklist: { contractSigned: true, idCopy: true, certificates: true, statutoryNumbers: true, emergencyContact: true, userAccount: false },
      exitChecklist: {},
    },
  ];

  const staffEmployments = [
    { id: "dev-emp-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-ba-1", employerType: "BOM", tscNumber: "TSC-219044", jobTitle: "Principal", departmentId: "dev-dept-admin", contractType: "PERMANENT", startDate: "2020-01-06", endDate: null, probationEndDate: null, reportsToStaffId: null, notes: "Campus head", isCurrent: true },
    { id: "dev-emp-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-ba-2", employerType: "BOM", tscNumber: "TSC-281409", jobTitle: "Head Teacher", departmentId: "dev-dept-admin", contractType: "PERMANENT", startDate: "2021-05-03", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-ba-1", notes: "Westlands campus head", isCurrent: true },
    { id: "dev-emp-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", employerType: "TSC", tscNumber: "TSC-408219", jobTitle: "Senior Mathematics Teacher", departmentId: "dev-dept-math", contractType: "PERMANENT", startDate: "2022-01-10", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-ba-1", notes: "", isCurrent: true },
    { id: "dev-emp-4", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", employerType: "TSC", tscNumber: "TSC-392104", jobTitle: "Science Lead", departmentId: "dev-dept-sci", contractType: "PERMANENT", startDate: "2022-09-01", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-ba-1", notes: "", isCurrent: true },
    { id: "dev-emp-5", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", employerType: "BOM", tscNumber: "TSC-417892", jobTitle: "Kiswahili & English Teacher", departmentId: "dev-dept-lang", contractType: "FIXED_TERM", startDate: "2025-01-06", endDate: isoDaysFromToday(38), probationEndDate: null, reportsToStaffId: "dev-sp-ba-2", notes: "2-year fixed contract renewal due", isCurrent: true },
    { id: "dev-emp-6", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-stf-1", employerType: "BOM", tscNumber: null, jobTitle: "Academic Registrar", departmentId: "dev-dept-admin", contractType: "PERMANENT", startDate: "2023-05-02", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-ba-1", notes: "", isCurrent: true },
    { id: "dev-emp-7", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-stf-2", employerType: "CONTRACT", tscNumber: null, jobTitle: "Lab Technician", departmentId: "dev-dept-sci", contractType: "FIXED_TERM", startDate: isoDaysFromToday(-45), endDate: isoDaysFromToday(320), probationEndDate: isoDaysFromToday(18), reportsToStaffId: "dev-sp-tch-2", notes: "90-day probation review pending", isCurrent: true },
    { id: "dev-emp-8", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-bursar-1", employerType: "BOM", tscNumber: null, jobTitle: "School Bursar", departmentId: "dev-dept-fin", contractType: "PERMANENT", startDate: "2021-01-04", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-ba-1", notes: "", isCurrent: true },
    { id: "dev-emp-9", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-sup-1", employerType: "BOM", tscNumber: null, jobTitle: "Senior School Bus Driver", departmentId: "dev-dept-ops", contractType: "PERMANENT", startDate: "2018-02-01", endDate: null, probationEndDate: null, reportsToStaffId: "dev-sp-stf-1", notes: "PSV & heavy commercial licensed", isCurrent: true },
  ];

  const staffQualifications = [
    { id: "dev-qual-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", type: "DEGREE", title: "B.Ed Science (Mathematics & Computer Studies)", institution: "Kenyatta University", yearAwarded: 2012, registrationNo: null, expiresAt: null, documentUrl: null },
    { id: "dev-qual-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", type: "PROFESSIONAL", title: "TSC Practicing Certificate", institution: "Teachers Service Commission", yearAwarded: 2024, registrationNo: "TSC-408219", expiresAt: isoDaysFromToday(240), documentUrl: null },
    { id: "dev-qual-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", type: "DEGREE", title: "B.Ed Science (Biology & Chemistry)", institution: "University of Nairobi", yearAwarded: 2014, registrationNo: null, expiresAt: null, documentUrl: null },
    { id: "dev-qual-4", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", type: "DEGREE", title: "B.A Education (English & Kiswahili)", institution: "Moi University", yearAwarded: 2011, registrationNo: null, expiresAt: null, documentUrl: null },
    { id: "dev-qual-5", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-stf-2", type: "DIPLOMA", title: "Diploma in Applied Science Laboratory Technology", institution: "Kenya Polytechnic", yearAwarded: 2019, registrationNo: null, expiresAt: null, documentUrl: null },
    { id: "dev-qual-6", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-sup-1", type: "PROFESSIONAL", title: "NTSA PSV & Defensive Driving Certificate", institution: "NTSA Kenya", yearAwarded: 2024, registrationNo: "PSV-882104", expiresAt: isoDaysFromToday(22), documentUrl: null },
  ];

  const staffSubjectSpecializations = [
    { id: "dev-spec-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", subjectId: "dev-sub-math", level: "JUNIOR_SECONDARY", isPrimary: true },
    { id: "dev-spec-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", subjectId: "dev-sub-dig", level: "JUNIOR_SECONDARY", isPrimary: false },
    { id: "dev-spec-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", subjectId: "dev-sub-sci", level: "JUNIOR_SECONDARY", isPrimary: true },
    { id: "dev-spec-4", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", subjectId: "dev-sub-eng", level: "JUNIOR_SECONDARY", isPrimary: true },
    { id: "dev-spec-5", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", subjectId: "dev-sub-kis", level: "JUNIOR_SECONDARY", isPrimary: false },
  ];

  const staffRoleAssignments = [
    { id: "dev-role-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", academicYearId: "dev-ay-2026", role: "CLASS_TEACHER", classLevelId: "dev-cls-g8", streamId: "dev-stream-8n", departmentId: null, activityId: null, customTitle: null, isActive: true, rolledFromId: null },
    { id: "dev-role-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", academicYearId: "dev-ay-2026", role: "HOD", classLevelId: null, streamId: null, departmentId: "dev-dept-math", activityId: null, customTitle: "Head of Mathematics", isActive: true, rolledFromId: null },
    { id: "dev-role-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", academicYearId: "dev-ay-2026", role: "PATRON", classLevelId: null, streamId: null, departmentId: null, activityId: "dev-act-1", customTitle: "Robotics & Coding Patron", isActive: true, rolledFromId: null },
    { id: "dev-role-4", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", academicYearId: "dev-ay-2026", role: "CLASS_TEACHER", classLevelId: "dev-cls-g7", streamId: "dev-stream-7e", departmentId: null, activityId: null, customTitle: null, isActive: true, rolledFromId: null },
    { id: "dev-role-5", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", academicYearId: "dev-ay-2026", role: "HOD", classLevelId: null, streamId: null, departmentId: "dev-dept-sci", activityId: null, customTitle: "Head of Science", isActive: true, rolledFromId: null },
    { id: "dev-role-6", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", academicYearId: "dev-ay-2026", role: "COACH", classLevelId: null, streamId: null, departmentId: null, activityId: "dev-act-2", customTitle: "Varsity Football Coach", isActive: true, rolledFromId: null },
  ];

  const staffDocuments = [
    { id: "dev-doc-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", type: "CONTRACT", title: "Permanent Appointment Letter", fileUrl: "/uploads/staff/dkaranja-appointment.pdf", expiresAt: null, notes: "Verified by Principal", createdAt: "2022-01-10T08:00:00Z" },
    { id: "dev-doc-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-3", type: "CONTRACT", title: "Fixed-Term Teaching Contract (2025-2026)", fileUrl: "/uploads/staff/pomondi-contract.pdf", expiresAt: isoDaysFromToday(38), notes: "Renewal discussion scheduled", createdAt: "2025-01-06T08:00:00Z" },
    { id: "dev-doc-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-sup-1", type: "CERTIFICATE", title: "PSV & Good Conduct Clearance", fileUrl: "/uploads/staff/bmuthoka-psv.pdf", expiresAt: isoDaysFromToday(22), notes: "Renew before term close", createdAt: "2025-11-15T08:00:00Z" },
  ];

  const staffEmergencyContacts = [
    { id: "dev-ec-1", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-1", name: "Grace Muthoni Karanja", relationship: "Spouse", phone: "+254722889900", altPhone: "+254733889900", isPrimary: true },
    { id: "dev-ec-2", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-tch-2", name: "Kiprotich Arap Sang", relationship: "Father", phone: "+254712334499", altPhone: null, isPrimary: true },
    { id: "dev-ec-3", schoolId: DEV_MOCK_SCHOOL_ID, staffId: "dev-sp-stf-1", name: "John Mwangi Nyambura", relationship: "Brother", phone: "+254721445588", altPhone: null, isPrimary: true },
  ];

  const staffStatutoryInfo = {
    "dev-sp-tch-1": {
      kraPin: "A006192834K",
      nssfNo: "NSSF-90817263",
      shaNo: "SHA-44019283",
      bankName: "KCB Bank Kenya",
      bankBranch: "Karen",
      bankAccountName: "Daniel Karanja",
      bankAccount: "1189204512",
      pendingBankChange: null,
      retentionUntil: null,
      updatedAt: isoDaysFromToday(-40),
    },
    "dev-sp-tch-2": {
      kraPin: "A007812345M",
      nssfNo: "NSSF-88412093",
      shaNo: "SHA-51029384",
      bankName: "Equity Bank",
      bankBranch: "Ngong Road",
      bankAccountName: "Lydia Chebet",
      bankAccount: "018029941280",
      pendingBankChange: null,
      retentionUntil: null,
      updatedAt: isoDaysFromToday(-25),
    },
    "dev-sp-stf-1": {
      kraPin: "A009123456P",
      nssfNo: "NSSF-77123045",
      shaNo: "SHA-62019485",
      bankName: "Co-operative Bank",
      bankBranch: "Lang'ata",
      bankAccountName: "Esther Nyambura",
      bankAccount: "01109283746500",
      pendingBankChange: {
        bankName: "Stanbic Bank Kenya",
        bankBranch: "Karen",
        bankAccountName: "Esther Nyambura",
        bankAccount: "0100049281723",
        reason: "Updated salary disbursement account",
        requestedById: "dev-user-admin-001",
        requestedAt: isoMinutesAgo(180),
      },
      retentionUntil: null,
      updatedAt: isoMinutesAgo(180),
    },
  };

  const leaveTypes = [
    { id: "dev-lt-annual", schoolId: DEV_MOCK_SCHOOL_ID, code: "ANNUAL", name: "Annual Leave", annualDays: 21, daysPerYear: 21, requiresApproval: true, isPaid: true, allowCarryOver: true, maxCarryOverDays: 5, isActive: true },
    { id: "dev-lt-sick", schoolId: DEV_MOCK_SCHOOL_ID, code: "SICK", name: "Sick Leave", annualDays: 14, daysPerYear: 14, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
    { id: "dev-lt-mat", schoolId: DEV_MOCK_SCHOOL_ID, code: "MATERNITY", name: "Maternity Leave", annualDays: 90, daysPerYear: 90, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
    { id: "dev-lt-pat", schoolId: DEV_MOCK_SCHOOL_ID, code: "PATERNITY", name: "Paternity Leave", annualDays: 14, daysPerYear: 14, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
    { id: "dev-lt-study", schoolId: DEV_MOCK_SCHOOL_ID, code: "STUDY", name: "Study Leave", annualDays: 10, daysPerYear: 10, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
    { id: "dev-lt-comp", schoolId: DEV_MOCK_SCHOOL_ID, code: "COMPASSIONATE", name: "Compassionate Leave", annualDays: 7, daysPerYear: 7, requiresApproval: true, isPaid: true, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
    { id: "dev-lt-unpaid", schoolId: DEV_MOCK_SCHOOL_ID, code: "UNPAID", name: "Unpaid Leave", annualDays: 30, daysPerYear: 30, requiresApproval: true, isPaid: false, allowCarryOver: false, maxCarryOverDays: 0, isActive: true },
  ];

  const leaveBalances = [
    { id: "dev-lb-1", schoolId: DEV_MOCK_SCHOOL_ID, staffProfileId: "dev-sp-tch-1", leaveTypeId: "dev-lt-annual", year: currentYear, entitledDays: 21, usedDays: 4, carriedForwardDays: 2 },
    { id: "dev-lb-2", schoolId: DEV_MOCK_SCHOOL_ID, staffProfileId: "dev-sp-tch-2", leaveTypeId: "dev-lt-annual", year: currentYear, entitledDays: 21, usedDays: 2, carriedForwardDays: 0 },
    { id: "dev-lb-3", schoolId: DEV_MOCK_SCHOOL_ID, staffProfileId: "dev-sp-tch-3", leaveTypeId: "dev-lt-annual", year: currentYear, entitledDays: 21, usedDays: 3, carriedForwardDays: 0 },
    { id: "dev-lb-4", schoolId: DEV_MOCK_SCHOOL_ID, staffProfileId: "dev-sp-stf-1", leaveTypeId: "dev-lt-annual", year: currentYear, entitledDays: 21, usedDays: 5, carriedForwardDays: 1 },
  ];

  const leaveRequests = [
    {
      id: "dev-leave-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffProfileId: "dev-sp-tch-3",
      leaveTypeId: "dev-lt-annual",
      coverStaffId: "dev-sp-tch-1",
      startDate: today,
      endDate: isoDaysFromToday(2),
      daysRequested: 3,
      reason: "Scheduled family travel out of county",
      approvalStage: "APPROVED",
      hodReviewedById: "dev-user-admin-001",
      hodReviewedAt: isoDaysFromToday(-4),
      hodNote: "Coverage arranged",
      status: "APPROVED",
      reviewedById: "dev-user-admin-001",
      reviewedAt: isoDaysFromToday(-3),
      reviewNote: "Approved with Daniel Karanja covering Grade 8 lessons",
      createdAt: isoDaysFromToday(-5),
    },
    {
      id: "dev-leave-2",
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffProfileId: "dev-sp-stf-2",
      leaveTypeId: "dev-lt-study",
      coverStaffId: "dev-sp-tch-2",
      startDate: isoDaysFromToday(10),
      endDate: isoDaysFromToday(12),
      daysRequested: 3,
      reason: "KNEC laboratory safety & chemical handling refresher exam",
      approvalStage: "PENDING_HOD",
      hodReviewedById: null,
      hodReviewedAt: null,
      hodNote: null,
      status: "PENDING",
      reviewedById: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: new Date(Date.now() - 84 * 3_600_000).toISOString(),
    },
  ];

  const staffStatusChanges = [
    {
      id: "dev-sc-1",
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId: "dev-sp-tch-3",
      fromStatus: "ACTIVE",
      toStatus: "ON_LEAVE",
      effectiveDate: today,
      reason: "Approved Annual Leave",
      approvalStatus: "EXECUTED",
      requestedById: "dev-user-admin-001",
      approvedById: "dev-user-admin-001",
      approvedAt: isoDaysFromToday(-3),
      notes: "Automatic status transition from approved leave",
      createdAt: isoDaysFromToday(-3),
    },
  ];

  return {
    settings,
    departments,
    staffProfiles,
    staffEmployments,
    staffQualifications,
    staffSubjectSpecializations,
    staffRoleAssignments,
    staffDocuments,
    staffEmergencyContacts,
    staffStatutoryInfo,
    staffStatusChanges,
    leaveTypes,
    leaveBalances,
    leaveRequests,
  };
}

function ensureStaffHrStore() {
  let store = readStore();
  if (!store.timetable) {
    devMockTimetableApi.getMeta();
    store = readStore();
  }
  if (!store.staffHr) {
    store.staffHr = buildInitialStaffHrState();
    saveStore(store);
  }
  return { store, hr: store.staffHr };
}

function formatStatutory(raw, actor, reveal = false) {
  const row = raw || {};
  const canRead = canViewStatutory(actor);
  const doReveal = Boolean(reveal) && canRead;
  const formatPending = (pending) =>
    pending
      ? {
          bankName: pending.bankName || null,
          bankBranch: pending.bankBranch || null,
          bankAccountName: pending.bankAccountName || null,
          bankAccountMasked: maskValue(pending.bankAccount, 4),
          bankAccount: doReveal ? pending.bankAccount || null : null,
          reason: pending.reason || null,
          requestedById: pending.requestedById || null,
          requestedAt: pending.requestedAt || null,
        }
      : null;

  return {
    hasRecord: Boolean(raw),
    kraPinMasked: maskValue(row.kraPin, 4),
    nssfNoMasked: maskValue(row.nssfNo, 4),
    shaNoMasked: maskValue(row.shaNo, 4),
    bankAccountMasked: maskValue(row.bankAccount, 4),
    bankName: row.bankName || null,
    bankBranch: row.bankBranch || null,
    bankAccountName: row.bankAccountName || null,
    kraPin: doReveal ? row.kraPin || null : null,
    nssfNo: doReveal ? row.nssfNo || null : null,
    shaNo: doReveal ? row.shaNo || null : null,
    bankAccount: doReveal ? row.bankAccount || null : null,
    revealed: doReveal,
    pendingBankChange: formatPending(row.pendingBankChange),
    retentionUntil: row.retentionUntil || null,
    updatedAt: row.updatedAt || null,
  };
}

function formatSummary(store, hr, profile, actor) {
  const role = String(actor?.role || "").toUpperCase();
  const canReadFullId = canManageHr(actor) || canViewStatutory(actor) || actor?.id === profile.userId;
  const emp = hr.staffEmployments.find((e) => e.staffId === profile.id && e.isCurrent) || null;
  const dept = emp?.departmentId ? hr.departments.find((d) => d.id === emp.departmentId) : null;
  const branch = profile.branchId ? (store.branches || []).find((b) => b.id === profile.branchId) : null;

  return {
    ...profile,
    fullName: fullNameOf(profile),
    branchName: branch?.name || null,
    dateOfBirth: role === "STUDENT" || role === "PARENT" ? null : profile.dateOfBirth,
    retirementDate: profile.dateOfBirth
      ? computeRetirementDate(profile.dateOfBirth, hr.settings?.retirementAge ?? 60)
      : null,
    nationalId: canReadFullId ? profile.nationalId : maskNationalId(profile.nationalId),
    nationalIdMasked: maskNationalId(profile.nationalId),
    passportNumber: canReadFullId ? profile.passportNumber : null,
    address: canReadFullId ? profile.address : null,
    currentEmployment: emp
      ? {
          ...emp,
          departmentName: dept?.name || null,
        }
      : null,
  };
}

function getActorProfile(hr, actor) {
  return hr.staffProfiles.find((p) => p.userId && p.userId === actor?.id) || null;
}

function getHodDeptIds(hr, staffProfileId) {
  if (!staffProfileId) return [];
  const fromDepts = hr.departments
    .filter((d) => d.isActive !== false && d.headStaffId === staffProfileId)
    .map((d) => d.id);
  const fromRoles = hr.staffRoleAssignments
    .filter((r) => r.staffId === staffProfileId && r.role === "HOD" && r.isActive && r.departmentId)
    .map((r) => r.departmentId);
  return Array.from(new Set([...fromDepts, ...fromRoles]));
}

function syncAttendanceLeave(store, hr, leaveReq, profile) {
  if (!store.attendanceV2 || !Array.isArray(store.attendanceV2.staffLeaves)) return;
  const lt = hr.leaveTypes.find((t) => t.id === leaveReq.leaveTypeId);
  const idx = store.attendanceV2.staffLeaves.findIndex((l) => l.id === leaveReq.id);
  if (leaveReq.status === "APPROVED") {
    const entry = {
      id: leaveReq.id,
      schoolId: DEV_MOCK_SCHOOL_ID,
      teacherId: profile?.legacyTeacherId || null,
      staffId: profile?.legacyStaffId || null,
      startDate: leaveReq.startDate,
      endDate: leaveReq.endDate,
      leaveType: lt?.name || "Approved Leave",
      status: "APPROVED",
    };
    if (idx >= 0) store.attendanceV2.staffLeaves[idx] = entry;
    else store.attendanceV2.staffLeaves.push(entry);
  } else if (idx >= 0) {
    store.attendanceV2.staffLeaves.splice(idx, 1);
  }
}

export const devMockStaffApi = {
  getMetadata() {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const myProfile = getActorProfile(hr, actor);
    const hodDepartmentIds = getHodDeptIds(hr, myProfile?.id);
    const allStreams = (store.classes || []).flatMap((c) =>
      (c.streams || []).map((s) => ({ ...s, className: c.name })),
    );
    const subjects = store.timetable?.subjects || [
      { id: "dev-sub-math", name: "Mathematics", code: "MATH" },
      { id: "dev-sub-sci", name: "Integrated Science", code: "SCI" },
      { id: "dev-sub-eng", name: "English", code: "ENG" },
      { id: "dev-sub-kis", name: "Kiswahili", code: "KIS" },
      { id: "dev-sub-dig", name: "Digital Literacy", code: "DIG" },
    ];

    return {
      settings: { ...hr.settings },
      departments: [...hr.departments].sort((a, b) => a.name.localeCompare(b.name)),
      branches: (store.branches || []).map((b) => ({ id: b.id, name: b.name })),
      subjects,
      academicYears: [...(store.academicYears || [])],
      classLevels: (store.classes || []).map((c, idx) => ({
        id: c.id,
        name: c.name,
        sortOrder: idx + 1,
      })),
      streams: allStreams,
      activities: (store.activities || []).map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
      })),
      leaveTypes: hr.leaveTypes.map((lt) => ({ ...lt })),
      staffOptions: hr.staffProfiles.map((p) => ({
        id: p.id,
        staffNo: p.staffNo,
        fullName: fullNameOf(p),
        category: p.category,
        status: p.status,
        branchId: p.branchId,
      })),
      onboardingChecklistItems: ONBOARDING_CHECKLIST_ITEMS,
      exitChecklistItems: EXIT_CHECKLIST_ITEMS,
      actorCapabilities: {
        canManageHr: canManageHr(actor),
        canViewStatutory: canViewStatutory(actor),
        canEditStatutory: canEditStatutory(actor),
        isHod: hodDepartmentIds.length > 0,
        hodDepartmentIds,
        myStaffId: myProfile?.id || null,
      },
    };
  },

  listStaff({ search, category, status, departmentId, employerType, branchId, includeExited, page = 1, pageSize = 25 } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const role = String(actor?.role || "").toUpperCase();
    const showExited = Boolean(includeExited) || Boolean(status);
    const q = String(search || "").trim().toLowerCase();

    let hodDeptSet = null;
    if (!canManageHr(actor) && role !== "BURSAR") {
      const myProfile = getActorProfile(hr, actor);
      const hodIds = getHodDeptIds(hr, myProfile?.id);
      if (hodIds.length === 0) {
        throw new Error("You do not have permission to browse the full staff directory");
      }
      hodDeptSet = new Set(hodIds);
    }

    const items = hr.staffProfiles.filter((p) => {
      if (role === "BRANCH_ADMIN" && actor.branchId && p.branchId && p.branchId !== actor.branchId) {
        return false;
      }
      if (!showExited && TERMINAL_STATUSES.includes(p.status)) return false;
      const emp = hr.staffEmployments.find((e) => e.staffId === p.id && e.isCurrent);
      if (hodDeptSet && (!emp?.departmentId || !hodDeptSet.has(emp.departmentId))) return false;
      if (category && p.category !== category) return false;
      if (status && p.status !== status) return false;
      if (branchId && branchId !== "all" && p.branchId !== branchId) return false;
      if (departmentId && emp?.departmentId !== departmentId) return false;
      if (employerType && emp?.employerType !== employerType) return false;
      if (q) {
        const hay = [fullNameOf(p), p.staffNo, p.email, p.phone, emp?.jobTitle, emp?.tscNumber]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = items.length;
    const pNum = Math.max(1, Number(page || 1));
    const pSize = Math.max(1, Number(pageSize || 25));
    const paged = items.slice((pNum - 1) * pSize, pNum * pSize);

    return {
      staff: paged.map((p) => formatSummary(store, hr, p, actor)),
      pagination: { page: pNum, pageSize: pSize, total, totalPages: Math.max(1, Math.ceil(total / pSize)) },
      summary: {
        totalActive: hr.staffProfiles.filter((p) => p.status === "ACTIVE").length,
        onLeave: hr.staffProfiles.filter((p) => p.status === "ON_LEAVE").length,
        teaching: hr.staffProfiles.filter((p) => p.category === "TEACHING" && !TERMINAL_STATUSES.includes(p.status)).length,
        admin: hr.staffProfiles.filter((p) => p.category === "ADMIN" && !TERMINAL_STATUSES.includes(p.status)).length,
        support: hr.staffProfiles.filter((p) => p.category === "SUPPORT" && !TERMINAL_STATUSES.includes(p.status)).length,
      },
    };
  },

  getPublicDirectory() {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const role = String(actor?.role || "").toUpperCase();
    if (["STUDENT", "PARENT"].includes(role) && !hr.settings.publicDirectoryEnabled) {
      throw new Error("The public staff directory is disabled by school administration");
    }
    const subjects = store.timetable?.subjects || [];
    const subMap = new Map(subjects.map((s) => [s.id, s.name]));
    const deptMap = new Map(hr.departments.map((d) => [d.id, d.name]));

    const directory = hr.staffProfiles
      .filter((p) => !TERMINAL_STATUSES.includes(p.status))
      .map((p) => {
        const emp = hr.staffEmployments.find((e) => e.staffId === p.id && e.isCurrent);
        const mySubjects = hr.staffSubjectSpecializations
          .filter((s) => s.staffId === p.id)
          .map((s) => subMap.get(s.subjectId))
          .filter(Boolean);
        const myRoles = hr.staffRoleAssignments
          .filter((r) => r.staffId === p.id && r.isActive)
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

    return { enabled: hr.settings.publicDirectoryEnabled, directory };
  },

  getStaffProfile(staffId) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");

    const subjects = store.timetable?.subjects || [];
    const subMap = new Map(subjects.map((s) => [s.id, s]));
    const deptMap = new Map(hr.departments.map((d) => [d.id, d.name]));
    const yearMap = new Map((store.academicYears || []).map((y) => [y.id, y.name]));
    const classMap = new Map((store.classes || []).map((c) => [c.id, c.name]));
    const streamMap = new Map(
      (store.classes || []).flatMap((c) => (c.streams || []).map((s) => [s.id, s.name])),
    );
    const actMap = new Map((store.activities || []).map((a) => [a.id, a.name]));
    const ltMap = new Map(hr.leaveTypes.map((lt) => [lt.id, lt.name]));

    const employments = hr.staffEmployments
      .filter((e) => e.staffId === staffId)
      .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || String(b.startDate).localeCompare(String(a.startDate)))
      .map((e) => ({ ...e, departmentName: e.departmentId ? deptMap.get(e.departmentId) || null : null }));

    const specializations = hr.staffSubjectSpecializations
      .filter((s) => s.staffId === staffId)
      .map((s) => ({
        ...s,
        subjectName: subMap.get(s.subjectId)?.name || "Subject",
        subjectCode: subMap.get(s.subjectId)?.code || null,
      }));

    const roleAssignments = hr.staffRoleAssignments
      .filter((r) => r.staffId === staffId)
      .map((r) => ({
        ...r,
        academicYearName: yearMap.get(r.academicYearId) || null,
        className: r.classLevelId ? classMap.get(r.classLevelId) || null : null,
        streamName: r.streamId ? streamMap.get(r.streamId) || null : null,
        departmentName: r.departmentId ? deptMap.get(r.departmentId) || null : null,
        activityName: r.activityId ? actMap.get(r.activityId) || null : null,
      }));

    const allocations = (store.timetable?.allocations || []).filter(
      (a) => profile.legacyTeacherId && a.teacherId === profile.legacyTeacherId,
    );

    const linkedUser = profile.userId ? (store.users || []).find((u) => u.id === profile.userId) : null;

    return {
      profile: formatSummary(store, hr, profile, actor),
      employments,
      qualifications: hr.staffQualifications.filter((q) => q.staffId === staffId),
      specializations,
      roleAssignments,
      documents: hr.staffDocuments.filter((d) => d.staffId === staffId),
      emergencyContacts: hr.staffEmergencyContacts.filter((c) => c.staffId === staffId),
      statutory: formatStatutory(hr.staffStatutoryInfo[staffId], actor, false),
      statusChanges: hr.staffStatusChanges.filter((c) => c.staffId === staffId),
      leaveBalances: hr.leaveBalances
        .filter((b) => b.staffProfileId === staffId)
        .map((b) => ({
          ...b,
          leaveTypeName: ltMap.get(b.leaveTypeId) || "Leave",
          remainingDays: Number(b.entitledDays || 0) + Number(b.carriedForwardDays || 0) - Number(b.usedDays || 0),
        })),
      leaveRequests: hr.leaveRequests
        .filter((r) => r.staffProfileId === staffId)
        .map((r) => ({ ...r, leaveTypeName: ltMap.get(r.leaveTypeId) || "Leave" })),
      account: linkedUser
        ? {
            id: linkedUser.id,
            username: linkedUser.username,
            email: linkedUser.email,
            role: linkedUser.role,
            isActive: linkedUser.isActive,
            mustChangePassword: linkedUser.mustChangePassword,
            lastLoginAt: linkedUser.lastLoginAt,
            modulePermissions: linkedUser.modulePermissions || [],
            canViewStatutory: Boolean(linkedUser.canViewStatutoryStaff),
          }
        : null,
      teachingLoad: {
        totalLessonsPerWeek: allocations.reduce((s, a) => s + Number(a.lessonsPerWeek || 0), 0),
        allocationsCount: allocations.length,
        allocations: allocations.map((a) => ({
          id: a.id,
          subjectName: subMap.get(a.subjectId)?.name || "Subject",
          className: classMap.get(a.classLevelId) || null,
          streamName: streamMap.get(a.streamId) || null,
          lessonsPerWeek: a.lessonsPerWeek,
        })),
      },
    };
  },

  createStaff(input) {
    const { store, hr } = ensureStaffHrStore();
    if (!input.firstName?.trim() || !input.lastName?.trim()) {
      throw new Error("First name and last name are required");
    }

    if (input.nationalId?.trim()) {
      const dupNat = hr.staffProfiles.find(
        (p) => p.nationalId && p.nationalId.toUpperCase() === input.nationalId.trim().toUpperCase(),
      );
      if (dupNat) throw new Error("A staff profile with this National ID already exists");
    }
    if (input.employment?.tscNumber?.trim()) {
      const dupTsc = hr.staffEmployments.find(
        (e) => e.tscNumber && e.tscNumber.toUpperCase() === input.employment.tscNumber.trim().toUpperCase(),
      );
      if (dupTsc) throw new Error("This TSC number is already registered to another staff member");
    }

    const prefix = hr.settings.staffNoPrefix || "STF";
    let staffNo = input.staffNo?.trim();
    if (!staffNo) {
      staffNo = `${prefix}-${String(hr.settings.nextStaffSequence || 10).padStart(3, "0")}`;
      hr.settings.nextStaffSequence = Number(hr.settings.nextStaffSequence || 10) + 1;
    } else if (hr.staffProfiles.some((p) => p.staffNo === staffNo)) {
      throw new Error(`Staff number ${staffNo} is already in use`);
    }

    const staffId = nextId("dev-sp");
    const dateJoined = input.dateJoined || isoDaysFromToday(0);
    let createdUserId = null;
    let legacyTeacherId = null;

    if (input.createLoginAccount) {
      const email = input.email?.trim().toLowerCase();
      if (!email) throw new Error("An email address is required when creating a login account");
      if ((store.users || []).some((u) => u.email?.toLowerCase() === email)) {
        throw new Error("A user account with this email already exists");
      }
      createdUserId = nextId("dev-user");
      const accountRole = input.accountRole || (input.category === "TEACHING" ? "TEACHER" : "STAFF");
      if (accountRole === "TEACHER") legacyTeacherId = createdUserId;
      store.users.push({
        id: createdUserId,
        username: `${input.firstName}.${input.lastName}.${staffNo}`.toLowerCase().replace(/[^a-z0-9.]/g, ""),
        fullName: fullNameOf(input),
        firstName: input.firstName.trim(),
        middleName: input.middleName?.trim() || "",
        lastName: input.lastName.trim(),
        email,
        phone: input.phone || "",
        role: accountRole,
        schoolId: DEV_MOCK_SCHOOL_ID,
        branchId: input.branchId || BRANCH_MAIN_ID,
        modulePermissions: accountRole === "STAFF" ? input.modulePermissions || [] : [],
        canViewStatutoryStaff: Boolean(input.canViewStatutory),
        isActive: true,
        mustChangePassword: true,
        createdAt: new Date().toISOString(),
      });
    }

    const profile = {
      id: staffId,
      schoolId: DEV_MOCK_SCHOOL_ID,
      branchId: input.branchId || BRANCH_MAIN_ID,
      userId: createdUserId,
      legacyTeacherId,
      legacyStaffId: createdUserId && !legacyTeacherId ? createdUserId : null,
      staffNo,
      firstName: input.firstName.trim(),
      middleName: input.middleName?.trim() || "",
      lastName: input.lastName.trim(),
      gender: input.gender || null,
      dateOfBirth: input.dateOfBirth || null,
      nationalId: input.nationalId?.trim() || null,
      passportNumber: input.passportNumber?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim().toLowerCase() || null,
      address: input.address?.trim() || null,
      category: input.category || "TEACHING",
      status: "ACTIVE",
      photoUrl: null,
      dateJoined,
      dateLeft: null,
      onboardingChecklist: {
        contractSigned: Boolean(input.employment),
        idCopy: Boolean(input.nationalId || input.passportNumber),
        certificates: false,
        statutoryNumbers: false,
        emergencyContact: Boolean(input.emergencyContact),
        userAccount: Boolean(createdUserId),
      },
      exitChecklist: {},
    };
    hr.staffProfiles.push(profile);

    if (input.employment) {
      hr.staffEmployments.push({
        id: nextId("dev-emp"),
        schoolId: DEV_MOCK_SCHOOL_ID,
        staffId,
        employerType: input.employment.employerType || "BOM",
        tscNumber: input.employment.tscNumber?.trim() || null,
        jobTitle: input.employment.jobTitle?.trim() || "Staff Member",
        departmentId: input.employment.departmentId || null,
        contractType: input.employment.contractType || "PERMANENT",
        startDate: input.employment.startDate || dateJoined,
        endDate: input.employment.endDate || null,
        probationEndDate: input.employment.probationEndDate || null,
        reportsToStaffId: input.employment.reportsToStaffId || null,
        notes: input.employment.notes || null,
        isCurrent: true,
      });
    }

    if (input.emergencyContact?.name) {
      hr.staffEmergencyContacts.push({
        id: nextId("dev-ec"),
        schoolId: DEV_MOCK_SCHOOL_ID,
        staffId,
        name: input.emergencyContact.name,
        relationship: input.emergencyContact.relationship,
        phone: input.emergencyContact.phone,
        altPhone: input.emergencyContact.altPhone || null,
        isPrimary: true,
      });
    }

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "StaffProfile",
      entityId: staffId,
      activity: {
        category: "users",
        categoryLabel: "Staff & HR",
        title: "Staff profile created",
        description: `${staffNo} · ${fullNameOf(profile)}`,
        href: `/staff/${staffId}`,
      },
    });
    saveStore(store);
    return this.getStaffProfile(staffId);
  },

  updateStaffProfile(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (input.nationalId?.trim()) {
      const dup = hr.staffProfiles.find(
        (p) => p.id !== staffId && p.nationalId && p.nationalId.toUpperCase() === input.nationalId.trim().toUpperCase(),
      );
      if (dup) throw new Error("A staff profile with this National ID already exists");
    }
    Object.assign(profile, {
      ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
      ...(input.middleName !== undefined ? { middleName: input.middleName?.trim() || "" } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
      ...(input.gender !== undefined ? { gender: input.gender || null } : {}),
      ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth || null } : {}),
      ...(input.nationalId !== undefined ? { nationalId: input.nationalId?.trim() || null } : {}),
      ...(input.passportNumber !== undefined ? { passportNumber: input.passportNumber?.trim() || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim().toLowerCase() || null } : {}),
      ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.branchId !== undefined ? { branchId: input.branchId || null } : {}),
      ...(input.dateJoined !== undefined && input.dateJoined ? { dateJoined: input.dateJoined } : {}),
    });
    saveStore(store);
    return this.getStaffProfile(staffId);
  },

  addEmployment(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (input.tscNumber?.trim()) {
      const dup = hr.staffEmployments.find(
        (e) => e.staffId !== staffId && e.tscNumber && e.tscNumber.toUpperCase() === input.tscNumber.trim().toUpperCase(),
      );
      if (dup) throw new Error("This TSC number is already registered to another staff member");
    }
    if (input.isCurrent !== false) {
      for (const e of hr.staffEmployments) {
        if (e.staffId === staffId && e.isCurrent) e.isCurrent = false;
      }
    }
    const row = {
      id: nextId("dev-emp"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      employerType: input.employerType,
      tscNumber: input.tscNumber?.trim() || null,
      jobTitle: input.jobTitle.trim(),
      departmentId: input.departmentId || null,
      contractType: input.contractType,
      startDate: input.startDate,
      endDate: input.endDate || null,
      probationEndDate: input.probationEndDate || null,
      reportsToStaffId: input.reportsToStaffId || null,
      notes: input.notes || null,
      isCurrent: input.isCurrent !== false,
    };
    hr.staffEmployments.push(row);
    profile.onboardingChecklist.contractSigned = true;
    saveStore(store);
    return { employment: row };
  },

  updateEmployment(staffId, employmentId, input) {
    const { store, hr } = ensureStaffHrStore();
    const row = hr.staffEmployments.find((e) => e.id === employmentId && e.staffId === staffId);
    if (!row) throw new Error("Employment record not found");
    if (input.isCurrent) {
      for (const e of hr.staffEmployments) {
        if (e.staffId === staffId && e.id !== employmentId) e.isCurrent = false;
      }
    }
    Object.assign(row, {
      ...(input.employerType !== undefined ? { employerType: input.employerType } : {}),
      ...(input.tscNumber !== undefined ? { tscNumber: input.tscNumber?.trim() || null } : {}),
      ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle.trim() } : {}),
      ...(input.departmentId !== undefined ? { departmentId: input.departmentId || null } : {}),
      ...(input.contractType !== undefined ? { contractType: input.contractType } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate || null } : {}),
      ...(input.probationEndDate !== undefined ? { probationEndDate: input.probationEndDate || null } : {}),
      ...(input.reportsToStaffId !== undefined ? { reportsToStaffId: input.reportsToStaffId || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.isCurrent !== undefined ? { isCurrent: Boolean(input.isCurrent) } : {}),
    });
    saveStore(store);
    return { employment: row };
  },

  addQualification(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (input.documentUrl && !isSafeDocumentUrl(input.documentUrl)) {
      throw new Error("Invalid document URL");
    }
    const row = {
      id: nextId("dev-qual"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      type: input.type,
      title: input.title,
      institution: input.institution,
      yearAwarded: Number(input.yearAwarded),
      registrationNo: input.registrationNo || null,
      expiresAt: input.expiresAt || null,
      documentUrl: input.documentUrl || null,
    };
    hr.staffQualifications.push(row);
    profile.onboardingChecklist.certificates = true;
    saveStore(store);
    return { qualification: row };
  },

  deleteQualification(staffId, qualId) {
    const { store, hr } = ensureStaffHrStore();
    const idx = hr.staffQualifications.findIndex((q) => q.id === qualId && q.staffId === staffId);
    if (idx < 0) throw new Error("Qualification not found");
    hr.staffQualifications.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  upsertSpecialization(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const existing = hr.staffSubjectSpecializations.find(
      (s) => s.staffId === staffId && s.subjectId === input.subjectId && s.level === input.level,
    );
    if (existing) {
      existing.isPrimary = Boolean(input.isPrimary);
      saveStore(store);
      return { specialization: existing };
    }
    const row = {
      id: nextId("dev-spec"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      subjectId: input.subjectId,
      level: input.level || "JUNIOR_SECONDARY",
      isPrimary: Boolean(input.isPrimary),
    };
    hr.staffSubjectSpecializations.push(row);
    saveStore(store);
    return { specialization: row };
  },

  deleteSpecialization(staffId, specId) {
    const { store, hr } = ensureStaffHrStore();
    const idx = hr.staffSubjectSpecializations.findIndex((s) => s.id === specId && s.staffId === staffId);
    if (idx < 0) throw new Error("Specialization not found");
    hr.staffSubjectSpecializations.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  listRoleAssignments({ academicYearId, role, staffId, activeOnly } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const profileMap = new Map(hr.staffProfiles.map((p) => [p.id, p]));
    const yearMap = new Map((store.academicYears || []).map((y) => [y.id, y.name]));
    const classMap = new Map((store.classes || []).map((c) => [c.id, c.name]));
    const streamMap = new Map(
      (store.classes || []).flatMap((c) => (c.streams || []).map((s) => [s.id, s.name])),
    );
    const deptMap = new Map(hr.departments.map((d) => [d.id, d.name]));
    const actMap = new Map((store.activities || []).map((a) => [a.id, a.name]));

    const filtered = hr.staffRoleAssignments.filter((r) => {
      if (academicYearId && r.academicYearId !== academicYearId) return false;
      if (role && r.role !== role) return false;
      if (staffId && r.staffId !== staffId) return false;
      if (activeOnly && !r.isActive) return false;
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
          activityName: r.activityId ? actMap.get(r.activityId) || null : null,
        };
      }),
    };
  },

  createRoleAssignment(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    if (input.role === "CLASS_TEACHER" && !input.streamId) {
      throw new Error("Stream is required when assigning a Class Teacher role");
    }
    if (
      input.role === "CLASS_TEACHER" &&
      input.isActive !== false &&
      hr.staffRoleAssignments.some(
        (r) =>
          r.academicYearId === input.academicYearId &&
          r.role === "CLASS_TEACHER" &&
          r.streamId === input.streamId &&
          r.isActive,
      )
    ) {
      throw new Error("This stream already has an active Class Teacher for the selected academic year");
    }
    const row = {
      id: nextId("dev-role"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      academicYearId: input.academicYearId,
      role: input.role,
      classLevelId: input.classLevelId || null,
      streamId: input.streamId || null,
      departmentId: input.departmentId || null,
      activityId: input.activityId || null,
      customTitle: input.customTitle || null,
      isActive: input.isActive !== false,
      rolledFromId: null,
    };
    hr.staffRoleAssignments.push(row);
    saveStore(store);
    return { roleAssignment: row };
  },

  deleteRoleAssignment(staffId, assignmentId) {
    const { store, hr } = ensureStaffHrStore();
    const idx = hr.staffRoleAssignments.findIndex((r) => r.id === assignmentId && r.staffId === staffId);
    if (idx < 0) throw new Error("Role assignment not found");
    hr.staffRoleAssignments.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  rollForwardRoles({ fromAcademicYearId, toAcademicYearId, overwriteExisting = false }) {
    const { store, hr } = ensureStaffHrStore();
    if (fromAcademicYearId === toAcademicYearId) {
      throw new Error("Source and target academic years must be different");
    }
    if (overwriteExisting) {
      hr.staffRoleAssignments = hr.staffRoleAssignments.filter((r) => r.academicYearId !== toAcademicYearId);
    }
    const activeStaff = new Set(
      hr.staffProfiles.filter((p) => !TERMINAL_STATUSES.includes(p.status)).map((p) => p.id),
    );
    const sourceRows = hr.staffRoleAssignments.filter(
      (r) => r.academicYearId === fromAcademicYearId && r.isActive,
    );
    const existingKeys = new Set(
      hr.staffRoleAssignments
        .filter((r) => r.academicYearId === toAcademicYearId)
        .map((r) => `${r.staffId}:${r.role}:${r.streamId || ""}:${r.departmentId || ""}`),
    );
    const classStreams = new Set(
      hr.staffRoleAssignments
        .filter((r) => r.academicYearId === toAcademicYearId && r.role === "CLASS_TEACHER" && r.isActive && r.streamId)
        .map((r) => r.streamId),
    );

    const created = [];
    const skipped = [];
    for (const src of sourceRows) {
      if (!activeStaff.has(src.staffId)) {
        skipped.push({ sourceId: src.id, reason: "Staff exited" });
        continue;
      }
      const key = `${src.staffId}:${src.role}:${src.streamId || ""}:${src.departmentId || ""}`;
      if (existingKeys.has(key)) {
        skipped.push({ sourceId: src.id, reason: "Already assigned" });
        continue;
      }
      if (src.role === "CLASS_TEACHER" && src.streamId && classStreams.has(src.streamId)) {
        skipped.push({ sourceId: src.id, reason: "Stream already has class teacher" });
        continue;
      }
      const row = {
        ...src,
        id: nextId("dev-role"),
        academicYearId: toAcademicYearId,
        rolledFromId: src.id,
      };
      hr.staffRoleAssignments.push(row);
      created.push(row);
      existingKeys.add(key);
      if (row.role === "CLASS_TEACHER" && row.streamId) classStreams.add(row.streamId);
    }
    saveStore(store);
    return { createdCount: created.length, skippedCount: skipped.length, created, skipped };
  },

  addDocument(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (!isSafeDocumentUrl(input.fileUrl)) throw new Error("Document URL is invalid or unsafe");
    const row = {
      id: nextId("dev-doc"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      type: input.type,
      title: input.title,
      fileUrl: input.fileUrl,
      expiresAt: input.expiresAt || null,
      notes: input.notes || null,
      createdAt: new Date().toISOString(),
    };
    hr.staffDocuments.push(row);
    if (input.type === "CONTRACT" || input.type === "APPOINTMENT_LETTER") profile.onboardingChecklist.contractSigned = true;
    if (input.type === "ID_COPY") profile.onboardingChecklist.idCopy = true;
    if (input.type === "CERTIFICATE") profile.onboardingChecklist.certificates = true;
    saveStore(store);
    return { document: row };
  },

  deleteDocument(staffId, docId) {
    const { store, hr } = ensureStaffHrStore();
    const idx = hr.staffDocuments.findIndex((d) => d.id === docId && d.staffId === staffId);
    if (idx < 0) throw new Error("Document not found");
    hr.staffDocuments.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  addEmergencyContact(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (input.isPrimary) {
      for (const c of hr.staffEmergencyContacts) {
        if (c.staffId === staffId) c.isPrimary = false;
      }
    }
    const row = {
      id: nextId("dev-ec"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      name: input.name,
      relationship: input.relationship,
      phone: input.phone,
      altPhone: input.altPhone || null,
      isPrimary: Boolean(input.isPrimary),
    };
    hr.staffEmergencyContacts.push(row);
    profile.onboardingChecklist.emergencyContact = true;
    saveStore(store);
    return { emergencyContact: row };
  },

  deleteEmergencyContact(staffId, contactId) {
    const { store, hr } = ensureStaffHrStore();
    const idx = hr.staffEmergencyContacts.findIndex((c) => c.id === contactId && c.staffId === staffId);
    if (idx < 0) throw new Error("Emergency contact not found");
    hr.staffEmergencyContacts.splice(idx, 1);
    saveStore(store);
    return { deleted: true };
  },

  getStatutory(staffId, { reveal = false } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    if (!canViewStatutory(actor)) {
      throw new Error("Statutory and bank details require Admin, Manager, Bursar, or explicit statutory access");
    }
    prependAuditActivity(store, {
      action: reveal ? "STATUTORY_REVEAL" : "STATUTORY_VIEW",
      entityType: "StaffStatutoryInfo",
      entityId: staffId,
      activity: {
        category: "security",
        categoryLabel: "HR Security",
        title: reveal ? "Statutory numbers revealed" : "Statutory summary viewed",
        description: `Accessed statutory record for staff ${staffId}`,
        href: `/staff/${staffId}`,
      },
    });
    saveStore(store);
    return { statutory: formatStatutory(hr.staffStatutoryInfo[staffId], actor, reveal) };
  },

  updateStatutory(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    if (!canEditStatutory(actor)) {
      throw new Error("Updating statutory or bank records requires Admin, Manager, or authorized statutory access");
    }
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    const existing = hr.staffStatutoryInfo[staffId] || {};
    const bankChanged =
      input.bankAccount !== undefined ||
      input.bankName !== undefined ||
      input.bankBranch !== undefined ||
      input.bankAccountName !== undefined;
    if (bankChanged && existing.bankAccount && !input.reason?.trim()) {
      throw new Error("A reason is required when modifying existing bank account details");
    }

    const next = {
      ...existing,
      ...(input.kraPin !== undefined ? { kraPin: input.kraPin || null } : {}),
      ...(input.nssfNo !== undefined ? { nssfNo: input.nssfNo || null } : {}),
      ...(input.shaNo !== undefined ? { shaNo: input.shaNo || null } : {}),
      updatedAt: new Date().toISOString(),
    };

    if (bankChanged && input.requireTwoPersonApproval) {
      next.pendingBankChange = {
        bankName: input.bankName ?? existing.bankName ?? null,
        bankBranch: input.bankBranch ?? existing.bankBranch ?? null,
        bankAccountName: input.bankAccountName ?? existing.bankAccountName ?? null,
        bankAccount: input.bankAccount ?? existing.bankAccount ?? null,
        reason: input.reason || "Bank details update",
        requestedById: actor.id,
        requestedAt: new Date().toISOString(),
      };
    } else if (bankChanged) {
      if (input.bankName !== undefined) next.bankName = input.bankName || null;
      if (input.bankBranch !== undefined) next.bankBranch = input.bankBranch || null;
      if (input.bankAccountName !== undefined) next.bankAccountName = input.bankAccountName || null;
      if (input.bankAccount !== undefined) next.bankAccount = input.bankAccount || null;
      next.pendingBankChange = null;
    }

    hr.staffStatutoryInfo[staffId] = next;
    if (next.kraPin || next.nssfNo || next.shaNo) {
      profile.onboardingChecklist.statutoryNumbers = true;
    }
    saveStore(store);
    return { statutory: formatStatutory(next, actor, true) };
  },

  approveStatutory(staffId, { decision }) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    if (!canEditStatutory(actor)) {
      throw new Error("Only authorized HR administrators can approve bank detail changes");
    }
    const existing = hr.staffStatutoryInfo[staffId];
    if (!existing?.pendingBankChange) {
      throw new Error("No pending bank account change found for this staff member");
    }
    if (existing.pendingBankChange.requestedById === actor.id && decision === "APPROVE") {
      throw new Error("Two-person approval requires a different administrator to approve this bank account change");
    }
    if (decision === "APPROVE") {
      Object.assign(existing, {
        bankName: existing.pendingBankChange.bankName,
        bankBranch: existing.pendingBankChange.bankBranch,
        bankAccountName: existing.pendingBankChange.bankAccountName,
        bankAccount: existing.pendingBankChange.bankAccount,
      });
    }
    existing.pendingBankChange = null;
    existing.updatedAt = new Date().toISOString();
    saveStore(store);
    return { statutory: formatStatutory(existing, actor, true) };
  },

  changeStatus(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    const needsTwoPerson = Boolean(input.requireTwoPersonApproval) && input.toStatus === "TERMINATED";
    const row = {
      id: nextId("dev-sc"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffId,
      fromStatus: profile.status,
      toStatus: input.toStatus,
      effectiveDate: input.effectiveDate,
      reason: input.reason,
      approvalStatus: needsTwoPerson ? "PENDING" : "EXECUTED",
      requestedById: actor.id,
      approvedById: needsTwoPerson ? null : actor.id,
      approvedAt: needsTwoPerson ? null : new Date().toISOString(),
      exitChecklist: input.exitChecklist || profile.exitChecklist || {},
      notes: input.notes || null,
      createdAt: new Date().toISOString(),
    };
    hr.staffStatusChanges.unshift(row);

    if (!needsTwoPerson) {
      this._applyStatusTransition(store, hr, profile, input.toStatus, input.effectiveDate, input.exitChecklist);
    }
    saveStore(store);
    return { statusChange: row, pendingApproval: needsTwoPerson };
  },

  approveStatusChange(staffId, changeId, { decision, note }) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    const change = hr.staffStatusChanges.find((c) => c.id === changeId && c.staffId === staffId);
    if (!profile || !change) throw new Error("Status change request not found");
    if (change.requestedById === actor.id && decision === "APPROVE") {
      throw new Error("Two-person approval requires a different administrator to approve termination");
    }
    change.approvalStatus = decision === "APPROVE" ? "EXECUTED" : "REJECTED";
    change.approvedById = actor.id;
    change.approvedAt = new Date().toISOString();
    if (note) change.notes = note;
    if (decision === "APPROVE") {
      this._applyStatusTransition(store, hr, profile, change.toStatus, change.effectiveDate, change.exitChecklist);
    }
    saveStore(store);
    return { statusChange: change };
  },

  _applyStatusTransition(store, hr, profile, toStatus, effectiveDate, exitChecklist) {
    const isTerminal = TERMINAL_STATUSES.includes(toStatus);
    const disableAccount = isTerminal || toStatus === "SUSPENDED";
    profile.status = toStatus;
    if (isTerminal) {
      profile.dateLeft = effectiveDate;
      profile.exitChecklist = {
        ...(profile.exitChecklist || {}),
        ...(exitChecklist || {}),
        ...(profile.userId ? { disableLogin: true } : {}),
      };
      for (const r of hr.staffRoleAssignments) {
        if (r.staffId === profile.id) r.isActive = false;
      }
      for (const e of hr.staffEmployments) {
        if (e.staffId === profile.id && e.isCurrent) {
          e.endDate = effectiveDate;
          e.isCurrent = false;
        }
      }
      if (hr.staffStatutoryInfo[profile.id]) {
        hr.staffStatutoryInfo[profile.id].retentionUntil = computeRetentionUntil(
          effectiveDate,
          hr.settings.statutoryRetentionYears,
        );
      }
    } else if (toStatus === "ACTIVE") {
      profile.dateLeft = null;
    }

    if (profile.userId) {
      const user = (store.users || []).find((u) => u.id === profile.userId);
      if (user) {
        if (disableAccount) {
          user.isActive = false;
          if (isTerminal) user.modulePermissions = [];
        } else if (toStatus === "ACTIVE") {
          user.isActive = true;
        }
      }
    }
  },

  updateChecklist(staffId, { checklistType, items }) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");
    if (checklistType === "ONBOARDING") {
      profile.onboardingChecklist = { ...(profile.onboardingChecklist || {}), ...items };
      saveStore(store);
      return { checklistType, checklist: profile.onboardingChecklist };
    }
    profile.exitChecklist = { ...(profile.exitChecklist || {}), ...items };
    saveStore(store);
    return { checklistType, checklist: profile.exitChecklist };
  },

  manageAccount(staffId, input) {
    const { store, hr } = ensureStaffHrStore();
    const profile = hr.staffProfiles.find((p) => p.id === staffId);
    if (!profile) throw new Error("Staff profile not found");

    if (input.action === "DISABLE") {
      if (!profile.userId) throw new Error("No login account is linked to this staff member");
      const user = (store.users || []).find((u) => u.id === profile.userId);
      if (user) user.isActive = false;
      saveStore(store);
      return { disabled: true, userId: profile.userId };
    }

    if (input.action === "CREATE") {
      if (profile.userId) throw new Error("This staff profile already has a linked login account");
      const email = (input.email || profile.email || "").trim().toLowerCase();
      if (!email) throw new Error("An email address is required to create a login account");
      if ((store.users || []).some((u) => u.email?.toLowerCase() === email)) {
        throw new Error("A user account with this email already exists");
      }
      const userId = nextId("dev-user");
      const role = input.role || (profile.category === "TEACHING" ? "TEACHER" : "STAFF");
      const username = `${profile.firstName}.${profile.lastName}.${profile.staffNo}`
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "");
      store.users.push({
        id: userId,
        username,
        fullName: fullNameOf(profile),
        firstName: profile.firstName,
        lastName: profile.lastName,
        email,
        phone: profile.phone || "",
        role,
        schoolId: DEV_MOCK_SCHOOL_ID,
        branchId: profile.branchId || BRANCH_MAIN_ID,
        modulePermissions: role === "STAFF" ? input.modulePermissions || [] : [],
        canViewStatutoryStaff: Boolean(input.canViewStatutory),
        isActive: !TERMINAL_STATUSES.includes(profile.status),
        mustChangePassword: true,
        createdAt: new Date().toISOString(),
      });
      profile.userId = userId;
      profile.email = email;
      profile.onboardingChecklist.userAccount = true;
      saveStore(store);
      return { created: true, userId, username };
    }

    if (input.action === "LINK") {
      if (!input.userId) throw new Error("userId is required");
      if (hr.staffProfiles.some((p) => p.id !== staffId && p.userId === input.userId)) {
        throw new Error("This user account is already linked to another staff member");
      }
      profile.userId = input.userId;
      profile.onboardingChecklist.userAccount = true;
      saveStore(store);
      return { linked: true, userId: input.userId };
    }

    // UPDATE_ACCESS
    if (!profile.userId) throw new Error("No login account is linked to update");
    const user = (store.users || []).find((u) => u.id === profile.userId);
    if (user) {
      if (input.role) user.role = input.role;
      if (input.isActive !== undefined) user.isActive = Boolean(input.isActive);
      if (input.modulePermissions !== undefined) {
        const mods = Array.from(new Set(input.modulePermissions));
        if (input.canViewStatutory && !mods.includes("STAFF_MANAGEMENT")) mods.push("STAFF_MANAGEMENT");
        user.modulePermissions = mods;
      }
      if (input.canViewStatutory !== undefined) user.canViewStatutoryStaff = Boolean(input.canViewStatutory);
    }
    saveStore(store);
    return { updated: true, userId: profile.userId };
  },

  listDepartments() {
    const { hr } = ensureStaffHrStore();
    const profileMap = new Map(hr.staffProfiles.map((p) => [p.id, p]));
    return {
      departments: hr.departments
        .map((d) => {
          const head = d.headStaffId ? profileMap.get(d.headStaffId) : null;
          const staffCount = hr.staffEmployments.filter((e) => {
            if (!e.isCurrent || e.departmentId !== d.id) return false;
            const p = profileMap.get(e.staffId);
            return p && !TERMINAL_STATUSES.includes(p.status);
          }).length;
          return { ...d, headStaffName: head ? fullNameOf(head) : null, staffCount };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  },

  createDepartment(input) {
    const { store, hr } = ensureStaffHrStore();
    if (hr.departments.some((d) => d.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error("A department with this name already exists");
    }
    const row = {
      id: nextId("dev-dept"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      name: input.name.trim(),
      code: input.code?.trim() || null,
      description: input.description?.trim() || null,
      headStaffId: input.headStaffId || null,
      isActive: input.isActive !== false,
    };
    hr.departments.push(row);
    saveStore(store);
    return { department: row };
  },

  updateDepartment(deptId, input) {
    const { store, hr } = ensureStaffHrStore();
    const row = hr.departments.find((d) => d.id === deptId);
    if (!row) throw new Error("Department not found");
    Object.assign(row, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.code !== undefined ? { code: input.code?.trim() || null } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.headStaffId !== undefined ? { headStaffId: input.headStaffId || null } : {}),
      ...(input.isActive !== undefined ? { isActive: Boolean(input.isActive) } : {}),
    });
    saveStore(store);
    return { department: row };
  },

  listLeaveTypes() {
    const { hr } = ensureStaffHrStore();
    return { leaveTypes: hr.leaveTypes.map((lt) => ({ ...lt })) };
  },

  createLeaveType(input) {
    const { store, hr } = ensureStaffHrStore();
    if (hr.leaveTypes.some((lt) => lt.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error("A leave type with this name already exists");
    }
    const row = {
      id: nextId("dev-lt"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      code: (input.code || input.name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 20),
      name: input.name.trim(),
      annualDays: Number(input.annualDays),
      daysPerYear: Number(input.annualDays),
      requiresApproval: input.requiresApproval !== false,
      isPaid: input.isPaid !== false,
      allowCarryOver: Boolean(input.allowCarryOver),
      maxCarryOverDays: Number(input.maxCarryOverDays || 0),
      isActive: input.isActive !== false,
    };
    hr.leaveTypes.push(row);
    saveStore(store);
    return { leaveType: row };
  },

  updateLeaveType(leaveTypeId, input) {
    const { store, hr } = ensureStaffHrStore();
    const row = hr.leaveTypes.find((lt) => lt.id === leaveTypeId);
    if (!row) throw new Error("Leave type not found");
    Object.assign(row, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.annualDays !== undefined ? { annualDays: Number(input.annualDays), daysPerYear: Number(input.annualDays) } : {}),
      ...(input.requiresApproval !== undefined ? { requiresApproval: Boolean(input.requiresApproval) } : {}),
      ...(input.isPaid !== undefined ? { isPaid: Boolean(input.isPaid) } : {}),
      ...(input.allowCarryOver !== undefined ? { allowCarryOver: Boolean(input.allowCarryOver) } : {}),
      ...(input.maxCarryOverDays !== undefined ? { maxCarryOverDays: Number(input.maxCarryOverDays || 0) } : {}),
      ...(input.isActive !== undefined ? { isActive: Boolean(input.isActive) } : {}),
    });
    saveStore(store);
    return { leaveType: row };
  },

  listLeaveBalances({ year, staffId } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const targetYear = Number(year || new Date().getFullYear());
    const myProfile = getActorProfile(hr, actor);
    const targetStaffId = canManageHr(actor) ? staffId || null : myProfile?.id || "__none__";
    const profiles = targetStaffId
      ? hr.staffProfiles.filter((p) => p.id === targetStaffId)
      : hr.staffProfiles.filter((p) => !TERMINAL_STATUSES.includes(p.status));

    const balances = [];
    for (const p of profiles) {
      for (const lt of hr.leaveTypes.filter((t) => t.isActive)) {
        const existing = hr.leaveBalances.find(
          (b) => b.staffProfileId === p.id && b.leaveTypeId === lt.id && b.year === targetYear,
        );
        const entitledDays = Number(existing?.entitledDays ?? lt.annualDays);
        const carriedForwardDays = Number(existing?.carriedForwardDays ?? 0);
        const usedDays = Number(existing?.usedDays ?? 0);
        balances.push({
          id: existing?.id || `${p.id}-${lt.id}-${targetYear}`,
          staffId: p.id,
          staffNo: p.staffNo,
          staffName: fullNameOf(p),
          leaveTypeId: lt.id,
          leaveTypeName: lt.name,
          isPaid: lt.isPaid,
          year: targetYear,
          entitledDays,
          carriedForwardDays,
          usedDays,
          remainingDays: Math.max(0, entitledDays + carriedForwardDays - usedDays),
        });
      }
    }
    return { year: targetYear, balances };
  },

  adjustLeaveBalance({ staffId, leaveTypeId, year, entitledDays, carriedForwardDays = 0 }) {
    const { store, hr } = ensureStaffHrStore();
    let row = hr.leaveBalances.find(
      (b) => b.staffProfileId === staffId && b.leaveTypeId === leaveTypeId && b.year === Number(year),
    );
    if (!row) {
      row = {
        id: nextId("dev-lb"),
        schoolId: DEV_MOCK_SCHOOL_ID,
        staffProfileId: staffId,
        leaveTypeId,
        year: Number(year),
        entitledDays: Number(entitledDays),
        carriedForwardDays: Number(carriedForwardDays),
        usedDays: 0,
      };
      hr.leaveBalances.push(row);
    } else {
      row.entitledDays = Number(entitledDays);
      row.carriedForwardDays = Number(carriedForwardDays);
    }
    saveStore(store);
    return { balance: row };
  },

  listLeaveRequests({ status, staffId, mine } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const isHr = canManageHr(actor);
    const myProfile = getActorProfile(hr, actor);
    const hodSet = new Set(getHodDeptIds(hr, myProfile?.id));
    const profileMap = new Map(hr.staffProfiles.map((p) => [p.id, p]));
    const ltMap = new Map(hr.leaveTypes.map((lt) => [lt.id, lt]));
    const deptMap = new Map(hr.departments.map((d) => [d.id, d.name]));

    const filtered = hr.leaveRequests.filter((r) => {
      const emp = hr.staffEmployments.find((e) => e.staffId === r.staffProfileId && e.isCurrent);
      if (!isHr) {
        const isMine = myProfile && r.staffProfileId === myProfile.id;
        const isMyDept = emp?.departmentId && hodSet.has(emp.departmentId);
        if (!isMine && !isMyDept) return false;
      }
      if (status && r.status !== status) return false;
      if (staffId && r.staffProfileId !== staffId) return false;
      if (mine && (!myProfile || r.staffProfileId !== myProfile.id)) return false;
      return true;
    });

    return {
      leaveRequests: filtered.map((r) => {
        const p = profileMap.get(r.staffProfileId);
        const emp = hr.staffEmployments.find((e) => e.staffId === r.staffProfileId && e.isCurrent);
        const lt = ltMap.get(r.leaveTypeId);
        const cover = r.coverStaffId ? profileMap.get(r.coverStaffId) : null;
        return {
          ...r,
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
  },

  createLeaveRequest(input) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const isHr = canManageHr(actor);
    const myProfile = getActorProfile(hr, actor);
    const targetProfile =
      isHr && input.staffId
        ? hr.staffProfiles.find((p) => p.id === input.staffId)
        : myProfile || hr.staffProfiles.find((p) => p.id === input.staffId);
    if (!targetProfile) throw new Error("No staff profile is linked to submit leave");
    if (TERMINAL_STATUSES.includes(targetProfile.status)) {
      throw new Error("Exited staff members cannot submit leave requests");
    }
    if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
      throw new Error("Leave end date must be on or after the start date");
    }
    const daysRequested = Number(input.daysRequested || calculateLeaveDays(input.startDate, input.endDate));
    const lt = hr.leaveTypes.find((t) => t.id === input.leaveTypeId && t.isActive);
    if (!lt) throw new Error("Active leave type not found");

    const overlap = hr.leaveRequests.find(
      (r) =>
        r.staffProfileId === targetProfile.id &&
        (r.status === "PENDING" || r.status === "APPROVED") &&
        datesOverlap(input.startDate, input.endDate, r.startDate, r.endDate),
    );
    if (overlap) {
      throw new Error(`Dates overlap with an existing ${overlap.status.toLowerCase()} leave request (${overlap.startDate} to ${overlap.endDate})`);
    }

    const leaveYear = Number(input.startDate.slice(0, 4));
    let bal = hr.leaveBalances.find(
      (b) => b.staffProfileId === targetProfile.id && b.leaveTypeId === lt.id && b.year === leaveYear,
    );
    if (!bal) {
      bal = {
        id: nextId("dev-lb"),
        schoolId: DEV_MOCK_SCHOOL_ID,
        staffProfileId: targetProfile.id,
        leaveTypeId: lt.id,
        year: leaveYear,
        entitledDays: Number(lt.annualDays),
        usedDays: 0,
        carriedForwardDays: 0,
      };
      hr.leaveBalances.push(bal);
    }
    const avail = Number(bal.entitledDays) + Number(bal.carriedForwardDays || 0) - Number(bal.usedDays || 0);
    if (lt.isPaid && daysRequested > avail) {
      throw new Error(`Insufficient ${lt.name} balance: requested ${daysRequested} day(s), available ${avail} day(s)`);
    }

    const emp = hr.staffEmployments.find((e) => e.staffId === targetProfile.id && e.isCurrent);
    const dept = emp?.departmentId ? hr.departments.find((d) => d.id === emp.departmentId) : null;
    const hasHod = hr.settings.twoLevelLeaveApproval && dept?.headStaffId && dept.headStaffId !== targetProfile.id;
    const autoApprove = !lt.requiresApproval;

    const row = {
      id: nextId("dev-leave"),
      schoolId: DEV_MOCK_SCHOOL_ID,
      staffProfileId: targetProfile.id,
      leaveTypeId: lt.id,
      coverStaffId: input.coverStaffId || null,
      startDate: input.startDate,
      endDate: input.endDate,
      daysRequested,
      reason: input.reason,
      approvalStage: autoApprove ? "APPROVED" : hasHod ? "PENDING_HOD" : "PENDING_ADMIN",
      hodReviewedById: null,
      hodReviewedAt: null,
      hodNote: null,
      status: autoApprove ? "APPROVED" : "PENDING",
      reviewedById: autoApprove ? actor.id : null,
      reviewedAt: autoApprove ? new Date().toISOString() : null,
      reviewNote: autoApprove ? "Auto-approved" : null,
      createdAt: new Date().toISOString(),
    };
    hr.leaveRequests.unshift(row);
    if (autoApprove) {
      bal.usedDays = Number(bal.usedDays || 0) + daysRequested;
      syncAttendanceLeave(store, hr, row, targetProfile);
    }
    saveStore(store);
    return { leaveRequest: { ...row, staffName: fullNameOf(targetProfile), leaveTypeName: lt.name } };
  },

  approveLeaveRequest(requestId, { note, coverStaffId } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const req = hr.leaveRequests.find((r) => r.id === requestId);
    if (!req) throw new Error("Leave request not found");
    if (req.status !== "PENDING") throw new Error(`Cannot approve a leave request that is ${req.status}`);
    const profile = hr.staffProfiles.find((p) => p.id === req.staffProfileId);
    const isHr = canManageHr(actor);
    if (coverStaffId !== undefined) req.coverStaffId = coverStaffId || null;

    if (req.approvalStage === "PENDING_HOD" && !isHr) {
      req.approvalStage = "PENDING_ADMIN";
      req.hodReviewedById = actor.id;
      req.hodReviewedAt = new Date().toISOString();
      req.hodNote = note || null;
      saveStore(store);
      return { leaveRequest: req };
    }

    const leaveYear = Number(req.startDate.slice(0, 4));
    const lt = hr.leaveTypes.find((t) => t.id === req.leaveTypeId);
    let bal = hr.leaveBalances.find(
      (b) => b.staffProfileId === req.staffProfileId && b.leaveTypeId === req.leaveTypeId && b.year === leaveYear,
    );
    if (!bal && lt) {
      bal = {
        id: nextId("dev-lb"),
        schoolId: DEV_MOCK_SCHOOL_ID,
        staffProfileId: req.staffProfileId,
        leaveTypeId: lt.id,
        year: leaveYear,
        entitledDays: Number(lt.annualDays),
        usedDays: 0,
        carriedForwardDays: 0,
      };
      hr.leaveBalances.push(bal);
    }
    if (bal) bal.usedDays = Number(bal.usedDays || 0) + Number(req.daysRequested || 0);

    req.status = "APPROVED";
    req.approvalStage = "APPROVED";
    req.reviewedById = actor.id;
    req.reviewedAt = new Date().toISOString();
    req.reviewNote = note || null;

    const today = isoDaysFromToday(0);
    if (profile && req.startDate <= today && req.endDate >= today && profile.status === "ACTIVE") {
      profile.status = "ON_LEAVE";
    }
    syncAttendanceLeave(store, hr, req, profile);
    saveStore(store);
    return { leaveRequest: req };
  },

  rejectLeaveRequest(requestId, { note } = {}) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const req = hr.leaveRequests.find((r) => r.id === requestId);
    if (!req) throw new Error("Leave request not found");
    req.status = "REJECTED";
    req.approvalStage = "REJECTED";
    req.reviewedById = actor.id;
    req.reviewedAt = new Date().toISOString();
    req.reviewNote = note || null;
    saveStore(store);
    return { leaveRequest: req };
  },

  cancelLeaveRequest(requestId) {
    const { store, hr } = ensureStaffHrStore();
    const req = hr.leaveRequests.find((r) => r.id === requestId);
    if (!req) throw new Error("Leave request not found");
    const wasApproved = req.status === "APPROVED";
    req.status = "CANCELLED";
    req.approvalStage = "CANCELLED";
    if (wasApproved) {
      const leaveYear = Number(req.startDate.slice(0, 4));
      const bal = hr.leaveBalances.find(
        (b) => b.staffProfileId === req.staffProfileId && b.leaveTypeId === req.leaveTypeId && b.year === leaveYear,
      );
      if (bal) {
        bal.usedDays = Math.max(0, Number(bal.usedDays || 0) - Number(req.daysRequested || 0));
      }
      const profile = hr.staffProfiles.find((p) => p.id === req.staffProfileId);
      syncAttendanceLeave(store, hr, req, profile);
    }
    saveStore(store);
    return { leaveRequest: req };
  },

  getSelfService() {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const myProfile = getActorProfile(hr, actor);
    if (!myProfile) throw new Error("No staff profile is linked to your account");
    return this.getStaffProfile(myProfile.id);
  },

  updateSelfService(input) {
    const { store, hr } = ensureStaffHrStore();
    const actor = getActor(store);
    const myProfile = getActorProfile(hr, actor);
    if (!myProfile) throw new Error("No staff profile is linked to your account");
    if (input.phone !== undefined) myProfile.phone = input.phone || null;
    if (input.address !== undefined) myProfile.address = input.address || null;
    if (Array.isArray(input.emergencyContacts)) {
      hr.staffEmergencyContacts = hr.staffEmergencyContacts.filter((c) => c.staffId !== myProfile.id);
      input.emergencyContacts.forEach((c, idx) => {
        hr.staffEmergencyContacts.push({
          id: nextId("dev-ec"),
          schoolId: DEV_MOCK_SCHOOL_ID,
          staffId: myProfile.id,
          name: c.name,
          relationship: c.relationship,
          phone: c.phone,
          altPhone: c.altPhone || null,
          isPrimary: idx === 0 ? true : Boolean(c.isPrimary),
        });
      });
    }
    saveStore(store);
    return this.getStaffProfile(myProfile.id);
  },

  getSettings() {
    const { hr } = ensureStaffHrStore();
    return { settings: { ...hr.settings } };
  },

  updateSettings(input) {
    const { store, hr } = ensureStaffHrStore();
    Object.assign(hr.settings, {
      ...(input.retirementAge !== undefined ? { retirementAge: Number(input.retirementAge) } : {}),
      ...(input.twoLevelLeaveApproval !== undefined ? { twoLevelLeaveApproval: Boolean(input.twoLevelLeaveApproval) } : {}),
      ...(input.publicDirectoryEnabled !== undefined ? { publicDirectoryEnabled: Boolean(input.publicDirectoryEnabled) } : {}),
      ...(input.contractAlertDays !== undefined ? { contractAlertDays: Number(input.contractAlertDays) } : {}),
      ...(input.probationAlertDays !== undefined ? { probationAlertDays: Number(input.probationAlertDays) } : {}),
      ...(input.documentAlertDays !== undefined ? { documentAlertDays: Number(input.documentAlertDays) } : {}),
      ...(input.overdueLeaveHours !== undefined ? { overdueLeaveHours: Number(input.overdueLeaveHours) } : {}),
      ...(input.statutoryRetentionYears !== undefined ? { statutoryRetentionYears: Number(input.statutoryRetentionYears) } : {}),
      ...(input.staffNoPrefix !== undefined ? { staffNoPrefix: String(input.staffNoPrefix).toUpperCase() } : {}),
    });
    saveStore(store);
    return { settings: { ...hr.settings } };
  },

  getAlerts() {
    const { hr } = ensureStaffHrStore();
    const today = isoDaysFromToday(0);
    const nowMs = Date.now();
    const s = hr.settings;
    const pMap = new Map(hr.staffProfiles.map((p) => [p.id, p]));
    const alerts = [];

    for (const emp of hr.staffEmployments) {
      if (!emp.isCurrent) continue;
      const p = pMap.get(emp.staffId);
      if (!p || TERMINAL_STATUSES.includes(p.status)) continue;
      if (emp.endDate) {
        const d = daysBetweenIso(today, emp.endDate);
        if (d !== null && d <= s.contractAlertDays) {
          alerts.push({
            id: `contract-${emp.id}`,
            type: "CONTRACT_EXPIRING",
            severity: d <= 14 ? "HIGH" : "MEDIUM",
            staffId: p.id,
            staffName: fullNameOf(p),
            staffNo: p.staffNo,
            dueDate: emp.endDate,
            daysRemaining: d,
            title: d < 0 ? `Contract expired (${Math.abs(d)}d ago)` : `Contract expiring in ${d} day(s)`,
            detail: `${emp.jobTitle} · ${emp.contractType}`,
          });
        }
      }
      if (emp.probationEndDate) {
        const d = daysBetweenIso(today, emp.probationEndDate);
        if (d !== null && d <= s.probationAlertDays && d >= -14) {
          alerts.push({
            id: `probation-${emp.id}`,
            type: "PROBATION_ENDING",
            severity: d <= 7 ? "HIGH" : "MEDIUM",
            staffId: p.id,
            staffName: fullNameOf(p),
            staffNo: p.staffNo,
            dueDate: emp.probationEndDate,
            daysRemaining: d,
            title: d < 0 ? `Probation review overdue (${Math.abs(d)}d)` : `Probation ends in ${d} day(s)`,
            detail: emp.jobTitle,
          });
        }
      }
    }

    for (const doc of hr.staffDocuments) {
      if (!doc.expiresAt) continue;
      const p = pMap.get(doc.staffId);
      if (!p || TERMINAL_STATUSES.includes(p.status)) continue;
      const d = daysBetweenIso(today, doc.expiresAt);
      if (d !== null && d <= s.documentAlertDays) {
        alerts.push({
          id: `doc-${doc.id}`,
          type: "DOCUMENT_EXPIRING",
          severity: d <= 14 ? "HIGH" : "MEDIUM",
          staffId: p.id,
          staffName: fullNameOf(p),
          staffNo: p.staffNo,
          dueDate: doc.expiresAt,
          daysRemaining: d,
          title: d < 0 ? `${doc.title} expired` : `${doc.title} expires in ${d} day(s)`,
          detail: doc.type,
        });
      }
    }

    for (const qual of hr.staffQualifications) {
      if (!qual.expiresAt) continue;
      const p = pMap.get(qual.staffId);
      if (!p || TERMINAL_STATUSES.includes(p.status)) continue;
      const d = daysBetweenIso(today, qual.expiresAt);
      if (d !== null && d <= s.documentAlertDays) {
        alerts.push({
          id: `qual-${qual.id}`,
          type: "CERTIFICATION_EXPIRING",
          severity: d <= 14 ? "HIGH" : "MEDIUM",
          staffId: p.id,
          staffName: fullNameOf(p),
          staffNo: p.staffNo,
          dueDate: qual.expiresAt,
          daysRemaining: d,
          title: `Certification expiring in ${d}d: ${qual.title}`,
          detail: qual.registrationNo || qual.institution,
        });
      }
    }

    for (const p of hr.staffProfiles) {
      if (TERMINAL_STATUSES.includes(p.status) || !p.dateOfBirth) continue;
      const retire = computeRetirementDate(p.dateOfBirth, s.retirementAge);
      const d = daysBetweenIso(today, retire);
      if (d !== null && d <= 365) {
        alerts.push({
          id: `retire-${p.id}`,
          type: "APPROACHING_RETIREMENT",
          severity: d <= 90 ? "HIGH" : "LOW",
          staffId: p.id,
          staffName: fullNameOf(p),
          staffNo: p.staffNo,
          dueDate: retire,
          daysRemaining: d,
          title: `Reaches retirement age (${s.retirementAge}) in ${d} day(s)`,
          detail: `DOB ${p.dateOfBirth}`,
        });
      }
    }

    for (const req of hr.leaveRequests) {
      if (req.status !== "PENDING") continue;
      const ageHours = Math.floor((nowMs - Date.parse(req.createdAt || "")) / 3_600_000);
      if (ageHours >= s.overdueLeaveHours) {
        const p = pMap.get(req.staffProfileId);
        alerts.push({
          id: `leave-${req.id}`,
          type: "OVERDUE_LEAVE_REQUEST",
          severity: ageHours >= s.overdueLeaveHours * 2 ? "HIGH" : "MEDIUM",
          staffId: p?.id || null,
          staffName: p ? fullNameOf(p) : "Staff member",
          staffNo: p?.staffNo || null,
          dueDate: req.startDate,
          daysRemaining: daysBetweenIso(today, req.startDate),
          title: `Leave request pending ${ageHours}h (${req.approvalStage})`,
          detail: `${req.startDate} to ${req.endDate} · ${req.daysRequested}d`,
        });
      }
    }

    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    alerts.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

    return {
      alerts,
      summary: {
        total: alerts.length,
        contractsExpiring: alerts.filter((a) => a.type === "CONTRACT_EXPIRING").length,
        probationEnding: alerts.filter((a) => a.type === "PROBATION_ENDING").length,
        documentsExpiring: alerts.filter((a) => a.type === "DOCUMENT_EXPIRING" || a.type === "CERTIFICATION_EXPIRING").length,
        approachingRetirement: alerts.filter((a) => a.type === "APPROACHING_RETIREMENT").length,
        overdueLeaveRequests: alerts.filter((a) => a.type === "OVERDUE_LEAVE_REQUEST").length,
      },
    };
  },

  getReports() {
    const { store, hr } = ensureStaffHrStore();
    const today = isoDaysFromToday(0);
    const deptMap = new Map(hr.departments.map((d) => [d.id, d.name]));
    const currentEmpMap = new Map(
      hr.staffEmployments.filter((e) => e.isCurrent).map((e) => [e.staffId, e]),
    );
    const byCategory = {};
    const byStatus = {};
    const byEmployer = {};
    const byDepartment = {};

    for (const p of hr.staffProfiles) {
      byStatus[p.status] = (byStatus[p.status] || 0) + 1;
      if (!TERMINAL_STATUSES.includes(p.status)) {
        byCategory[p.category] = (byCategory[p.category] || 0) + 1;
        const emp = currentEmpMap.get(p.id);
        const er = emp?.employerType || "UNSPECIFIED";
        byEmployer[er] = (byEmployer[er] || 0) + 1;
        const dn = emp?.departmentId ? deptMap.get(emp.departmentId) || "Unassigned" : "Unassigned";
        byDepartment[dn] = (byDepartment[dn] || 0) + 1;
      }
    }

    const expiringContracts = hr.staffEmployments
      .filter((e) => e.isCurrent && e.endDate && daysBetweenIso(today, e.endDate) <= hr.settings.contractAlertDays)
      .map((e) => {
        const p = hr.staffProfiles.find((sp) => sp.id === e.staffId);
        return {
          staffId: e.staffId,
          staffNo: p?.staffNo || null,
          staffName: p ? fullNameOf(p) : "Staff",
          jobTitle: e.jobTitle,
          employerType: e.employerType,
          contractType: e.contractType,
          endDate: e.endDate,
          daysRemaining: daysBetweenIso(today, e.endDate),
        };
      });

    const ltMap = new Map(hr.leaveTypes.map((lt) => [lt.id, lt.name]));
    const leaveUtil = new Map();
    for (const r of hr.leaveRequests) {
      if (r.status !== "APPROVED") continue;
      const key = ltMap.get(r.leaveTypeId) || "Other";
      const entry = leaveUtil.get(key) || { leaveType: key, requestsCount: 0, daysTaken: 0 };
      entry.requestsCount += 1;
      entry.daysTaken += Number(r.daysRequested || 0);
      leaveUtil.set(key, entry);
    }

    const subjects = store.timetable?.subjects || [
      { id: "dev-sub-math", name: "Mathematics" },
      { id: "dev-sub-sci", name: "Integrated Science" },
      { id: "dev-sub-eng", name: "English" },
      { id: "dev-sub-kis", name: "Kiswahili" },
      { id: "dev-sub-dig", name: "Digital Literacy" },
    ];
    const subMap = new Map(subjects.map((s) => [s.id, s.name]));
    const classMap = new Map((store.classes || []).map((c) => [c.id, c.name]));
    const streamMap = new Map((store.classes || []).flatMap((c) => (c.streams || []).map((s) => [s.id, s.name])));
    const legacyTchMap = new Map(
      hr.staffProfiles.filter((p) => p.legacyTeacherId).map((p) => [p.legacyTeacherId, p]),
    );
    const loadMap = new Map();
    for (const a of store.timetable?.allocations || []) {
      const p = legacyTchMap.get(a.teacherId);
      if (!p) continue;
      const item = loadMap.get(p.id) || {
        staffId: p.id,
        staffNo: p.staffNo,
        staffName: fullNameOf(p),
        totalLessonsPerWeek: 0,
        subjects: new Set(),
        classes: new Set(),
        roles: [],
      };
      item.totalLessonsPerWeek += Number(a.lessonsPerWeek || 0);
      if (subMap.has(a.subjectId)) item.subjects.add(subMap.get(a.subjectId));
      const cName = classMap.get(a.classLevelId);
      const sName = streamMap.get(a.streamId);
      if (cName || sName) item.classes.add([cName, sName].filter(Boolean).join(" "));
      loadMap.set(p.id, item);
    }
    for (const r of hr.staffRoleAssignments) {
      if (!r.isActive) continue;
      const p = hr.staffProfiles.find((sp) => sp.id === r.staffId);
      if (!p) continue;
      const item = loadMap.get(p.id) || {
        staffId: p.id,
        staffNo: p.staffNo,
        staffName: fullNameOf(p),
        totalLessonsPerWeek: 0,
        subjects: new Set(),
        classes: new Set(),
        roles: [],
      };
      item.roles.push(r.role);
      loadMap.set(p.id, item);
    }

    const currentYear = Number(today.slice(0, 4));
    const joiners = hr.staffProfiles.filter((p) => String(p.dateJoined || "").startsWith(String(currentYear))).length;
    const leavers = hr.staffProfiles.filter((p) => TERMINAL_STATUSES.includes(p.status) && String(p.dateLeft || "").startsWith(String(currentYear))).length;

    return {
      headcount: {
        totalProfiles: hr.staffProfiles.length,
        activeCount: hr.staffProfiles.filter((p) => !TERMINAL_STATUSES.includes(p.status)).length,
        onLeaveCount: hr.staffProfiles.filter((p) => p.status === "ON_LEAVE").length,
        suspendedCount: hr.staffProfiles.filter((p) => p.status === "SUSPENDED").length,
        exitedCount: hr.staffProfiles.filter((p) => TERMINAL_STATUSES.includes(p.status)).length,
        byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
        byStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
        byEmployer: Object.entries(byEmployer).map(([employerType, count]) => ({ employerType, count })),
        byDepartment: Object.entries(byDepartment).map(([department, count]) => ({ department, count })),
      },
      expiringContracts,
      leaveUtilization: Array.from(leaveUtil.values()),
      turnover: {
        year: currentYear,
        joiners,
        leavers,
        netChange: joiners - leavers,
        turnoverRatePercent: hr.staffProfiles.length > 0 ? Math.round((leavers / hr.staffProfiles.length) * 1000) / 10 : 0,
      },
      teachingLoads: Array.from(loadMap.values()).map((x) => ({
        ...x,
        subjects: Array.from(x.subjects),
        classes: Array.from(x.classes),
        roles: Array.from(new Set(x.roles)),
      })),
    };
  },
};
