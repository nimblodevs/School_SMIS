// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Mock handlers for Academics (Years, Classes, Streams), Admissions, and Application Documents.

import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";
import {
  BRANCH_MAIN_ID,
  BRANCH_WEST_ID,
  isoDaysFromToday,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

function findStreamContext(store, streamId) {
  for (const cls of store.classes) {
    const stream = (cls.streams || []).find((s) => s.id === streamId);
    if (stream) {
      return { classLevel: cls, stream };
    }
  }
  return null;
}

export const devMockAcademicsApi = {
  listYears(schoolId) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    const items = store.academicYears.filter(
      (y) => !y.schoolId || y.schoolId === targetSchoolId,
    );
    return { success: true, data: { items } };
  },

  createYear(body = {}, schoolId) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    if (body.isCurrent) {
      store.academicYears.forEach((y) => {
        y.isCurrent = false;
      });
    }
    const created = {
      id: `dev-ay-${Date.now()}`,
      schoolId: targetSchoolId,
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      isCurrent: Boolean(body.isCurrent),
    };
    store.academicYears.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "AcademicYear",
      entityId: created.id,
      activity: {
        category: "admissions",
        categoryLabel: "Academics",
        title: "Academic year created",
        description: created.name,
        href: "/academics/years",
      },
    });
    saveStore(store);
    return { success: true, data: created };
  },

  updateYear(academicYearId, body = {}) {
    const store = readStore();
    const year = store.academicYears.find((y) => y.id === academicYearId);
    if (!year) throw new Error("Academic year not found.");
    if (body.isCurrent) {
      store.academicYears.forEach((y) => {
        y.isCurrent = false;
      });
    }
    Object.assign(year, body);
    saveStore(store);
    return { success: true, data: year };
  },

  deleteYear(academicYearId) {
    const store = readStore();
    store.academicYears = store.academicYears.filter(
      (y) => y.id !== academicYearId,
    );
    saveStore(store);
    return { success: true };
  },

  listClasses(schoolId) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    const items = store.classes.filter(
      (c) => !c.schoolId || c.schoolId === targetSchoolId,
    );
    return { success: true, data: { items } };
  },

  createClass(body = {}, schoolId) {
    const store = readStore();
    const created = {
      id: `dev-cls-${Date.now()}`,
      schoolId: schoolId || DEV_MOCK_SCHOOL_ID,
      name: body.name,
      curriculum: body.curriculum || "CBC",
      streams: [],
    };
    store.classes.push(created);
    saveStore(store);
    return { success: true, data: created };
  },

  updateClass(classLevelId, body = {}) {
    const store = readStore();
    const cls = store.classes.find((c) => c.id === classLevelId);
    if (!cls) throw new Error("Class level not found.");
    Object.assign(cls, body);
    saveStore(store);
    return { success: true, data: cls };
  },

  deleteClass(classLevelId) {
    const store = readStore();
    store.classes = store.classes.filter((c) => c.id !== classLevelId);
    saveStore(store);
    return { success: true };
  },

  createStream(body = {}) {
    const store = readStore();
    const cls = store.classes.find((c) => c.id === body.classLevelId);
    if (!cls) throw new Error("Class level not found.");
    const stream = {
      id: `dev-stream-${Date.now()}`,
      name: body.name,
      classLevelId: cls.id,
    };
    cls.streams = [...(cls.streams || []), stream];
    saveStore(store);
    return { success: true, data: stream };
  },

  updateStream(streamId, body = {}) {
    const store = readStore();
    const found = findStreamContext(store, streamId);
    if (!found) throw new Error("Stream not found.");
    Object.assign(found.stream, body);
    saveStore(store);
    return { success: true, data: found.stream };
  },

  deleteStream(streamId) {
    const store = readStore();
    store.classes.forEach((cls) => {
      cls.streams = (cls.streams || []).filter((s) => s.id !== streamId);
    });
    saveStore(store);
    return { success: true };
  },
};

export const devMockAdmissionsApi = {
  summary() {
    const store = readStore();
    const counts = {
      SUBMITTED: 0,
      RESUBMITTED: 0,
      UNDER_REVIEW: 0,
      RETURNED: 0,
      ACCEPTED: 0,
      WAITLISTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
      ENROLLED: 0,
    };
    for (const app of store.applications) {
      const key = app.status || "SUBMITTED";
      counts[key] = (counts[key] || 0) + 1;
    }
    return {
      success: true,
      data: {
        total: store.applications.length,
        counts,
      },
    };
  },

  list({
    page = 1,
    pageSize = 5,
    status,
    search,
    academicYearId,
    classLevelId,
    streamId,
    fromDate,
    toDate,
  } = {}) {
    const store = readStore();
    const q = search?.trim().toLowerCase() || "";

    const filtered = store.applications.filter((app) => {
      if (status && app.status !== status) return false;
      if (academicYearId && app.academicYearId !== academicYearId) return false;
      if (streamId && app.requestedStreamId !== streamId) return false;
      if (
        classLevelId &&
        app.requestedStream?.classLevelId !== classLevelId
      ) {
        return false;
      }
      const createdDay = String(app.createdAt || "").slice(0, 10);
      if (fromDate && createdDay < fromDate) return false;
      if (toDate && createdDay > toDate) return false;
      if (q) {
        const hay = [
          app.applicationNo,
          app.firstName,
          app.middleName,
          app.lastName,
          app.guardianFirstName,
          app.guardianLastName,
          app.guardianPhone,
          app.birthCertificateNumber,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const size = Math.max(1, Number(pageSize) || 5);
    const currentPage = Math.max(1, Number(page) || 1);
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: filtered.slice(start, start + size),
      pagination: {
        page: currentPage,
        pageSize: size,
        total,
        totalPages: Math.max(1, Math.ceil(total / size)),
      },
    };
  },

  create(body = {}, schoolId) {
    const store = readStore();
    const year = store.academicYears.find((y) => y.id === body.academicYearId);
    const streamCtx = findStreamContext(store, body.requestedStreamId);
    const id = `dev-app-${Date.now()}`;
    const applicationNo = `APP-2026-${String(Math.floor(420 + Math.random() * 500)).padStart(4, "0")}`;

    const created = {
      id,
      schoolId: schoolId || DEV_MOCK_SCHOOL_ID,
      applicationNo,
      firstName: body.firstName || "",
      middleName: body.middleName || "",
      lastName: body.lastName || "",
      dateOfBirth: body.dateOfBirth || "",
      gender: body.gender || "MALE",
      birthCertificateNumber: body.birthCertificateNumber || "",
      nationalIdNumber: body.nationalIdNumber || "",
      passportNumber: body.passportNumber || "",
      previousSchool: body.previousSchool || "",
      meanGrade: body.meanGrade || "",
      guardianFirstName: body.guardianFirstName || "",
      guardianMiddleName: body.guardianMiddleName || "",
      guardianLastName: body.guardianLastName || "",
      guardianPhone: body.guardianPhone || "",
      guardianEmail: body.guardianEmail || "",
      guardianRelation: body.guardianRelation || "MOTHER",
      guardianNationalIdNumber: body.guardianNationalIdNumber || "",
      guardianPassportNumber: body.guardianPassportNumber || "",
      notes: body.notes || "",
      status: "SUBMITTED",
      createdAt: new Date().toISOString(),
      academicYearId: body.academicYearId,
      academicYear: year
        ? { id: year.id, name: year.name }
        : { id: body.academicYearId, name: "2026 Academic Year" },
      requestedStreamId: body.requestedStreamId,
      requestedStream: streamCtx
        ? {
            id: streamCtx.stream.id,
            name: streamCtx.stream.name,
            classLevelId: streamCtx.classLevel.id,
            classLevel: {
              id: streamCtx.classLevel.id,
              name: streamCtx.classLevel.name,
            },
          }
        : null,
      reviewEvents: [
        {
          id: `dev-rev-${Date.now()}`,
          toStatus: "SUBMITTED",
          note: "Application created.",
          createdAt: new Date().toISOString(),
        },
      ],
    };

    store.applications.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "AdmissionApplication",
      entityId: id,
      activity: {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "New admission application",
        description: `${applicationNo} · ${created.firstName} ${created.lastName}`,
        href: "/admissions",
      },
    });
    saveStore(store);
    return { success: true, data: created };
  },

  review(applicationId, body = {}) {
    const store = readStore();
    const app = store.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error("Application not found.");
    app.status = body.status || app.status;
    app.reviewEvents = [
      ...(app.reviewEvents || []),
      {
        id: `dev-rev-${Date.now()}`,
        toStatus: app.status,
        note: body.note || `Status updated to ${app.status}.`,
        createdAt: new Date().toISOString(),
      },
    ];
    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "AdmissionApplication",
      entityId: app.id,
      activity: {
        category: "admissions",
        categoryLabel: "Admissions",
        title: `Application marked ${app.status.toLowerCase().replaceAll("_", " ")}`,
        description: `${app.applicationNo} · ${app.firstName} ${app.lastName}`,
        href: "/admissions",
      },
    });
    saveStore(store);
    return { success: true, data: app };
  },

  resubmit(applicationId, body = {}) {
    const store = readStore();
    const app = store.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error("Application not found.");
    const year = body.academicYearId
      ? store.academicYears.find((y) => y.id === body.academicYearId)
      : app.academicYear;
    const streamCtx = body.requestedStreamId
      ? findStreamContext(store, body.requestedStreamId)
      : null;

    Object.assign(app, {
      ...body,
      status: "RESUBMITTED",
      ...(year ? { academicYear: { id: year.id, name: year.name } } : {}),
      ...(streamCtx
        ? {
            requestedStream: {
              id: streamCtx.stream.id,
              name: streamCtx.stream.name,
              classLevelId: streamCtx.classLevel.id,
              classLevel: {
                id: streamCtx.classLevel.id,
                name: streamCtx.classLevel.name,
              },
            },
          }
        : {}),
      reviewEvents: [
        ...(app.reviewEvents || []),
        {
          id: `dev-rev-${Date.now()}`,
          toStatus: "RESUBMITTED",
          note: body.note || "Updated application details resubmitted.",
          createdAt: new Date().toISOString(),
        },
      ],
    });
    saveStore(store);
    return { success: true, data: app };
  },

  enroll(applicationId) {
    const store = readStore();
    const app = store.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error("Application not found.");

    app.status = "ENROLLED";
    app.reviewEvents = [
      ...(app.reviewEvents || []),
      {
        id: `dev-rev-${Date.now()}`,
        toStatus: "ENROLLED",
        note: "Converted to active student record.",
        createdAt: new Date().toISOString(),
      },
    ];

    const studentId = `dev-stu-${Date.now()}`;
    const admissionNo = `ADM-2026-${String(Math.floor(250 + Math.random() * 700)).padStart(4, "0")}`;
    const fullName = [app.firstName, app.middleName, app.lastName]
      .filter(Boolean)
      .join(" ");
    const className = app.requestedStream?.classLevel?.name || "Grade 7";
    const streamName = app.requestedStream?.name || "East";
    const branchId =
      streamName === "West" || streamName === "South"
        ? BRANCH_WEST_ID
        : BRANCH_MAIN_ID;
    const branch = store.branches.find((b) => b.id === branchId);

    const placement = {
      enrollmentId: `dev-enr-${Date.now()}`,
      academicYearId: app.academicYearId,
      academicYear: app.academicYear?.name || "2026 Academic Year",
      classLevelId: app.requestedStream?.classLevelId || "",
      className,
      streamId: app.requestedStreamId || "",
      streamName,
      status: "ACTIVE",
      enrolledAt: isoDaysFromToday(0),
    };

    const student = {
      id: studentId,
      schoolId: app.schoolId || DEV_MOCK_SCHOOL_ID,
      admissionNo,
      firstName: app.firstName,
      middleName: app.middleName || "",
      lastName: app.lastName,
      fullName,
      gender: app.gender || "MALE",
      dateOfBirth: app.dateOfBirth || "",
      admissionDate: isoDaysFromToday(0),
      birthCertificateNumber: app.birthCertificateNumber || "",
      nationalIdNumber: app.nationalIdNumber || "",
      passportNumber: app.passportNumber || "",
      bloodGroup: "",
      branchId,
      branchName: branch?.name || "Main Campus · Karen",
      userId: null,
      isActive: true,
      isSuspended: false,
      suspensionReason: null,
      lifecycleStatus: "ACTIVE",
      placement,
      placements: [placement],
      lifecycleEvents: [
        {
          id: `dev-le-${Date.now()}`,
          eventType: "ENROLLED",
          toAcademicYear: placement.academicYear,
          toClassName: className,
          toStreamName: streamName,
          reason: `Enrolled from application ${app.applicationNo}`,
          createdAt: new Date().toISOString(),
          actorName: store.currentUser?.fullName || "Grace Wanjiru",
        },
      ],
      application: {
        applicationNo: app.applicationNo,
        status: "ENROLLED",
        academicYear: placement.academicYear,
      },
    };
    store.students.unshift(student);

    if (app.guardianFirstName && app.guardianLastName) {
      store.parents.unshift({
        id: `dev-par-${Date.now()}`,
        schoolId: app.schoolId || DEV_MOCK_SCHOOL_ID,
        firstName: app.guardianFirstName,
        middleName: app.guardianMiddleName || "",
        lastName: app.guardianLastName,
        fullName: [
          app.guardianFirstName,
          app.guardianMiddleName,
          app.guardianLastName,
        ]
          .filter(Boolean)
          .join(" "),
        email: app.guardianEmail || "",
        phone: app.guardianPhone || "",
        relation: app.guardianRelation || "GUARDIAN",
        branchId,
        userId: null,
        username: null,
        accountActive: false,
        hasAccount: false,
        nationalIdNumber: app.guardianNationalIdNumber || "",
        passportNumber: app.guardianPassportNumber || "",
        createdAt: new Date().toISOString(),
        studentIds: [studentId],
      });
    }

    store.borrowers.STUDENT.unshift({
      id: studentId,
      type: "STUDENT",
      name: fullName,
      identifier: admissionNo,
      subtitle: `${className} · ${streamName}`,
      branchId,
    });

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "Student",
      entityId: studentId,
      activity: {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "Applicant enrolled as student",
        description: `${admissionNo} · ${fullName}`,
        href: `/students/${studentId}`,
      },
    });
    saveStore(store);
    return { success: true, data: { application: app, student } };
  },
};

export const devMockStorageApi = {
  getEntityFiles(_relatedType, applicationId) {
    const store = readStore();
    const items = store.applicationDocuments?.[applicationId] || [];
    return { success: true, data: { items } };
  },

  uploadEntityFiles(applicationId, documents = []) {
    const store = readStore();
    const existing = store.applicationDocuments?.[applicationId] || [];
    const uploaded = documents.map((doc, idx) => ({
      id: `dev-adoc-${Date.now()}-${idx}`,
      fileName: doc.name || "Supporting document",
      originalName: doc.file?.name || `${doc.name || "document"}.pdf`,
      mimeType: doc.file?.type || "application/pdf",
      sizeBytes: doc.file?.size || 128000,
      uploadedAt: new Date().toISOString(),
    }));
    store.applicationDocuments[applicationId] = [...existing, ...uploaded];
    saveStore(store);
    return { success: true, data: { items: uploaded } };
  },

  downloadDocument(applicationId, documentId) {
    const store = readStore();
    const docs = store.applicationDocuments?.[applicationId] || [];
    const doc = docs.find((d) => d.id === documentId);
    const label = doc?.fileName || "Admission Document";
    const fileName = doc?.originalName || "document.pdf";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520"><rect width="840" height="520" fill="#f6faf7"/><rect x="36" y="36" width="768" height="448" rx="20" fill="#ffffff" stroke="#d5e5db" stroke-width="2"/><rect x="36" y="36" width="768" height="92" rx="20" fill="#174c38"/><text x="72" y="88" font-family="system-ui,sans-serif" font-size="24" font-weight="700" fill="#ffffff">ACACIA GROVE ACADEMY · OFFICIAL DOCUMENT PREVIEW</text><text x="72" y="182" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#10281f">${label.replace(/[<>&]/g, "")}</text><text x="72" y="218" font-family="system-ui,sans-serif" font-size="16" fill="#526b60">File: ${fileName.replace(/[<>&]/g, "")}</text><text x="72" y="268" font-family="system-ui,sans-serif" font-size="15" fill="#526b60">Verified admission record stored for development preview.</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  },
};
