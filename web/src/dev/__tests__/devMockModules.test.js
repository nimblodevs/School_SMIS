import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetDevMockStore } from "../devMockData.js";
import {
  DEV_MOCK_SCHOOL_ID,
  setDevMockEnabled,
  setDevMockSessionActive,
} from "../devMockState.js";
import { authApi } from "../../lib/authApi.js";
import {
  addSchoolBranch,
  getSchool,
  listSchoolBranches,
  listSchools,
  removeSchoolLogo,
  updateSchool,
  uploadSchoolLogo,
} from "../../lib/schoolApi.js";
import {
  createParent,
  createUser,
  getParent,
  getUserDetails,
  listParents,
  listUsers,
  setUserActive,
  updateParent,
} from "../../lib/userApi.js";
import {
  academicsApi,
  admissionsApi,
  storageApi,
} from "../../lib/admissionsApi.js";
import {
  assignStudentTransport,
  createStudent,
  createTransportResource,
  getStudent,
  getTransportResources,
  listStudents,
  listTransportAssignments,
  promoteStudents,
  setStudentLifecycle,
  setStudentPlacement,
  setStudentSuspension,
  updateStudent,
} from "../../lib/studentsApi.js";
import {
  createFeePayment,
  getMpesaStkStatus,
  initiateMpesaStkPush,
  listFeeInvoices,
  listFeePayments,
  listFeeSummary,
} from "../../lib/feesApi.js";
import { listAuditLogs } from "../../lib/auditApi.js";
import { listLibraryBooks } from "../../lib/libraryApi.js";
import {
  addActivityMember,
  createActivity,
  getCocurricularReports,
  getParentChildActivities,
  listActivities,
  notifyActivityEvent,
  recordSessionAttendance,
} from "../../lib/cocurricularApi.js";
import {
  createAbsenceRequest,
  getAttendancePolicy,
  getAttendanceReports,
  getDailyStaffAttendance,
  getStudentAttendanceHistory,
  lockAttendanceSession,
  openAttendanceSession,
  requestAttendanceCorrection,
  reviewAbsenceRequest,
  reviewAttendanceCorrection,
  runAttendanceFollowUpAlerts,
  saveAttendanceRecords,
  submitAttendanceSession,
  updateAttendanceAlertStatus,
  updateAttendancePolicy,
} from "../../lib/attendanceApi.js";
import {
  assignTimetableSubstitution,
  cloneTimetableVersion,
  createTimetableEntry,
  exportTimetableFile,
  getMyTimetable,
  getParentChildTimetable,
  getTimetableMeta,
  getTimetableReports,
  listTimetableEntries,
  listTimetableSubstitutions,
  listTimetableVersions,
  publishTimetableVersion,
  swapTimetableEntries,
} from "../../lib/timetableApi.js";
import {
  createPickup,
  denyVisit,
  getVisitorReports,
  getVisitorsMetadata,
  listBlacklist,
  listOnSiteVisits,
  listVisitPurposes,
  listVisitorParentChildren,
  preRegisterVisit,
  walkInCheckIn,
} from "../../lib/visitorsApi.js";
import {
  approveLeaveRequest,
  approveStaffStatutory,
  changeStaffStatus,
  createLeaveRequest,
  createStaff,
  createStaffRoleAssignment,
  getStaffAlerts,
  getStaffMetadata,
  getStaffProfile,
  getStaffReports,
  getStaffStatutory,
  listStaff,
  rollForwardStaffRoles,
} from "../../lib/staffApi.js";
import { devMockAttendanceV2Api } from "../devMockData.js";

describe("Development mock data layer across all SMIS modules", () => {
  beforeEach(() => {
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    resetDevMockStore();
  });

  afterEach(() => {
    setDevMockSessionActive(false);
    resetDevMockStore();
  });

  it("supports schools directory filtering, profile edits, logo upload/removal, and adding branches", async () => {
    const allRes = await listSchools();
    expect(allRes.data.schools.length).toBe(3);
    expect(allRes.data.summary.multiBranchSchools).toBe(2);

    const publicRes = await listSchools({ ownershipType: "public" });
    expect(publicRes.data.schools).toHaveLength(1);
    expect(publicRes.data.schools[0].schoolCode).toBe("RVH-014");

    const updated = await updateSchool(DEV_MOCK_SCHOOL_ID, {
      schoolMotto: "Inspiring Kenyan Excellence",
    });
    expect(updated.schoolMotto).toBe("Inspiring Kenyan Excellence");

    const withLogo = await uploadSchoolLogo(DEV_MOCK_SCHOOL_ID, {
      name: "logo.png",
    });
    expect(withLogo.logoUrl).toContain("data:image/svg+xml");

    const noLogo = await removeSchoolLogo(DEV_MOCK_SCHOOL_ID);
    expect(noLogo.logoUrl).toBeNull();

    const addedBranch = await addSchoolBranch(DEV_MOCK_SCHOOL_ID, {
      name: "Kilimani Annex",
      county: "Nairobi",
      area: "Kilimani",
    });
    expect(addedBranch.branch.name).toBe("Kilimani Annex");

    const branches = await listSchoolBranches(DEV_MOCK_SCHOOL_ID);
    expect(branches.some((b) => b.name === "Kilimani Annex")).toBe(true);

    const fetched = await getSchool(DEV_MOCK_SCHOOL_ID);
    expect(fetched.branches.length).toBe(branches.length);
  });

  it("supports personal profile updates and impersonation flow", async () => {
    const me = await authApi.currentUser();
    expect(me.data.user.fullName).toBe("Grace Wanjiru");

    const updatedMe = await authApi.updateMyProfile({
      firstName: "Grace",
      lastName: "Muthoni",
      phone: "+254799000111",
    });
    expect(updatedMe.data.user.fullName).toBe("Grace Muthoni");
    expect(updatedMe.data.user.phone).toBe("+254799000111");

    const users = await authApi.listImpersonationUsers(
      DEV_MOCK_SCHOOL_ID,
      "all",
      "bmutiso",
    );
    expect(users.data.users.length).toBeGreaterThan(0);

    const imp = await authApi.impersonate(users.data.users[0].id);
    expect(imp.data.user.isImpersonated).toBe(true);
    expect(imp.data.user.username).toBe("bmutiso");

    const stopped = await authApi.stopImpersonation();
    expect(stopped.data.user.fullName).toBe("Grace Muthoni");
  });

  it("supports users directory, user creation, status toggle, and parents directory/links", async () => {
    const users = await listUsers({ schoolId: DEV_MOCK_SCHOOL_ID, role: "TEACHER" });
    expect(users.data.users.length).toBeGreaterThanOrEqual(3);

    const created = await createUser("TEACHER", {
      firstName: "Wycliffe",
      lastName: "Barasa",
      email: "wycliffe.barasa@acaciagrove.ac.ke",
      phone: "+254711998877",
      department: "Humanities",
    });
    expect(created.data.user.fullName).toBe("Wycliffe Barasa");

    const detail = await getUserDetails(created.data.user.id, DEV_MOCK_SCHOOL_ID);
    expect(detail.data.profile.department).toBe("Humanities");

    await setUserActive(created.data.user.id, false, DEV_MOCK_SCHOOL_ID);
    const deactivated = await getUserDetails(created.data.user.id, DEV_MOCK_SCHOOL_ID);
    expect(deactivated.data.isActive).toBe(false);

    const noLoginParents = await listParents({
      schoolId: DEV_MOCK_SCHOOL_ID,
      isActive: "none",
    });
    expect(noLoginParents.data.parents.every((p) => !p.userId)).toBe(true);

    const createdParent = await createParent({
      firstName: "Beatrice",
      lastName: "Chepkoech",
      relation: "MOTHER",
      phone: "+254720111222",
      studentIds: ["dev-stu-1"],
    });
    expect(createdParent.data.linkedStudents).toHaveLength(1);

    await updateParent(
      createdParent.data.id,
      { relation: "GUARDIAN", studentIds: ["dev-stu-1", "dev-stu-2"] },
      DEV_MOCK_SCHOOL_ID,
    );
    const updatedParent = await getParent(createdParent.data.id, DEV_MOCK_SCHOOL_ID);
    expect(updatedParent.data.linkedStudents).toHaveLength(2);
    expect(updatedParent.data.relation).toBe("GUARDIAN");
  });

  it("supports academics setup, admissions workflow, document previews, and enrolling applicants as students", async () => {
    const yearsBefore = await academicsApi.listYears(DEV_MOCK_SCHOOL_ID);
    expect(yearsBefore.data.items.some((y) => y.isCurrent)).toBe(true);

    await academicsApi.createYear(
      {
        name: "2028 Academic Year",
        startDate: "2028-01-03",
        endDate: "2028-11-24",
        isCurrent: false,
      },
      DEV_MOCK_SCHOOL_ID,
    );
    const classes = await academicsApi.listClasses(DEV_MOCK_SCHOOL_ID);
    expect(classes.data.items.length).toBeGreaterThanOrEqual(6);

    const summaryBefore = await admissionsApi.summary(DEV_MOCK_SCHOOL_ID);
    expect(summaryBefore.data.total).toBeGreaterThanOrEqual(6);

    const createdApp = await admissionsApi.create(
      {
        firstName: "Zawadi",
        lastName: "Kamau",
        dateOfBirth: "2014-05-10",
        gender: "FEMALE",
        birthCertificateNumber: "BC-9988112",
        academicYearId: "dev-ay-2026",
        requestedStreamId: "dev-stream-7e",
        guardianFirstName: "Miriam",
        guardianLastName: "Kamau",
        guardianPhone: "+254712334455",
        guardianRelation: "MOTHER",
      },
      DEV_MOCK_SCHOOL_ID,
    );
    expect(createdApp.data.status).toBe("SUBMITTED");

    await storageApi.uploadEntityFiles(
      createdApp.data.id,
      [{ name: "Birth Certificate", file: { name: "zawadi-bc.pdf", size: 12000 } }],
      DEV_MOCK_SCHOOL_ID,
    );
    const docs = await storageApi.getEntityFiles(
      "AdmissionApplication",
      createdApp.data.id,
      DEV_MOCK_SCHOOL_ID,
    );
    expect(docs.data.items).toHaveLength(1);
    const previewUrl = await storageApi.downloadDocument(
      createdApp.data.id,
      docs.data.items[0].id,
      DEV_MOCK_SCHOOL_ID,
    );
    expect(previewUrl).toContain("data:image/svg+xml");

    await admissionsApi.review(
      createdApp.data.id,
      { status: "ACCEPTED", note: "Approved for enrollment" },
      DEV_MOCK_SCHOOL_ID,
    );
    const enrolled = await admissionsApi.enroll(
      createdApp.data.id,
      DEV_MOCK_SCHOOL_ID,
    );
    expect(enrolled.data.application.status).toBe("ENROLLED");
    expect(enrolled.data.student.fullName).toBe("Zawadi Kamau");

    const studentList = await listStudents({
      schoolId: DEV_MOCK_SCHOOL_ID,
      search: "Zawadi",
    });
    expect(studentList.data.items.some((s) => s.fullName === "Zawadi Kamau")).toBe(true);
    expect(studentList.data.pageCount).toBeGreaterThanOrEqual(1);
  });

  it("supports student lifecycle, placements, bulk promotions, suspension, and transport management", async () => {
    const created = await createStudent(
      {
        firstName: "Kibet",
        lastName: "Ruto",
        gender: "MALE",
        dateOfBirth: "2013-02-02",
        academicYearId: "dev-ay-2026",
        streamId: "dev-stream-7e",
      },
      DEV_MOCK_SCHOOL_ID,
    );
    const studentId = created.data.id;

    await updateStudent(studentId, { bloodGroup: "A_POSITIVE" }, DEV_MOCK_SCHOOL_ID);
    await setStudentPlacement(
      studentId,
      { academicYearId: "dev-ay-2026", streamId: "dev-stream-7w" },
      DEV_MOCK_SCHOOL_ID,
    );
    await promoteStudents(
      [studentId],
      { academicYearId: "dev-ay-2027", streamId: "dev-stream-8n" },
      DEV_MOCK_SCHOOL_ID,
    );
    await setStudentSuspension(
      studentId,
      true,
      "Fee clearance pending",
      DEV_MOCK_SCHOOL_ID,
    );
    await setStudentLifecycle(studentId, "ACTIVE", "Cleared", DEV_MOCK_SCHOOL_ID);

    const detail = await getStudent(studentId, DEV_MOCK_SCHOOL_ID);
    expect(detail.data.bloodGroup).toBe("A_POSITIVE");
    expect(detail.data.placement.className).toBe("Grade 8");
    expect(detail.data.isSuspended).toBe(true);

    const resourcesBefore = await getTransportResources(DEV_MOCK_SCHOOL_ID);
    expect(resourcesBefore.data.routes.length).toBeGreaterThanOrEqual(4);

    const newDriver = await createTransportResource(
      "drivers",
      { fullName: "Charles Mwangi", phone: "+254722123456" },
      DEV_MOCK_SCHOOL_ID,
    );
    expect(newDriver.data.fullName).toBe("Charles Mwangi");

    await assignStudentTransport(
      {
        studentId,
        routeId: resourcesBefore.data.routes[0].id,
        pickupLocation: "Karen Roundabout",
        dropoffLocation: "Bomas Gate",
      },
      DEV_MOCK_SCHOOL_ID,
    );

    const assignments = await listTransportAssignments({
      schoolId: DEV_MOCK_SCHOOL_ID,
      search: "Kibet",
    });
    expect(assignments.data.items).toHaveLength(1);
    expect(assignments.data.summary.assignments).toBeGreaterThanOrEqual(6);
  });

  it("supports fee summary, direct fee payments, and M-Pesa STK completion", async () => {
    const invoicesRes = await listFeeInvoices({ page: 1, pageSize: 10 });
    expect(invoicesRes.invoices[0].amount).toBe(42500);
    expect(invoicesRes.totalPages).toBe(1);

    const unpaid = invoicesRes.invoices.find((i) => i.balance > 0);
    const payRes = await createFeePayment({
      invoiceId: unpaid.id,
      amount: 5000,
      method: "CASH",
      idempotencyKey: "test-key-1",
    });
    expect(payRes.amount).toBe(5000);
    expect(payRes.status).toBe("COMPLETED");

    const stk = await initiateMpesaStkPush({
      invoiceId: unpaid.id,
      amount: 2500,
      phoneNumber: "254712345678",
      idempotencyKey: "test-stk-1",
    });
    expect(stk.status).toBe("PENDING");

    const stkCompleted = await getMpesaStkStatus({ requestId: stk.id });
    expect(stkCompleted.status).toBe("COMPLETED");
    expect(stkCompleted.payment.method).toBe("MPESA");

    const payments = await listFeePayments({ page: 1, pageSize: 10 });
    expect(payments.payments[0].transactionDate).toBeTruthy();

    const summary = await listFeeSummary();
    expect(summary.summary.totalCollected).toBeGreaterThan(150000);
  });

  it("supports audit log action/category filtering and library workflow", async () => {
    const financeLogs = await listAuditLogs(
      { category: "finance", action: "PAYMENT_RECORDED", page: 1, pageSize: 20 },
      DEV_MOCK_SCHOOL_ID,
    );
    expect(financeLogs.data.logs.length).toBeGreaterThanOrEqual(1);

    const books = await listLibraryBooks({ page: 1, pageSize: 10 });
    expect(books.items.length).toBeGreaterThanOrEqual(8);
  });

  it("supports co-curricular activities, member capacity/clashes, attendance, event notices, parent portal, and reports", async () => {
    const listed = await listActivities();
    expect(listed.items.length).toBeGreaterThanOrEqual(3);

    const created = await createActivity({
      name: "Chess & Strategy Club",
      type: "CLUB",
      status: "ACTIVE",
      maxMembers: 2,
      termIds: ["dev-term-2026-3"],
    });
    expect(created.name).toBe("Chess & Strategy Club");

    const addRes = await addActivityMember(created.id, {
      studentId: "dev-stu-1",
      termId: "dev-term-2026-3",
      role: "CAPTAIN",
    });
    expect(addRes.membership.role).toBe("CAPTAIN");

    await expect(
      addActivityMember(created.id, {
        studentId: "dev-stu-1",
        termId: "dev-term-2026-3",
      }),
    ).rejects.toThrow(/already a member/i);

    const att = await recordSessionAttendance("dev-ses-1", [
      { studentId: "dev-stu-1", status: "PRESENT" },
      { studentId: "dev-stu-2", status: "ABSENT" },
    ]);
    expect(att.summary.total).toBeGreaterThanOrEqual(2);

    const notified = await notifyActivityEvent("dev-act-1", "dev-evt-1");
    expect(notified.deliveredCount).toBeGreaterThanOrEqual(1);

    const childView = await getParentChildActivities("dev-stu-1");
    expect(childView.reportCardSection.sectionTitle).toBe(
      "Co-curricular participation & achievements",
    );

    const report = await getCocurricularReports({ termId: "dev-term-2026-3" });
    expect(report.byActivity.length).toBeGreaterThanOrEqual(4);
    expect(Array.isArray(report.studentsWithoutActivity)).toBe(true);
  });

  it("supports Attendance v2 sessions, post-lock corrections, absence requests, HR leave sync, early pickup, and alerts", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const opened = await openAttendanceSession({
      streamId: "dev-stream-6w",
      date: today,
      type: "DAILY",
      allowNonInstructionalOverride: true,
    });
    expect(opened.session.status).toBe("OPEN");
    expect(opened.records.length).toBeGreaterThan(0);

    const targetStudentId = opened.records[0].studentId;
    const saved = await saveAttendanceRecords(opened.session.id, {
      records: [
        {
          studentId: targetStudentId,
          status: "LATE",
          arrivalTime: "08:25",
          note: "Morning traffic",
        },
      ],
    });
    expect(saved.records.find((r) => r.studentId === targetStudentId)?.status).toBe("LATE");

    const submitted = await submitAttendanceSession(opened.session.id);
    expect(submitted.session.status).toBe("SUBMITTED");

    const locked = await lockAttendanceSession(opened.session.id);
    expect(locked.session.status).toBe("LOCKED");

    const targetRec = locked.records.find((r) => r.studentId === targetStudentId);
    const correction = await requestAttendanceCorrection(targetRec.id, {
      newStatus: "EXCUSED",
      reason: "Medical clinic appointment slip submitted",
    });
    expect(correction.status).toBe("PENDING");

    const approvedCorr = await reviewAttendanceCorrection(correction.id, {
      decision: "APPROVE",
    });
    expect(approvedCorr.status).toBe("APPROVED");

    const historyAfterCorr = await getStudentAttendanceHistory(targetStudentId);
    expect(
      historyAfterCorr.records.find((r) => r.id === targetRec.id)?.status,
    ).toBe("EXCUSED");

    // Parent/staff absence request auto-excuses matching OPEN/SUBMITTED record
    const req = await createAbsenceRequest({
      studentId: "dev-stu-1",
      fromDate: today,
      toDate: today,
      reasonId: "dev-ar-appt",
      details: "Passport renewal appointment",
    });
    await reviewAbsenceRequest(req.id, { decision: "APPROVE" });
    const stu1History = await getStudentAttendanceHistory("dev-stu-1");
    expect(stu1History.records.find((r) => r.date === today)?.status).toBe("EXCUSED");

    // Visitor early pickup marks student LEFT_EARLY
    devMockAttendanceV2Api.markStudentLeftEarlyFromPickup(
      "dev-stu-1",
      `${today}T11:30:00.000Z`,
    );
    const stu1AfterPickup = await getStudentAttendanceHistory("dev-stu-1");
    const todayRec = stu1AfterPickup.records.find((r) => r.date === today);
    expect(todayRec?.status).toBe("LEFT_EARLY");
    expect(todayRec?.departureTime).toBe("11:30:00");

    // Staff attendance syncs approved HR leave
    const staffSheet = await getDailyStaffAttendance({ date: today });
    expect(staffSheet.roster.some((r) => r.status === "ON_LEAVE" && r.autoLeave)).toBe(true);

    // Alerts and policy update
    const check = await runAttendanceFollowUpAlerts({ date: today });
    expect(check.alerts.length).toBeGreaterThanOrEqual(2);
    const updatedAlert = await updateAttendanceAlertStatus(check.alerts[0].id, {
      status: "ACKNOWLEDGED",
    });
    expect(updatedAlert.status).toBe("ACKNOWLEDGED");

    const policyBefore = await getAttendancePolicy();
    expect(policyBefore.minPresentPercent).toBe(85);
    const policyAfter = await updateAttendancePolicy({ minPresentPercent: 88 });
    expect(policyAfter.minPresentPercent).toBe(88);

    const reports = await getAttendanceReports();
    expect(reports.byStream.length).toBeGreaterThanOrEqual(1);
    expect(reports.byStudent.length).toBeGreaterThanOrEqual(1);
  });

  it("supports Timetable & Scheduling conflict detection, swap, clone & publish, substitutions, portals, and sanitized exports", async () => {
    const meta = await getTimetableMeta();
    expect(meta.rooms.length).toBeGreaterThanOrEqual(4);

    const versions = await listTimetableVersions({ termId: "dev-term-2026-3" });
    const draft = versions.find((v) => v.status === "DRAFT");
    const published = versions.find((v) => v.status === "PUBLISHED");
    expect(draft).toBeTruthy();
    expect(published).toBeTruthy();

    // Hard conflict: teacher dev-tch-1 is already scheduled on MONDAY Period 1 in dev-stream-8n
    await expect(
      createTimetableEntry(draft.id, {
        dayOfWeek: "MONDAY",
        periodId: "dev-ttp-1",
        streamId: "dev-stream-7e",
        subjectId: "dev-sub-math",
        teacherId: "dev-tch-1",
        roomId: "dev-room-7e",
      }),
    ).rejects.toThrow(/already|conflict|double/i);

    // Swap two unlocked conflict-free entries on draft version (Mon P3 <-> Tue P1 in Grade 8 North)
    const draftData = await listTimetableEntries(draft.id);
    const first = draftData.entries.find(
      (e) => e.streamId === "dev-stream-8n" && e.dayOfWeek === "MONDAY" && e.periodId === "dev-ttp-3",
    );
    const second = draftData.entries.find(
      (e) => e.streamId === "dev-stream-8n" && e.dayOfWeek === "TUESDAY" && e.periodId === "dev-ttp-1",
    );
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    const swapRes = await swapTimetableEntries(draft.id, {
      sourceEntryId: first.id,
      targetEntryId: second.id,
    });
    expect(swapRes.swapped).toContain(first.id);

    // Clone & publish archives previous published version
    const cloned = await cloneTimetableVersion(published.id, {
      name: "Term 3 Exam Prep Clone",
    });
    expect(cloned.status).toBe("DRAFT");
    const pubRes = await publishTimetableVersion(cloned.id, {
      overrideReason: "Verified test publication",
    });
    expect(pubRes.version.status).toBe("PUBLISHED");

    const versionsAfter = await listTimetableVersions({ termId: "dev-term-2026-3" });
    expect(versionsAfter.find((v) => v.id === published.id)?.status).toBe("ARCHIVED");

    // Substitutions cover ranking & assignment
    const subsToday = await listTimetableSubstitutions({ date: new Date().toISOString().slice(0, 10) });
    if (subsToday.affectedLessons.length > 0) {
      const targetLesson = subsToday.affectedLessons[0];
      const coverCandidate = targetLesson.suggestedCovers[0];
      if (coverCandidate) {
        const assigned = await assignTimetableSubstitution({
          date: subsToday.date,
          timetableEntryId: targetLesson.timetableEntryId,
          absentTeacherId: targetLesson.absentTeacherId,
          coverTeacherId: coverCandidate.teacherId,
          status: "ASSIGNED",
        });
        expect(assigned.status).toBe("ASSIGNED");
      }
    }

    // Student & Parent portals respect linked child and published-only visibility
    const studentView = await getMyTimetable({
      actor: { id: "dev-user-stu-1", role: "STUDENT" },
    });
    expect(studentView.version?.status).toBe("PUBLISHED");

    await expect(
      getParentChildTimetable("dev-stu-unlinked-999", {
        actor: { id: "dev-user-par-1", role: "PARENT" },
      }),
    ).rejects.toThrow(/only view timetables for children linked/i);

    // Reports & sanitized export
    const ttReport = await getTimetableReports({ termId: "dev-term-2026-3" });
    expect(ttReport.teacherLoads.length).toBeGreaterThanOrEqual(3);
    expect(ttReport.roomUtilization.length).toBeGreaterThanOrEqual(4);

    const csvExport = await exportTimetableFile(cloned.id, { format: "csv" });
    expect(csvExport.content).toContain("Day,Period,Start Time");
    const htmlExport = await exportTimetableFile(cloned.id, { format: "html" });
    expect(htmlExport.content).toContain("<!doctype html>");
  });

  it("supports visitor gate check-ins, watchlist blocking, purposes, parent children, pickups, and reports", async () => {
    const meta = await getVisitorsMetadata();
    expect(meta.purposes.length).toBeGreaterThanOrEqual(5);

    const onSite = await listOnSiteVisits();
    expect(Array.isArray(onSite.visits)).toBe(true);
    expect(onSite.summary.onSiteCount).toBe(onSite.visits.length);
    expect(typeof onSite.summary.expectedTodayCount).toBe("number");
    expect(typeof onSite.summary.checkedOutTodayCount).toBe("number");

    const purposesRes = await listVisitPurposes();
    expect(Array.isArray(purposesRes.purposes)).toBe(true);
    expect(purposesRes.purposes.length).toBeGreaterThanOrEqual(5);

    const blacklistRes = await listBlacklist();
    expect(Array.isArray(blacklistRes.entries)).toBe(true);
    expect(blacklistRes.entries.length).toBeGreaterThanOrEqual(1);
    expect(blacklistRes.entries[0].visitorIdNumberMasked).toBeTruthy();

    const childrenRes = await listVisitorParentChildren();
    expect(Array.isArray(childrenRes.children)).toBe(true);
    expect(childrenRes.children.length).toBeGreaterThanOrEqual(1);

    // Watchlisted visitor (dev-vis-4) is blocked on walk-in check-in
    await expect(
      walkInCheckIn({
        visitorId: "dev-vis-4",
        purposeId: purposesRes.purposes[0].id,
      }),
    ).rejects.toThrow(/watchlist/i);

    // Pre-register and deny stores denialReason
    const expectedVisit = await preRegisterVisit({
      fullName: "Nadia Wambui",
      idType: "NATIONAL_ID",
      idNumber: "38889911",
      phone: "+254712889900",
      purposeId: purposesRes.purposes[0].id,
      expectedAt: new Date(Date.now() + 3600_000).toISOString(),
    });
    const denied = await denyVisit({
      visitId: expectedVisit.id,
      reason: "Host unavailable",
    });
    expect(denied.status).toBe("DENIED");
    expect(denied.denialReason).toBe("Host unavailable");

    // Student early pickup creates LEFT_EARLY record when attendance session exists
    const today = new Date().toISOString().slice(0, 10);
    await openAttendanceSession({
      streamId: "dev-stream-8n",
      date: today,
      type: "DAILY",
      allowNonInstructionalOverride: true,
    });
    const pickup = await createPickup({
      studentId: "dev-stu-1",
      reason: "APPOINTMENT",
      verifiedAgainst: "AUTHORIZED_GUARDIAN",
      authorizedGuardianId: "dev-ag-1",
      markAttendanceLeftEarly: true,
    });
    expect(pickup.studentId).toBe("dev-stu-1");

    const reports = await getVisitorReports();
    expect(reports.summary.totalVisits).toBeGreaterThanOrEqual(1);
    expect(reports.summary.pickupCount).toBeGreaterThanOrEqual(1);
  });

  it("supports Teachers & Staff HR directory, duplicate guards, unique class teachers, leave sync, statutory masking & two-person approval, and alerts/reports", async () => {
    const meta = await getStaffMetadata();
    expect(meta.departments.length).toBeGreaterThanOrEqual(5);
    expect(meta.leaveTypes.length).toBeGreaterThanOrEqual(6);

    const directory = await listStaff({ category: "TEACHING" });
    expect(directory.staff.length).toBeGreaterThanOrEqual(3);

    // Duplicate National ID prevention
    await expect(
      createStaff({
        firstName: "Duplicate",
        lastName: "Tester",
        nationalId: "26490123",
        category: "TEACHING",
      }),
    ).rejects.toThrow(/national id/i);

    const created = await createStaff({
      firstName: "Amina",
      lastName: "Hassan",
      nationalId: "39911223",
      category: "TEACHING",
      email: "amina.hassan@acaciagrove.ac.ke",
      employment: {
        employerType: "BOM",
        tscNumber: "TSC-998811",
        jobTitle: "History Teacher",
        departmentId: "dev-dept-lang",
        contractType: "FIXED_TERM",
      },
      createLoginAccount: true,
      accountRole: "TEACHER",
    });
    expect(created.profile.fullName).toBe("Amina Hassan");
    expect(created.account?.role).toBe("TEACHER");

    // Unique active Class Teacher per stream + academic year
    await expect(
      createStaffRoleAssignment({
        staffId: created.profile.id,
        academicYearId: "dev-ay-2026",
        role: "CLASS_TEACHER",
        classLevelId: "dev-cls-g8",
        streamId: "dev-stream-8n",
      }),
    ).rejects.toThrow(/already has an active class teacher/i);

    const rolled = await rollForwardStaffRoles({
      fromAcademicYearId: "dev-ay-2026",
      toAcademicYearId: "dev-ay-2027",
    });
    expect(rolled.createdCount).toBeGreaterThanOrEqual(4);

    // Leave overlap check & approval syncs Attendance v2
    const futureStart = new Date(Date.now() + 25 * 86_400_000).toISOString().slice(0, 10);
    const futureEnd = new Date(Date.now() + 26 * 86_400_000).toISOString().slice(0, 10);
    const leaveRes = await createLeaveRequest({
      staffId: "dev-sp-tch-1",
      leaveTypeId: "dev-lt-annual",
      startDate: futureStart,
      endDate: futureEnd,
      reason: "Annual conference attendance",
    });
    await expect(
      createLeaveRequest({
        staffId: "dev-sp-tch-1",
        leaveTypeId: "dev-lt-annual",
        startDate: futureStart,
        endDate: futureEnd,
        reason: "Overlapping dates",
      }),
    ).rejects.toThrow(/overlap/i);

    const approvedLeave = await approveLeaveRequest({ requestId: leaveRes.leaveRequest.id });
    expect(approvedLeave.leaveRequest.status).toBe("APPROVED");

    // Statutory masking vs reveal & two-person bank approval guard
    const maskedStat = await getStaffStatutory({ staffId: "dev-sp-tch-1", reveal: false });
    expect(maskedStat.statutory.kraPin).toBeNull();
    expect(maskedStat.statutory.kraPinMasked).toContain("834K");

    const revealedStat = await getStaffStatutory({ staffId: "dev-sp-tch-1", reveal: true });
    expect(revealedStat.statutory.kraPin).toBe("A006192834K");

    // Two-person approval cannot be self-approved by requester (dev-user-admin-001)
    await expect(
      approveStaffStatutory({ staffId: "dev-sp-stf-1", decision: "APPROVE" }),
    ).rejects.toThrow(/different administrator/i);

    // Terminal status deactivates login account
    await changeStaffStatus({
      staffId: created.profile.id,
      toStatus: "RESIGNED",
      effectiveDate: new Date().toISOString().slice(0, 10),
      reason: "Relocated upcountry",
    });
    const exitedDetail = await getStaffProfile({ staffId: created.profile.id });
    expect(exitedDetail.profile.status).toBe("RESIGNED");
    expect(exitedDetail.account?.isActive).toBe(false);

    // Alerts and teaching load reports
    const alerts = await getStaffAlerts();
    expect(alerts.summary.contractsExpiring).toBeGreaterThanOrEqual(1);
    const staffReport = await getStaffReports();
    expect(staffReport.teachingLoads.some((t) => t.totalLessonsPerWeek > 0)).toBe(true);
  });
});


