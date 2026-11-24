// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Mock handlers for Students, Placements, Promotions, Lifecycle, Suspension, and Transport Fleet.

import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";
import {
  BRANCH_MAIN_ID,
  isoDaysFromToday,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

function findAcademicPlacementDetails(store, { academicYearId, streamId }) {
  const year = store.academicYears.find((y) => y.id === academicYearId);
  for (const cls of store.classes) {
    const stream = (cls.streams || []).find((s) => s.id === streamId);
    if (stream) {
      return {
        academicYearId: year?.id || academicYearId,
        academicYear: year?.name || "2026 Academic Year",
        classLevelId: cls.id,
        className: cls.name,
        streamId: stream.id,
        streamName: stream.name,
      };
    }
  }
  return null;
}

function decorateStudent(store, student) {
  const guardians = (store.parents || [])
    .filter((p) => (p.studentIds || []).includes(student.id))
    .map((p, idx) => ({
      id: p.id,
      name: p.fullName,
      fullName: p.fullName,
      relation: p.relation,
      phone: p.phone,
      email: p.email,
      isPrimaryContact: idx === 0,
    }));

  const branch = store.branches.find((b) => b.id === student.branchId);
  return {
    ...student,
    branchName: branch?.name || student.branchName || "Main Campus · Karen",
    className: student.placement?.className || "",
    streamName: student.placement?.streamName || "",
    guardians,
  };
}

function decorateTransportResources(store) {
  const drivers = store.drivers.map((d) => ({ ...d }));
  const vehicles = store.vehicles.map((v) => {
    const driver = drivers.find((d) => d.id === v.driverId);
    return {
      ...v,
      driverName: driver?.fullName || null,
      driverPhone: driver?.phone || null,
    };
  });
  const shifts = store.shifts.map((s) => ({ ...s }));
  const routes = store.routes.map((r) => {
    const vehicle = vehicles.find((v) => v.id === r.vehicleId);
    const shift = shifts.find((s) => s.id === r.shiftId);
    const driver = vehicle?.driverId
      ? drivers.find((d) => d.id === vehicle.driverId)
      : null;
    return {
      ...r,
      vehicleRegistration: vehicle?.registration || "Unassigned",
      vehicleCapacity: vehicle?.capacity || 0,
      vehicleActive: vehicle ? Boolean(vehicle.isActive) : false,
      shiftName: shift?.name || "MORNING",
      shiftActive: shift ? Boolean(shift.isActive) : false,
      driverId: driver?.id || null,
      driverName: driver?.fullName || null,
      driverActive: driver ? Boolean(driver.isActive) : false,
    };
  });
  return { drivers, vehicles, shifts, routes };
}

export const devMockStudentsApi = {
  listStudents({
    schoolId,
    branchId,
    streamId,
    classLevelId,
    isActive = "all",
    lifecycleStatus = "all",
    search = "",
    page = 1,
    pageSize = 25,
  } = {}) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    const q = search?.trim().toLowerCase() || "";

    const filtered = store.students
      .filter((s) => !s.schoolId || s.schoolId === targetSchoolId)
      .map((s) => decorateStudent(store, s))
      .filter((student) => {
        if (branchId && branchId !== "all" && student.branchId !== branchId) {
          return false;
        }
        if (streamId && student.placement?.streamId !== streamId) return false;
        if (classLevelId && student.placement?.classLevelId !== classLevelId) {
          return false;
        }
        if (isActive === "true" && !student.isActive) return false;
        if (isActive === "false" && student.isActive) return false;
        if (
          lifecycleStatus &&
          lifecycleStatus !== "all" &&
          student.lifecycleStatus !== lifecycleStatus
        ) {
          return false;
        }
        if (q) {
          const hay = [
            student.fullName,
            student.admissionNo,
            student.birthCertificateNumber,
            student.className,
            student.streamName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    const total = filtered.length;
    const size = Math.max(1, Number(pageSize) || 25);
    const currentPage = Math.max(1, Number(page) || 1);
    const pageCount = Math.max(1, Math.ceil(total / size));
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: {
        items: filtered.slice(start, start + size),
        total,
        page: currentPage,
        pageSize: size,
        pageCount,
      },
    };
  },

  getStudent(studentId) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");
    return { success: true, data: decorateStudent(store, student) };
  },

  createStudent(body = {}, schoolId) {
    const store = readStore();
    const id = `dev-stu-${Date.now()}`;
    const fullName = [body.firstName, body.middleName, body.lastName]
      .filter(Boolean)
      .join(" ");
    const admissionNo =
      body.admissionNo ||
      `ADM-2026-${String(Math.floor(250 + Math.random() * 700)).padStart(4, "0")}`;
    const branchId = body.branchId || BRANCH_MAIN_ID;
    const branch = store.branches.find((b) => b.id === branchId);

    let placement = null;
    if (body.academicYearId && body.streamId) {
      const details = findAcademicPlacementDetails(store, body);
      if (details) {
        placement = {
          enrollmentId: `dev-enr-${Date.now()}`,
          ...details,
          status: "ACTIVE",
          enrolledAt: isoDaysFromToday(0),
        };
      }
    }

    const student = {
      id,
      schoolId: schoolId || DEV_MOCK_SCHOOL_ID,
      admissionNo,
      firstName: body.firstName || "",
      middleName: body.middleName || "",
      lastName: body.lastName || "",
      fullName,
      gender: body.gender || "MALE",
      dateOfBirth: body.dateOfBirth || "",
      admissionDate: body.admissionDate || isoDaysFromToday(0),
      birthCertificateNumber: body.birthCertificateNumber || "",
      nationalIdNumber: body.nationalIdNumber || "",
      passportNumber: body.passportNumber || "",
      bloodGroup: body.bloodGroup || "",
      branchId,
      branchName: branch?.name || "Main Campus · Karen",
      userId: null,
      isActive: true,
      isSuspended: false,
      suspensionReason: null,
      lifecycleStatus: "ACTIVE",
      placement,
      placements: placement ? [placement] : [],
      lifecycleEvents: [
        {
          id: `dev-le-${Date.now()}`,
          eventType: "CREATED",
          reason: "Direct student admission created",
          createdAt: new Date().toISOString(),
          actorName: store.currentUser?.fullName || "Grace Wanjiru",
        },
      ],
      application: null,
    };
    store.students.unshift(student);

    if (body.guardian?.firstName && body.guardian?.lastName) {
      store.parents.unshift({
        id: `dev-par-${Date.now()}`,
        schoolId: schoolId || DEV_MOCK_SCHOOL_ID,
        firstName: body.guardian.firstName,
        middleName: body.guardian.middleName || "",
        lastName: body.guardian.lastName,
        fullName: [
          body.guardian.firstName,
          body.guardian.middleName,
          body.guardian.lastName,
        ]
          .filter(Boolean)
          .join(" "),
        email: body.guardian.email || "",
        phone: body.guardian.phone || "",
        relation: body.guardian.relation || "GUARDIAN",
        branchId,
        userId: null,
        username: null,
        accountActive: false,
        hasAccount: false,
        nationalIdNumber: body.guardian.nationalIdNumber || "",
        passportNumber: body.guardian.passportNumber || "",
        createdAt: new Date().toISOString(),
        studentIds: [id],
      });
    }

    store.borrowers.STUDENT.unshift({
      id,
      type: "STUDENT",
      name: fullName,
      identifier: admissionNo,
      subtitle: placement
        ? `${placement.className} · ${placement.streamName}`
        : "Unplaced",
      branchId,
    });

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "Student",
      entityId: id,
      activity: {
        category: "students",
        categoryLabel: "Students",
        title: "Student record created",
        description: `${admissionNo} · ${fullName}`,
        href: `/students/${id}`,
      },
    });
    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  updateStudent(studentId, body = {}) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");

    const oldBranchName = student.branchName;
    const firstName = body.firstName ?? student.firstName;
    const middleName = body.middleName ?? student.middleName;
    const lastName = body.lastName ?? student.lastName;
    const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");

    const nextBranch = body.branchId
      ? store.branches.find((b) => b.id === body.branchId)
      : null;

    if (body.branchId && body.branchId !== student.branchId) {
      student.lifecycleEvents = [
        {
          id: `dev-le-${Date.now()}`,
          eventType: "BRANCH_TRANSFER",
          fromBranchName: oldBranchName,
          toBranchName: nextBranch?.name || "Campus",
          reason: body.branchTransferReason || "Branch transfer recorded",
          createdAt: new Date().toISOString(),
          actorName: store.currentUser?.fullName || "Grace Wanjiru",
        },
        ...(student.lifecycleEvents || []),
      ];
    }

    Object.assign(student, {
      ...body,
      firstName,
      middleName,
      lastName,
      fullName,
      ...(nextBranch ? { branchName: nextBranch.name } : {}),
    });

    const borrower = store.borrowers.STUDENT.find((b) => b.id === student.id);
    if (borrower) {
      borrower.name = fullName;
      borrower.branchId = student.branchId;
    }

    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  setStudentPlacement(studentId, { academicYearId, streamId } = {}) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");
    const details = findAcademicPlacementDetails(store, {
      academicYearId,
      streamId,
    });
    if (!details) throw new Error("Invalid academic year or stream.");

    const prev = student.placement;
    student.placements = (student.placements || []).map((p) => ({
      ...p,
      status: "COMPLETED",
    }));
    const newPlacement = {
      enrollmentId: `dev-enr-${Date.now()}`,
      ...details,
      status: "ACTIVE",
      enrolledAt: isoDaysFromToday(0),
    };
    student.placement = newPlacement;
    student.placements.unshift(newPlacement);
    student.lifecycleEvents = [
      {
        id: `dev-le-${Date.now()}`,
        eventType:
          prev?.academicYearId && prev.academicYearId !== details.academicYearId
            ? "PROMOTION"
            : "CLASS_TRANSFER",
        fromAcademicYear: prev?.academicYear,
        toAcademicYear: details.academicYear,
        fromClassName: prev?.className,
        fromStreamName: prev?.streamName,
        toClassName: details.className,
        toStreamName: details.streamName,
        reason: "Class placement updated",
        createdAt: new Date().toISOString(),
        actorName: store.currentUser?.fullName || "Grace Wanjiru",
      },
      ...(student.lifecycleEvents || []),
    ];

    const borrower = store.borrowers.STUDENT.find((b) => b.id === student.id);
    if (borrower) {
      borrower.subtitle = `${details.className} · ${details.streamName}`;
    }

    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  promoteStudents(studentIds = [], placement = {}) {
    const store = readStore();
    const details = findAcademicPlacementDetails(store, placement);
    if (!details) throw new Error("Select a valid target year and stream.");

    let promoted = 0;
    studentIds.forEach((id) => {
      const student = store.students.find((s) => s.id === id);
      if (!student) return;
      const prev = student.placement;
      student.placements = (student.placements || []).map((p) => ({
        ...p,
        status: "COMPLETED",
      }));
      const nextPlacement = {
        enrollmentId: `dev-enr-${Date.now()}-${promoted}`,
        ...details,
        status: "ACTIVE",
        enrolledAt: isoDaysFromToday(0),
      };
      student.placement = nextPlacement;
      student.placements.unshift(nextPlacement);
      student.lifecycleEvents = [
        {
          id: `dev-le-${Date.now()}-${promoted}`,
          eventType: "PROMOTION",
          fromAcademicYear: prev?.academicYear,
          toAcademicYear: details.academicYear,
          fromClassName: prev?.className,
          fromStreamName: prev?.streamName,
          toClassName: details.className,
          toStreamName: details.streamName,
          reason: `Promoted to ${details.className} · ${details.streamName}`,
          createdAt: new Date().toISOString(),
          actorName: store.currentUser?.fullName || "Grace Wanjiru",
        },
        ...(student.lifecycleEvents || []),
      ];
      promoted += 1;
    });

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "Student",
      entityId: "bulk-promotion",
      activity: {
        category: "students",
        categoryLabel: "Students",
        title: "Bulk student promotion completed",
        description: `${promoted} student(s) moved to ${details.className} · ${details.streamName}`,
        href: "/students",
      },
    });
    saveStore(store);
    return { success: true, data: { promoted } };
  },

  setStudentLifecycle(studentId, status, reason = "") {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");
    student.lifecycleStatus = status;
    student.lifecycleEvents = [
      {
        id: `dev-le-${Date.now()}`,
        eventType: status,
        reason: reason || `Lifecycle changed to ${status}`,
        createdAt: new Date().toISOString(),
        actorName: store.currentUser?.fullName || "Grace Wanjiru",
      },
      ...(student.lifecycleEvents || []),
    ];
    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  setStudentActive(studentId, isActive) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");
    student.isActive = Boolean(isActive);
    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  setStudentSuspension(studentId, isSuspended, reason) {
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student record not found.");
    student.isSuspended = Boolean(isSuspended);
    student.suspensionReason = isSuspended ? reason || "Suspended" : null;
    student.lifecycleEvents = [
      {
        id: `dev-le-${Date.now()}`,
        eventType: isSuspended ? "SUSPENDED" : "REINSTATED",
        reason:
          reason || (isSuspended ? "Student suspended" : "Suspension lifted"),
        createdAt: new Date().toISOString(),
        actorName: store.currentUser?.fullName || "Grace Wanjiru",
      },
      ...(student.lifecycleEvents || []),
    ];
    saveStore(store);
    return { success: true, data: decorateStudent(store, student) };
  },

  listTransportAssignments({
    page = 1,
    pageSize = 10,
    search = "",
    routeName = "",
    shift = "",
  } = {}) {
    const store = readStore();
    const { routes, shifts } = decorateTransportResources(store);
    const q = search?.trim().toLowerCase() || "";

    const decorated = store.transportAssignments
      .map((item) => {
        const student = store.students.find((s) => s.id === item.studentId);
        const route = routes.find((r) => r.id === item.routeId);
        if (!student || !route) return null;
        return {
          ...item,
          studentName: student.fullName,
          admissionNo: student.admissionNo,
          className: student.placement?.className || "",
          streamName: student.placement?.streamName || "",
          routeName: route.name,
          shift: route.shiftName,
          shiftName: route.shiftName,
          vehicleId: route.vehicleId,
          vehicleRegistration: route.vehicleRegistration,
          isSuspended: student.isSuspended || item.status === "SUSPENDED",
        };
      })
      .filter(Boolean);

    const summary = {
      assignments: decorated.length,
      active: decorated.filter((a) => a.status === "ACTIVE").length,
      routes: routes.filter((r) => r.isActive).length,
      suspended: decorated.filter((a) => a.status === "SUSPENDED").length,
    };

    const filtered = decorated.filter((item) => {
      if (routeName && item.routeName !== routeName) return false;
      if (shift && item.shift !== shift) return false;
      if (q) {
        const hay = [
          item.studentName,
          item.admissionNo,
          item.routeName,
          item.pickupLocation,
          item.dropoffLocation,
          item.vehicleRegistration,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const size = Math.max(1, Number(pageSize) || 10);
    const currentPage = Math.max(1, Number(page) || 1);
    const pageCount = Math.max(1, Math.ceil(total / size));
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: {
        items: filtered.slice(start, start + size),
        total,
        page: currentPage,
        pageSize: size,
        pageCount,
        routes: [...new Set(routes.map((r) => r.name))],
        shifts: [...new Set(shifts.map((s) => s.name))],
        summary,
      },
    };
  },

  assignStudentTransport({
    studentId,
    routeId,
    pickupLocation = "",
    dropoffLocation = "",
    status = "ACTIVE",
  } = {}) {
    const store = readStore();
    const existing = store.transportAssignments.find(
      (a) => a.studentId === studentId,
    );
    if (existing) {
      Object.assign(existing, {
        routeId: routeId ?? existing.routeId,
        pickupLocation,
        dropoffLocation,
        status,
      });
      saveStore(store);
      return { success: true, data: existing };
    }

    const created = {
      id: `dev-ta-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      studentId,
      routeId,
      pickupLocation,
      dropoffLocation,
      status,
    };
    store.transportAssignments.unshift(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "TransportAssignment",
      entityId: created.id,
      activity: {
        category: "students",
        categoryLabel: "Transport",
        title: "Student transport assigned",
        description: `Pickup: ${pickupLocation || "Campus route"}`,
        href: "/students/transport",
      },
    });
    saveStore(store);
    return { success: true, data: created };
  },

  getTransportResources() {
    const store = readStore();
    return { success: true, data: decorateTransportResources(store) };
  },

  createTransportResource(resource, body = {}) {
    const store = readStore();
    if (!["drivers", "vehicles", "shifts", "routes"].includes(resource)) {
      throw new Error(`Unsupported transport resource: ${resource}`);
    }
    const created = {
      id: `dev-${resource.slice(0, 3)}-${Date.now()}`,
      schoolId: DEV_MOCK_SCHOOL_ID,
      isActive: true,
      ...body,
    };
    store[resource].unshift(created);
    saveStore(store);
    return { success: true, data: created };
  },

  updateTransportResource(resource, resourceId, body = {}) {
    const store = readStore();
    if (!["drivers", "vehicles", "shifts", "routes"].includes(resource)) {
      throw new Error(`Unsupported transport resource: ${resource}`);
    }
    const item = store[resource].find((r) => r.id === resourceId);
    if (!item) throw new Error("Transport resource not found.");
    Object.assign(item, body);
    saveStore(store);
    return { success: true, data: item };
  },
};
