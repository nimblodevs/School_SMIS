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
});
