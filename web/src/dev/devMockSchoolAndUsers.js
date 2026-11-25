// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Mock handlers for Schools, Branches, Users, Parents, and Auth/Impersonation.

import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";
import {
  BRANCH_MAIN_ID,
  BRANCH_WEST_ID,
  DEV_MOCK_USER,
  computeLibrarySummaryData,
  isoDaysFromToday,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

function findSchool(store, schoolId) {
  if (!schoolId) return store.school;
  return (
    store.schools.find(
      (item) => item.id === schoolId || item.schoolSlug === schoolId,
    ) || store.school
  );
}

function syncPrimarySchool(store, updatedSchool) {
  if (updatedSchool.id === DEV_MOCK_SCHOOL_ID) {
    store.school = updatedSchool;
    store.branches = updatedSchool.branches || store.branches;
  }
}

function decorateParent(store, parent) {
  const linkedStudents = (parent.studentIds || [])
    .map((sid) => store.students.find((s) => s.id === sid))
    .filter(Boolean)
    .map((s) => ({
      id: s.id,
      name: s.fullName,
      fullName: s.fullName,
      admissionNo: s.admissionNo,
      isSuspended: Boolean(s.isSuspended),
    }));

  const user = parent.userId
    ? store.users.find((u) => u.id === parent.userId)
    : null;

  return {
    ...parent,
    hasAccount: Boolean(parent.userId),
    accountActive: user ? Boolean(user.isActive) : Boolean(parent.accountActive),
    username: user?.username || parent.username || null,
    linkedStudents,
  };
}

export const devMockSchoolApi = {
  listSchools({
    page = 1,
    pageSize = 10,
    search = "",
    schoolType = "all",
    ownershipType = "all",
    sort = "asc",
    isActive,
  } = {}) {
    const store = readStore();
    const q = search?.trim().toLowerCase() || "";

    const filtered = store.schools
      .filter((school) => {
        if (typeof isActive === "boolean" && Boolean(school.isActive) !== isActive) {
          return false;
        }
        if (schoolType && schoolType !== "all" && school.schoolType !== schoolType) {
          return false;
        }
        if (ownershipType && ownershipType !== "all") {
          const hasOwnership = (school.ownerships || []).some(
            (o) =>
              String(o.ownershipType || "").toLowerCase() ===
              ownershipType.toLowerCase(),
          );
          if (!hasOwnership) return false;
        }
        if (q) {
          const hay = [
            school.schoolName,
            school.name,
            school.schoolCode,
            school.county,
            school.schoolEmail,
            school.primaryAdmin?.name,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = String(a.schoolName || "").localeCompare(
          String(b.schoolName || ""),
        );
        return sort === "desc" ? -cmp : cmp;
      });

    const total = filtered.length;
    const size = Math.max(1, Number(pageSize) || 10);
    const currentPage = Math.max(1, Number(page) || 1);
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: {
        schools: filtered.slice(start, start + size),
        total,
        page: currentPage,
        pageSize: size,
        totalPages: Math.max(1, Math.ceil(total / size)),
        summary: {
          registeredSchools: store.schools.length,
          multiBranchSchools: store.schools.filter(
            (s) => s.schoolType === "multi-branch",
          ).length,
        },
      },
    };
  },

  listBranches(schoolId) {
    const store = readStore();
    const school = findSchool(store, schoolId);
    return school?.branches || store.branches;
  },

  getSchool(schoolId) {
    const store = readStore();
    return findSchool(store, schoolId);
  },

  updateSchool(schoolId, body = {}) {
    const store = readStore();
    const school = findSchool(store, schoolId);
    const idx = store.schools.findIndex((s) => s.id === school.id);
    const updated = {
      ...school,
      ...body,
      ...(body.schoolName ? { name: body.schoolName } : {}),
      ...(body.schoolLocation
        ? {
            schoolLocation: {
              ...school.schoolLocation,
              ...body.schoolLocation,
            },
          }
        : {}),
    };
    if (idx >= 0) store.schools[idx] = updated;
    syncPrimarySchool(store, updated);

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "School",
      entityId: updated.id,
      activity: {
        category: "settings",
        categoryLabel: "Settings",
        title: "School profile updated",
        description: `${updated.schoolName} profile settings saved`,
        href: "/school/view",
      },
    });
    saveStore(store);
    return updated;
  },

  addSchoolBranch(schoolId, branch = {}, documents = {}) {
    const store = readStore();
    const school = findSchool(store, schoolId);
    const uploadedDocs = Object.entries(documents || {})
      .filter(([, file]) => Boolean(file))
      .map(([documentType, file]) => ({
        id: `dev-bdoc-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        documentType,
        originalName: file.name || `${documentType}.pdf`,
        uploadedAt: new Date().toISOString(),
      }));

    const newBranch = {
      id: `dev-branch-${Date.now()}`,
      schoolId: school.id,
      name: branch.name || "New Campus",
      county: branch.county || "Nairobi",
      subCounty: branch.subCounty || "",
      ward: branch.ward || "",
      area: branch.area || "",
      nearestLandmark: branch.nearestLandmark || "",
      latitude: branch.latitude ?? null,
      longitude: branch.longitude ?? null,
      branchAdminName: branch.branchAdminName || "",
      branchAdminTitle: branch.branchAdminTitle || "HEAD_TEACHER",
      branchAdminEmail: branch.branchAdminEmail || "",
      branchAdminMobile: branch.branchAdminMobile || "",
      branchAdminAlternativeMobile: branch.branchAdminAlternativeMobile || "",
      documents: uploadedDocs,
    };

    const nextBranches = [...(school.branches || []), newBranch];
    const updatedSchool = {
      ...school,
      schoolType: "multi-branch",
      branches: nextBranches,
    };
    const idx = store.schools.findIndex((s) => s.id === school.id);
    if (idx >= 0) store.schools[idx] = updatedSchool;
    syncPrimarySchool(store, updatedSchool);

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "Branch",
      entityId: newBranch.id,
      activity: {
        category: "settings",
        categoryLabel: "Settings",
        title: "Campus branch added",
        description: `${newBranch.name} · ${newBranch.county}`,
        href: "/school/view",
      },
    });
    saveStore(store);
    return { branch: newBranch, school: updatedSchool };
  },

  uploadSchoolLogo(schoolId, file) {
    const store = readStore();
    const school = findSchool(store, schoolId);
    const label = String(school.schoolName || "SMIS")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="28" fill="#174c38"/><text x="80" y="96" font-family="system-ui,sans-serif" font-size="52" font-weight="700" fill="#a8e6c1" text-anchor="middle">${label}</text></svg>`;
    const logoUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    const updated = {
      ...school,
      logoUrl,
      logoFileName: file?.name || "school-logo.svg",
    };
    const idx = store.schools.findIndex((s) => s.id === school.id);
    if (idx >= 0) store.schools[idx] = updated;
    syncPrimarySchool(store, updated);
    saveStore(store);
    return updated;
  },

  removeSchoolLogo(schoolId) {
    const store = readStore();
    const school = findSchool(store, schoolId);
    const updated = { ...school, logoUrl: null };
    const idx = store.schools.findIndex((s) => s.id === school.id);
    if (idx >= 0) store.schools[idx] = updated;
    syncPrimarySchool(store, updated);
    saveStore(store);
    return updated;
  },

  getOverview({ branchId = "all" } = {}) {
    const store = readStore();
    const libraryStats = computeLibrarySummaryData(store, branchId);
    const isMain = branchId === BRANCH_MAIN_ID;
    const isWest = branchId === BRANCH_WEST_ID;

    const scopedStudents = store.students.filter((s) =>
      branchId && branchId !== "all" ? s.branchId === branchId : true,
    );
    const scopedTeachers = store.users.filter(
      (u) =>
        u.role === "TEACHER" &&
        (branchId && branchId !== "all" ? u.branchId === branchId : true),
    );
    const scopedStaff = store.users.filter(
      (u) =>
        ["STAFF", "BRANCH_ADMIN"].includes(u.role) &&
        (branchId && branchId !== "all" ? u.branchId === branchId : true),
    );

    const pendingApps = store.applications.filter((a) =>
      ["SUBMITTED", "RESUBMITTED", "UNDER_REVIEW"].includes(a.status),
    ).length;

    const totalOutstandingInvoices = store.invoices.reduce(
      (sum, inv) => sum + Number(inv.balance || 0),
      0,
    );
    const totalCollectedPayments = store.payments.reduce(
      (sum, pay) => sum + Number(pay.amount || 0),
      0,
    );
    const pendingInvCount = store.invoices.filter(
      (inv) => Number(inv.balance || 0) > 0,
    ).length;
    const today = isoDaysFromToday(0);
    const overdueInvCount = store.invoices.filter(
      (inv) => Number(inv.balance || 0) > 0 && String(inv.dueDate) < today,
    ).length;

    const totalStudents = Math.max(
      isMain ? 812 : isWest ? 436 : 1248,
      scopedStudents.length,
    );
    const activeStudents = Math.max(
      isMain ? 790 : isWest ? 420 : 1210,
      scopedStudents.filter((s) => s.isActive && s.lifecycleStatus === "ACTIVE")
        .length,
    );
    const totalTeachers = Math.max(
      isMain ? 44 : isWest ? 24 : 68,
      scopedTeachers.length,
    );
    const activeTeachers = Math.max(
      isMain ? 42 : isWest ? 22 : 64,
      scopedTeachers.filter((t) => t.isActive).length,
    );
    const totalStaff = Math.max(
      isMain ? 17 : isWest ? 9 : 26,
      scopedStaff.length,
    );
    const outstandingAmount = isMain
      ? 318400
      : isWest
        ? 166800
        : Math.max(485200, totalOutstandingInvoices);

    return {
      ...store.school,
      summary: {
        totalStudents,
        activeStudents,
        totalTeachers,
        activeTeachers,
        totalStaff,
        activeUsers: activeTeachers + totalStaff + 14,
        pendingAdmissions: Math.max(19, pendingApps),
        totalAdmissions: Math.max(142, store.applications.length),
        branchCount: store.branches.length,
        library: {
          totalTitles: libraryStats.totalTitles,
          totalCopies: libraryStats.totalCopies,
          availableCopies: libraryStats.availableCopies,
          booksIssued: libraryStats.activeLoans,
          overdueReturns: libraryStats.overdueLoans,
        },
        pendingFeePayments: {
          pendingCount: isMain ? 29 : isWest ? 18 : Math.max(47, pendingInvCount),
          overdueCount: isMain ? 11 : isWest ? 7 : Math.max(18, overdueInvCount),
          outstandingAmount,
          collectedAmount: isMain
            ? 4410000
            : isWest
              ? 2430000
              : Math.max(6840000, totalCollectedPayments),
          trend: {
            direction: "down",
            tone: "positive",
            percentChange: -12.5,
            periodLabel: "from last month",
          },
        },
        trends: {
          totalStudents: {
            direction: "up",
            tone: "positive",
            percentChange: 4.2,
            periodLabel: "from last month",
          },
          activeTeachers: {
            direction: "up",
            tone: "positive",
            percentChange: null,
            delta: isWest ? 1 : 3,
            newLabel: "added this month",
          },
          pendingFeePayments: {
            direction: "down",
            tone: "positive",
            percentChange: -12.5,
            periodLabel: "from last month",
          },
          pendingAdmissions: {
            direction: "down",
            tone: "positive",
            percentChange: -21,
            periodLabel: "from last month",
          },
          library: {
            direction: "up",
            tone: "positive",
            percentChange: 6.4,
            periodLabel: "from last month",
          },
        },
      },
    };
  },

  getEvents({ date, fromDate, toDate, limit = 20 } = {}) {
    const store = readStore();
    const todayIso = isoDaysFromToday(0);
    const effectiveFrom = date || fromDate || todayIso;
    const effectiveTo = date || toDate || null;

    const termEvents = (store.terms || []).flatMap((term) => {
      const items = [];
      if (term.startDate) {
        items.push({
          id: `dev-term-start-${term.id}`,
          category: "ACADEMIC",
          categoryLabel: "Academic date",
          title: `${term.name} opens`,
          subtitle: term.academicYearName || "Academic calendar",
          date: term.startDate,
        });
      }
      if (term.endDate) {
        items.push({
          id: `dev-term-end-${term.id}`,
          category: "ACADEMIC",
          categoryLabel: "Academic date",
          title: `${term.name} closes`,
          subtitle: term.academicYearName || "Academic calendar",
          date: term.endDate,
        });
      }
      if (term.startDate && term.endDate) {
        const start = new Date(`${term.startDate}T00:00:00.000Z`);
        const end = new Date(`${term.endDate}T00:00:00.000Z`);
        const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
        if (days >= 45) {
          const mid = new Date(start.getTime() + Math.floor(days / 2) * 86_400_000);
          mid.setUTCDate(mid.getUTCDate() + (4 - mid.getUTCDay()));
          const breakStart = mid.toISOString().slice(0, 10);
          mid.setUTCDate(mid.getUTCDate() + 1);
          const breakEnd = mid.toISOString().slice(0, 10);
          items.push({
            id: `dev-midbreak-${term.id}`,
            category: "HOLIDAY",
            categoryLabel: "Mid-term break",
            title: `${term.name} Mid-Term Break`,
            subtitle: `${term.academicYearName || "Academic year"} · School closed`,
            date: breakStart,
            endDate: breakEnd,
          });
        }
      }
      return items;
    });

    const horizonEnd = effectiveTo || `${Number(effectiveFrom.slice(0, 4)) + 1}-12-31`;
    const startYear = Number(effectiveFrom.slice(0, 4)) || 2026;
    const endYear = Math.min(startYear + 2, Number(horizonEnd.slice(0, 4)) || startYear);
    const holidayEvents = [];
    for (let yr = startYear; yr <= endYear; yr += 1) {
      holidayEvents.push(
        {
          id: `dev-hol-ny-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "New Year's Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-01-01`,
        },
        {
          id: `dev-hol-labour-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Labour Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-05-01`,
        },
        {
          id: `dev-hol-madaraka-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Madaraka Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-06-01`,
        },
        {
          id: `dev-hol-mazingira-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Mazingira Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-10-10`,
        },
        {
          id: `dev-hol-mashujaa-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Mashujaa Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-10-20`,
        },
        {
          id: `dev-hol-founders-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "School holiday",
          title: "Founders & Thanksgiving Holiday",
          subtitle: "School calendar holiday · No classes",
          date: `${yr}-11-06`,
        },
        {
          id: `dev-hol-term3-break-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Term holiday",
          title: "December School Holiday Begins",
          subtitle: "End-of-year vacation · Campuses closed",
          date: `${yr}-11-28`,
          endDate: `${yr}-11-30`,
        },
        {
          id: `dev-hol-jamhuri-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Jamhuri Day",
          subtitle: "National public holiday · School closed",
          date: `${yr}-12-12`,
        },
        {
          id: `dev-hol-xmas-${yr}`,
          category: "HOLIDAY",
          categoryLabel: "Public holiday",
          title: "Christmas & Boxing Day Break",
          subtitle: "National public holiday · School closed",
          date: `${yr}-12-25`,
          endDate: `${yr}-12-26`,
        },
      );
    }

    const baseEvents = [
      {
        id: "dev-evt-1",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "End-Term Mathematics Assessment · MAT",
        subtitle: "Term 3 · Max score 100 · Grade 8",
        date: isoDaysFromToday(0),
      },
      {
        id: "dev-evt-2",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "Grade 6 & 9 Portfolio Moderation",
        subtitle: "Academic Office · 08:30 EAT",
        date: isoDaysFromToday(1),
      },
      {
        id: "dev-evt-3",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Integrated Science Lab Practical",
        subtitle: "Term 3 · Grade 7 · Science Block",
        date: isoDaysFromToday(3),
      },
      {
        id: "dev-evt-4",
        category: "ACADEMIC",
        categoryLabel: "Academic clinic",
        title: "Parents & Teachers Progress Review",
        subtitle: "All campuses · 09:00 – 15:00",
        date: isoDaysFromToday(6),
      },
      {
        id: "dev-evt-5",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Kiswahili Insha & Fasihi Paper",
        subtitle: "Term 3 · KIS · Max score 80",
        date: isoDaysFromToday(11),
      },
      {
        id: "dev-evt-6",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "Science & Robotics Innovation Fair",
        subtitle: "Acacia Hall · Open exhibition",
        date: isoDaysFromToday(16),
      },
      {
        id: "dev-evt-nov-exam-1",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "End-Term English Composition & Grammar",
        subtitle: "Term 3 · ENG · 08:30 EAT",
        date: "2026-11-16",
      },
      {
        id: "dev-evt-nov-exam-2",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "End-Term Mathematics Paper 1 & 2",
        subtitle: "Term 3 · MAT · Main Examination Hall",
        date: "2026-11-18",
      },
      {
        id: "dev-evt-nov-exam-3",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Social Studies & Religious Education",
        subtitle: "Term 3 · SST · Grades 4–9",
        date: "2026-11-20",
      },
      {
        id: "dev-evt-nov-acad-1",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "Prize Giving & Graduation Rehearsal",
        subtitle: "Main Assembly Hall · 10:00 EAT",
        date: "2026-11-24",
      },
      {
        id: "dev-evt-nov-acad-2",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "Annual Prize Giving & Report Release",
        subtitle: "All campuses · Parents invited",
        date: "2026-11-26",
      },
      {
        id: "dev-evt-dec-acad-1",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "2027 Curriculum Planning & Booklist Publish",
        subtitle: "Heads of Department · Administration",
        date: "2026-12-04",
      },
      {
        id: "dev-evt-dec-exam-1",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Remedial & Scholarship Placement Test",
        subtitle: "Admissions Board · 09:00 EAT",
        date: "2026-12-09",
      },
      ...termEvents,
      ...holidayEvents,
    ];

    // Deduplicate by id while preserving order
    const seenIds = new Set();
    const uniqueEvents = baseEvents.filter((item) => {
      if (!item?.id || seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });

    const filtered = uniqueEvents
      .filter((item) => {
        if (!item?.date) return false;
        const itemEnd =
          item.endDate && item.endDate >= item.date ? item.endDate : item.date;
        if (date) return item.date <= date && itemEnd >= date;
        if (itemEnd < effectiveFrom) return false;
        if (effectiveTo && item.date > effectiveTo) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    const counts = filtered.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.category === "EXAM") acc.exams += 1;
        else acc.activities += 1;
        return acc;
      },
      { total: 0, exams: 0, activities: 0 },
    );
    const categoryCounts = filtered.reduce(
      (acc, item) => {
        if (item.category === "EXAM") acc.exams += 1;
        else if (item.category === "HOLIDAY") acc.holidays += 1;
        else acc.academic += 1;
        return acc;
      },
      { academic: 0, holidays: 0, exams: 0 },
    );

    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 20));
    return {
      date: date || null,
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      counts,
      categoryCounts,
      events: filtered.slice(0, safeLimit),
    };
  },
};

export const devMockUserApi = {
  listUsers({
    schoolId,
    branchId,
    role,
    relation,
    isActive = "all",
    search = "",
    page = 1,
    pageSize = 25,
  } = {}) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    const q = search?.trim().toLowerCase() || "";

    const filtered = store.users.filter((user) => {
      if (user.schoolId !== targetSchoolId) return false;
      if (branchId && branchId !== "all") {
        if (branchId === "unassigned") {
          if (user.branchId) return false;
        } else if (user.branchId !== branchId) {
          return false;
        }
      }
      if (role && role !== "all" && user.role !== role) return false;
      if (relation && user.profile?.relation !== relation) return false;
      if (isActive === "true" && !user.isActive) return false;
      if (isActive === "false" && user.isActive) return false;
      if (q) {
        const hay = [
          user.fullName,
          user.username,
          user.email,
          user.phone,
          user.role,
          user.branchName,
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
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: {
        users: filtered.slice(start, start + size),
        total,
        page: currentPage,
        pageSize: size,
        totalPages: Math.max(1, Math.ceil(total / size)),
      },
    };
  },

  getUserDetails(userId) {
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("User account not found.");
    return { success: true, data: user };
  },

  createUser(role, body = {}) {
    const store = readStore();
    const branch = store.branches.find((b) => b.id === body.branchId);
    const fullName =
      body.fullName?.trim() ||
      [body.firstName, body.middleName, body.lastName].filter(Boolean).join(" ") ||
      body.username ||
      "New User";
    const id = `dev-user-${Date.now()}`;
    const newUser = {
      id,
      username:
        body.username ||
        fullName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, ""),
      fullName,
      firstName: body.firstName || fullName.split(" ")[0],
      middleName: body.middleName || "",
      lastName: body.lastName || fullName.split(" ").slice(1).join(" "),
      email: body.email || "",
      phone: body.phone || "",
      role,
      branchAdminTitle:
        role === "BRANCH_ADMIN" ? body.branchAdminTitle || "HEAD_TEACHER" : undefined,
      profileType: "EMPLOYEE",
      schoolId: body.schoolId || DEV_MOCK_SCHOOL_ID,
      branchId: body.branchId || null,
      branchName: branch?.name || (body.branchId ? "Branch" : "All Branches"),
      modulePermissions: body.modulePermissions || [],
      authProvider: "PASSWORD",
      mustChangePassword: true,
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      profile: {
        firstName: body.firstName || fullName.split(" ")[0],
        middleName: body.middleName || "",
        lastName: body.lastName || fullName.split(" ").slice(1).join(" "),
        employeeNo: body.employeeNo || `EMP-${String(Date.now()).slice(-4)}`,
        department: body.department || "",
        jobTitle: body.jobTitle || "",
        phone: body.phone || "",
        hireDate: body.hireDate || isoDaysFromToday(0),
      },
    };
    store.users.unshift(newUser);
    if (role === "TEACHER" || role === "STAFF") {
      const borrowerPool = store.borrowers[role];
      if (borrowerPool) {
        borrowerPool.unshift({
          id,
          type: role,
          name: fullName,
          identifier: newUser.profile.employeeNo,
          subtitle: body.department || role,
          branchId: newUser.branchId || BRANCH_MAIN_ID,
        });
      }
    }

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "User",
      entityId: id,
      activity: {
        category: "security",
        categoryLabel: "Users",
        title: `${role} account created`,
        description: `${fullName} · ${newUser.email || newUser.username}`,
        href: `/users/${id}`,
      },
    });
    saveStore(store);
    return { success: true, data: { user: newUser } };
  },

  createStudent(body = {}) {
    const store = readStore();
    const fullName =
      body.fullName?.trim() ||
      [body.firstName, body.middleName, body.lastName].filter(Boolean).join(" ") ||
      "New Student";
    const id = `dev-user-stu-${Date.now()}`;
    const branch = store.branches.find((b) => b.id === body.branchId);
    const newUser = {
      id,
      username:
        body.username ||
        fullName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, ""),
      fullName,
      firstName: body.firstName || fullName.split(" ")[0],
      middleName: body.middleName || "",
      lastName: body.lastName || fullName.split(" ").slice(1).join(" "),
      email: body.email || "",
      phone: body.phone || "",
      role: "STUDENT",
      profileType: "STUDENT",
      schoolId: body.schoolId || DEV_MOCK_SCHOOL_ID,
      branchId: body.branchId || BRANCH_MAIN_ID,
      branchName: branch?.name || "Main Campus · Karen",
      authProvider: "PASSWORD",
      mustChangePassword: true,
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      profile: {
        firstName: body.firstName || fullName.split(" ")[0],
        middleName: body.middleName || "",
        lastName: body.lastName || fullName.split(" ").slice(1).join(" "),
        admissionNo: body.admissionNo || `ADM-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
        dateOfBirth: body.dateOfBirth || null,
        gender: body.gender || "MALE",
        admissionDate: body.admissionDate || isoDaysFromToday(0),
      },
    };
    store.users.unshift(newUser);
    saveStore(store);
    return { success: true, data: { user: newUser } };
  },

  createParent(body = {}) {
    const store = readStore();
    const id = `dev-par-${Date.now()}`;
    const fullName = [body.firstName, body.middleName, body.lastName]
      .filter(Boolean)
      .join(" ");
    const hasLogin = Boolean(body.username || body.createLoginAccount || body.password);
    let userId = null;

    if (hasLogin) {
      userId = `dev-user-par-${Date.now()}`;
      const branch = store.branches.find((b) => b.id === body.branchId);
      store.users.unshift({
        id: userId,
        username: body.username || fullName.toLowerCase().replace(/[^a-z0-9]+/g, "."),
        fullName,
        firstName: body.firstName || "",
        middleName: body.middleName || "",
        lastName: body.lastName || "",
        email: body.email || "",
        phone: body.phone || "",
        role: "PARENT",
        profileType: "PARENT",
        schoolId: body.schoolId || DEV_MOCK_SCHOOL_ID,
        branchId: body.branchId || null,
        branchName: branch?.name || "All Branches",
        authProvider: "PASSWORD",
        mustChangePassword: true,
        isActive: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        profile: {
          firstName: body.firstName || "",
          middleName: body.middleName || "",
          lastName: body.lastName || "",
          relation: body.relation || "GUARDIAN",
          phone: body.phone || "",
        },
      });
    }

    const parent = {
      id,
      schoolId: body.schoolId || DEV_MOCK_SCHOOL_ID,
      firstName: body.firstName || "",
      middleName: body.middleName || "",
      lastName: body.lastName || "",
      fullName,
      email: body.email || "",
      phone: body.phone || "",
      relation: body.relation || "GUARDIAN",
      branchId: body.branchId || null,
      userId,
      username: body.username || null,
      accountActive: Boolean(userId),
      hasAccount: Boolean(userId),
      nationalIdNumber: body.nationalIdNumber || "",
      passportNumber: body.passportNumber || "",
      createdAt: new Date().toISOString(),
      studentIds: Array.isArray(body.studentIds) ? body.studentIds : [],
    };
    store.parents.unshift(parent);

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "Parent",
      entityId: id,
      activity: {
        category: "students",
        categoryLabel: "Parents",
        title: "Guardian record added",
        description: `${fullName} · ${parent.relation}`,
        href: `/parents/${id}`,
      },
    });
    saveStore(store);
    return { success: true, data: decorateParent(store, parent) };
  },

  listParents({
    schoolId,
    search = "",
    relation,
    isActive = "all",
    branchId,
    page = 1,
    pageSize = 25,
  } = {}) {
    const store = readStore();
    const targetSchoolId = schoolId || DEV_MOCK_SCHOOL_ID;
    const q = search?.trim().toLowerCase() || "";

    const filtered = store.parents
      .filter((p) => p.schoolId === targetSchoolId)
      .map((p) => decorateParent(store, p))
      .filter((parent) => {
        if (relation && parent.relation !== relation) return false;
        if (branchId && branchId !== "all" && parent.branchId !== branchId) {
          return false;
        }
        if (isActive === "none" && parent.userId) return false;
        if (isActive === "true" && (!parent.userId || !parent.accountActive)) {
          return false;
        }
        if (isActive === "false" && (!parent.userId || parent.accountActive)) {
          return false;
        }
        if (q) {
          const hay = [
            parent.fullName,
            parent.email,
            parent.phone,
            parent.username,
            parent.nationalIdNumber,
            ...parent.linkedStudents.map((s) => `${s.fullName} ${s.admissionNo}`),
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
    const start = (currentPage - 1) * size;

    return {
      success: true,
      data: {
        parents: filtered.slice(start, start + size),
        total,
        page: currentPage,
        pageSize: size,
        totalPages: Math.max(1, Math.ceil(total / size)),
      },
    };
  },

  getParent(parentId) {
    const store = readStore();
    const parent = store.parents.find((p) => p.id === parentId);
    if (!parent) throw new Error("Parent record not found.");
    return { success: true, data: decorateParent(store, parent) };
  },

  updateParent(parentId, body = {}) {
    const store = readStore();
    const parent = store.parents.find((p) => p.id === parentId);
    if (!parent) throw new Error("Parent record not found.");

    const firstName = body.firstName ?? parent.firstName;
    const middleName = body.middleName ?? parent.middleName;
    const lastName = body.lastName ?? parent.lastName;
    const fullName =
      [firstName, middleName, lastName].filter(Boolean).join(" ") ||
      parent.fullName;

    Object.assign(parent, {
      ...body,
      firstName,
      middleName,
      lastName,
      fullName,
      studentIds: Array.isArray(body.studentIds)
        ? body.studentIds
        : parent.studentIds,
    });

    if (parent.userId) {
      const user = store.users.find((u) => u.id === parent.userId);
      if (user) {
        user.fullName = fullName;
        user.firstName = firstName;
        user.middleName = middleName;
        user.lastName = lastName;
        if (body.email !== undefined) user.email = body.email;
        if (body.phone !== undefined) user.phone = body.phone;
        if (body.branchId !== undefined) user.branchId = body.branchId;
        if (user.profile) {
          user.profile.firstName = firstName;
          user.profile.middleName = middleName;
          user.profile.lastName = lastName;
          if (body.relation !== undefined) user.profile.relation = body.relation;
          if (body.phone !== undefined) user.profile.phone = body.phone;
        }
      }
    }

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "Parent",
      entityId: parent.id,
      activity: {
        category: "students",
        categoryLabel: "Parents",
        title: "Guardian record updated",
        description: `${parent.fullName} · ${parent.relation}`,
        href: `/parents/${parent.id}`,
      },
    });
    saveStore(store);
    return { success: true, data: decorateParent(store, parent) };
  },

  updateUser(userId, body = {}) {
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("User account not found.");

    const branch = body.branchId
      ? store.branches.find((b) => b.id === body.branchId)
      : null;

    const firstName = body.firstName ?? user.firstName;
    const middleName = body.middleName ?? user.middleName;
    const lastName = body.lastName ?? user.lastName;
    const fullName =
      body.fullName?.trim() ||
      [firstName, middleName, lastName].filter(Boolean).join(" ") ||
      user.fullName;

    Object.assign(user, {
      ...body,
      firstName,
      middleName,
      lastName,
      fullName,
      ...(body.branchId !== undefined
        ? { branchName: branch?.name || "All Branches" }
        : {}),
    });

    if (user.profile) {
      Object.assign(user.profile, {
        firstName,
        middleName,
        lastName,
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.department !== undefined ? { department: body.department } : {}),
        ...(body.jobTitle !== undefined ? { jobTitle: body.jobTitle } : {}),
      });
    }

    saveStore(store);
    return { success: true, data: { user } };
  },

  setUserActive(userId, isActive) {
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("User account not found.");
    user.isActive = Boolean(isActive);

    const linkedParent = store.parents.find((p) => p.userId === userId);
    if (linkedParent) {
      linkedParent.accountActive = Boolean(isActive);
    }

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "User",
      entityId: user.id,
      activity: {
        category: "security",
        categoryLabel: "Users",
        title: isActive ? "User account activated" : "User account deactivated",
        description: `${user.fullName} (${user.role})`,
        href: `/users/${user.id}`,
      },
    });
    saveStore(store);
    return { success: true, data: { user } };
  },
};

export const devMockAuthApi = {
  currentUser() {
    const store = readStore();
    return {
      success: true,
      data: { user: { ...store.currentUser, isDevMock: true } },
    };
  },

  updateMyProfile(values = {}) {
    const store = readStore();
    const current = { ...store.currentUser };
    const profileKey = current.teacher
      ? "teacher"
      : current.staff
        ? "staff"
        : current.student
          ? "student"
          : current.parent
            ? "parent"
            : "staff";

    const nextProfile = {
      ...(current[profileKey] || {}),
      ...(values.firstName !== undefined ? { firstName: values.firstName } : {}),
      ...(values.middleName !== undefined ? { middleName: values.middleName } : {}),
      ...(values.lastName !== undefined ? { lastName: values.lastName } : {}),
    };

    const fullName =
      [nextProfile.firstName, nextProfile.middleName, nextProfile.lastName]
        .filter(Boolean)
        .join(" ") || current.fullName;

    const updatedUser = {
      ...current,
      fullName,
      firstName: nextProfile.firstName || current.firstName,
      middleName: nextProfile.middleName ?? current.middleName,
      lastName: nextProfile.lastName || current.lastName,
      ...(values.phone !== undefined ? { phone: values.phone } : {}),
      [profileKey]: nextProfile,
      isDevMock: true,
    };

    store.currentUser = updatedUser;
    const directoryUser = store.users.find((u) => u.id === updatedUser.id);
    if (directoryUser) {
      Object.assign(directoryUser, {
        fullName: updatedUser.fullName,
        firstName: updatedUser.firstName,
        middleName: updatedUser.middleName,
        lastName: updatedUser.lastName,
        phone: updatedUser.phone,
      });
    }

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "UserProfile",
      entityId: updatedUser.id,
      activity: {
        category: "security",
        categoryLabel: "Profile",
        title: "Personal profile updated",
        description: updatedUser.fullName,
        href: "/profile",
      },
    });
    saveStore(store);
    return { success: true, data: { user: updatedUser } };
  },

  listImpersonationUsers(schoolId, branchId = "all", search = "") {
    const res = devMockUserApi.listUsers({
      schoolId: schoolId || DEV_MOCK_SCHOOL_ID,
      branchId,
      search,
      page: 1,
      pageSize: 100,
    });
    return { success: true, data: { users: res.data.users } };
  },

  impersonate(userId) {
    const store = readStore();
    const target = store.users.find((u) => u.id === userId);
    if (!target) throw new Error("Target user not found.");
    if (!store.impersonation?.actorUser) {
      store.impersonation = { actorUser: { ...store.currentUser } };
    }
    const actorId = store.impersonation.actorUser.id;
    const school = findSchool(store, target.schoolId);
    const linkedStudent =
      target.role === "STUDENT"
        ? store.students.find((s) => s.userId === target.id) || null
        : null;
    const linkedParent =
      target.role === "PARENT"
        ? store.parents.find((p) => p.userId === target.id) || null
        : null;
    const impersonatedUser = {
      ...target,
      ...(linkedStudent ? { student: linkedStudent } : {}),
      ...(linkedParent ? { parent: linkedParent } : {}),
      school: {
        id: school.id,
        name: school.schoolName,
        schoolName: school.schoolName,
        slug: school.schoolSlug,
      },
      isImpersonated: true,
      actorId,
      isDevMock: true,
    };
    store.currentUser = impersonatedUser;
    saveStore(store);
    return { success: true, data: { user: impersonatedUser, actorId } };
  },

  stopImpersonation() {
    const store = readStore();
    const restored = store.impersonation?.actorUser || { ...DEV_MOCK_USER };
    store.currentUser = { ...restored, isDevMock: true };
    store.impersonation = { actorUser: null };
    saveStore(store);
    return { success: true, data: { user: store.currentUser } };
  },
};
