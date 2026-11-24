import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";

const mockAuthState = {
  user: {
    id: "user-admin-1",
    role: "ADMIN",
    schoolId: "school-1",
    modulePermissions: ["COCURRICULAR"],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

const activitiesFixture = [
  {
    id: "act-1",
    name: "Robotics & Coding Club",
    type: "CLUB",
    status: "ACTIVE",
    description: "STEM builds and regional competitions.",
    maxMembers: 25,
    minClassLevelId: "cls-7",
    minClassLevelName: "Grade 7",
    terms: [{ termId: "term-3", termName: "Term 3", academicYearId: "ay-2026" }],
    staff: [{ id: "st-1", fullName: "Samuel Ochieng", role: "PATRON", jobTitle: "Teacher" }],
    activeMembersCount: 3,
    sessionsCount: 2,
    eventsCount: 1,
    canManage: true,
  },
  {
    id: "act-2",
    name: "Under-15 Football Team",
    type: "SPORT",
    status: "ACTIVE",
    description: "Inter-school football squad.",
    maxMembers: 22,
    minClassLevelId: null,
    minClassLevelName: null,
    terms: [{ termId: "term-3", termName: "Term 3", academicYearId: "ay-2026" }],
    staff: [{ id: "st-2", fullName: "Daniel Kipchoge", role: "COACH", jobTitle: "Teacher" }],
    activeMembersCount: 14,
    sessionsCount: 4,
    eventsCount: 2,
    canManage: true,
  },
];

const mockListActivities = vi.fn(async (params = {}) => {
  const q = (params.search || "").trim().toLowerCase();
  const items = activitiesFixture.filter((a) => {
    if (params.type && a.type !== params.type) return false;
    if (params.status && a.status !== params.status) return false;
    if (q && !`${a.name} ${a.description}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return { items, total: items.length, page: 1, pageSize: 100, pageCount: 1 };
});

const mockCreateActivity = vi.fn(async (body) => ({
  id: "act-new",
  ...body,
}));

const mockAddMember = vi.fn(async () => ({
  membership: { id: "mem-new", studentId: "stu-2", role: "MEMBER", status: "ACTIVE" },
  warnings: [
    {
      type: "SESSION_CLASH",
      studentId: "stu-2",
      date: "2026-11-28",
      message: "Achieng Otieno has an overlapping Music Choir session on 2026-11-28 (16:00–17:00).",
    },
  ],
}));

const mockRecordAttendance = vi.fn(async () => ({
  summary: { present: 2, absent: 0, excused: 0, total: 2, rate: 100 },
}));

vi.mock("../../../lib/cocurricularApi.js", () => ({
  getCocurricularMetadata: vi.fn(async () => ({
    academicYears: [{ id: "ay-2026", name: "2026" }],
    terms: [{ id: "term-3", name: "Term 3", academicYearId: "ay-2026", academicYearName: "2026" }],
    classes: [{ id: "cls-7", name: "Grade 7", streams: [{ id: "str-7e", name: "East" }] }],
    staffCandidates: [
      { id: "tch-1", kind: "TEACHER", teacherId: "tch-1", staffId: null, fullName: "Samuel Ochieng", subtitle: "Teacher" },
    ],
    students: [
      { id: "stu-1", fullName: "Kamau Wanjiku", admissionNo: "ADM-2026-0142", classLevelId: "cls-7", className: "Grade 7" },
      { id: "stu-2", fullName: "Achieng Otieno", admissionNo: "ADM-2026-0194", classLevelId: "cls-7", className: "Grade 7" },
    ],
  })),
  listActivities: (...args) => mockListActivities(...args),
  createActivity: (...args) => mockCreateActivity(...args),
  deleteActivity: vi.fn(async () => ({ deleted: true })),
  getPatronDashboard: vi.fn(async () => ({
    activities: [activitiesFixture[0]],
    upcomingSessions: [
      {
        id: "ses-1",
        activityId: "act-1",
        activityName: "Robotics & Coding Club",
        date: "2026-11-28",
        startTime: "16:00",
        endTime: "17:30",
        venue: "Computer Lab",
        hasAttendance: false,
      },
    ],
    upcomingEvents: [
      {
        id: "evt-1",
        activityId: "act-1",
        activityName: "Robotics & Coding Club",
        title: "County Robotics Exhibition",
        type: "COMPETITION",
        date: "2026-12-04",
        venue: "KICC Hall",
      },
    ],
    pendingAttendanceCount: 1,
  })),
  getCocurricularReports: vi.fn(async () => ({
    summary: {
      totalActivities: 2,
      activeActivities: 2,
      participatingStudents: 17,
      totalActiveStudents: 20,
      participationRate: 85,
      overallAttendanceRate: 92.5,
      achievementsCount: 3,
      studentsWithoutActivityCount: 1,
    },
    byActivity: [
      {
        activityId: "act-1",
        name: "Robotics & Coding Club",
        type: "CLUB",
        status: "ACTIVE",
        maxMembers: 25,
        memberCount: 3,
        sessionsCount: 2,
        attendanceRate: 95,
        achievementsCount: 2,
      },
    ],
    byClass: [
      {
        classLevelId: "cls-7",
        className: "Grade 7",
        totalStudents: 10,
        participatingStudents: 9,
        participationRate: 90,
      },
    ],
    attendance: { present: 37, absent: 3, excused: 0, total: 40, rate: 92.5 },
    achievements: [
      {
        id: "ach-1",
        title: "Best Robot Prototype",
        level: "COUNTY",
        position: "1st Place",
        date: "2026-11-15",
        studentName: "Kamau Wanjiku",
        activityName: "Robotics & Coding Club",
      },
    ],
    studentsWithoutActivity: [
      {
        id: "stu-9",
        admissionNo: "ADM-2026-0301",
        fullName: "Brian Kiprop",
        className: "Grade 7",
        streamName: "West",
      },
    ],
  })),
  getActivity: vi.fn(async () => ({
    ...activitiesFixture[0],
    isCoordinator: true,
    members: [
      {
        id: "mem-1",
        studentId: "stu-1",
        studentName: "Kamau Wanjiku",
        admissionNo: "ADM-2026-0142",
        className: "Grade 7",
        streamName: "East",
        termId: "term-3",
        termName: "Term 3",
        role: "CAPTAIN",
        status: "ACTIVE",
      },
    ],
    sessions: [
      {
        id: "ses-1",
        termId: "term-3",
        date: "2026-11-28",
        startTime: "16:00",
        endTime: "17:30",
        venue: "Computer Lab",
        notes: "Sensor tuning",
        attendanceSummary: { present: 0, absent: 0, excused: 0, total: 0 },
      },
    ],
    events: [
      {
        id: "evt-1",
        title: "County Robotics Trip",
        type: "TRIP",
        level: "COUNTY",
        date: "2026-12-04",
        venue: "KICC",
        opponentOrHost: "Nairobi County",
        notifiedAt: null,
        participantSummary: { total: 1, consented: 1 },
      },
    ],
    achievements: [],
  })),
  getSessionAttendance: vi.fn(async () => ({
    session: {
      id: "ses-1",
      date: "2026-11-28",
      startTime: "16:00",
      endTime: "17:30",
      venue: "Computer Lab",
    },
    summary: { present: 0, absent: 0, excused: 0, total: 0, rate: 0 },
    roster: [
      { studentId: "stu-1", studentName: "Kamau Wanjiku", admissionNo: "ADM-2026-0142", role: "CAPTAIN", status: null },
      { studentId: "stu-2", studentName: "Achieng Otieno", admissionNo: "ADM-2026-0194", role: "MEMBER", status: null },
    ],
  })),
  addActivityMember: (...args) => mockAddMember(...args),
  bulkAddActivityMembers: vi.fn(async () => ({ addedCount: 1, warnings: [] })),
  updateActivityMember: vi.fn(async () => ({})),
  withdrawActivityMember: vi.fn(async () => ({})),
  updateActivity: vi.fn(async () => ({})),
  assignActivityStaff: vi.fn(async () => ({})),
  removeActivityStaff: vi.fn(async () => ({})),
  createActivitySession: vi.fn(async () => ({ session: { id: "ses-2" }, warnings: [] })),
  deleteActivitySession: vi.fn(async () => ({ deleted: true })),
  recordSessionAttendance: (...args) => mockRecordAttendance(...args),
  createActivityEvent: vi.fn(async () => ({ event: { id: "evt-2" }, notification: null })),
  updateActivityEvent: vi.fn(async () => ({})),
  deleteActivityEvent: vi.fn(async () => ({ deleted: true })),
  notifyActivityEvent: vi.fn(async () => ({ deliveredCount: 3 })),
  listEventParticipants: vi.fn(async () => ({ participants: [] })),
  addEventParticipant: vi.fn(async () => ({})),
  updateEventParticipant: vi.fn(async () => ({})),
  removeEventParticipant: vi.fn(async () => ({})),
  createActivityAchievement: vi.fn(async () => ({})),
  listParentChildren: vi.fn(async () => [
    { id: "stu-1", fullName: "Kamau Wanjiku", admissionNo: "ADM-2026-0142", className: "Grade 7" },
  ]),
  getParentChildActivities: vi.fn(async () => ({
    student: { id: "stu-1", fullName: "Kamau Wanjiku", admissionNo: "ADM-2026-0142" },
    memberships: [
      {
        id: "mem-1",
        activityId: "act-1",
        activityName: "Robotics & Coding Club",
        activityType: "CLUB",
        termName: "Term 3",
        role: "CAPTAIN",
        status: "ACTIVE",
      },
    ],
    upcomingSessions: [
      { id: "ses-1", activityName: "Robotics & Coding Club", date: "2026-11-28", startTime: "16:00", endTime: "17:30", venue: "Computer Lab" },
    ],
    events: [
      {
        id: "evt-1",
        activityName: "Robotics & Coding Club",
        title: "County Robotics Trip",
        type: "TRIP",
        level: "COUNTY",
        date: "2026-12-04",
        venue: "KICC",
        isParticipant: true,
        roleOrPosition: "Lead Programmer",
        guardianConsent: true,
      },
    ],
    attendanceSummary: { present: 4, absent: 0, excused: 0, total: 4, rate: 100 },
    achievements: [
      { id: "ach-1", title: "Best Robot Prototype", level: "COUNTY", position: "1st Place", date: "2026-11-15", activityName: "Robotics & Coding Club" },
    ],
    reportCardSection: {
      sectionTitle: "Co-curricular participation & achievements",
      participations: [{ activityId: "act-1", activityName: "Robotics & Coding Club" }],
      achievements: [{ id: "ach-1", title: "Best Robot Prototype" }],
      attendanceRate: 100,
      sessionsAttended: 4,
      sessionsRecorded: 4,
    },
  })),
  getStudentActivities: vi.fn(async () => ({})),
}));

import { ActivityDetailPage } from "../ActivityDetailPage.jsx";
import { CocurricularPage } from "../CocurricularPage.jsx";
import { CocurricularPatronPage } from "../CocurricularPatronPage.jsx";
import { CocurricularReportsPage } from "../CocurricularReportsPage.jsx";

describe("Co-curricular UI", () => {
  beforeEach(() => {
    mockAuthState.user = {
      id: "user-admin-1",
      role: "ADMIN",
      schoolId: "school-1",
      modulePermissions: ["COCURRICULAR"],
    };
    mockListActivities.mockClear();
    mockCreateActivity.mockClear();
    mockAddMember.mockClear();
    mockRecordAttendance.mockClear();
  });

  it("filters activities, creates a new activity, and renders Patron dashboard and Reports with CSV export", async () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:cocurricular-csv");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const user = userEvent.setup();
      renderWithProviders(
        <Routes>
          <Route path="/cocurricular" element={<CocurricularPage />} />
        </Routes>,
        { route: "/cocurricular" },
      );

      expect(await screen.findByText("Robotics & Coding Club")).toBeInTheDocument();
      expect(screen.getByText("Under-15 Football Team")).toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", { name: "Co-curricular sections" }),
      ).not.toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText("Filter by type"), "SPORT");
      await waitFor(() => {
        expect(screen.queryByText("Robotics & Coding Club")).not.toBeInTheDocument();
      });
      expect(screen.getByText("Under-15 Football Team")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Reset" }));
      expect(await screen.findByText("Robotics & Coding Club")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /new activity/i }));
      const dialog = await screen.findByRole("dialog");
      await user.type(within(dialog).getByLabelText(/activity name/i), "Debate Society");
      await user.click(within(dialog).getByRole("button", { name: "Create activity" }));

      await waitFor(() => {
        expect(mockCreateActivity).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Debate Society",
            type: "CLUB",
            status: "ACTIVE",
          }),
          { schoolId: "school-1" },
        );
      });

      renderWithProviders(
        <Routes>
          <Route path="/cocurricular/patron" element={<CocurricularPatronPage />} />
        </Routes>,
        { route: "/cocurricular/patron" },
      );
      expect(await screen.findByText("Upcoming sessions & roll call")).toBeInTheDocument();
      expect(screen.getByText("County Robotics Exhibition")).toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", { name: "Co-curricular sections" }),
      ).not.toBeInTheDocument();

      renderWithProviders(
        <Routes>
          <Route path="/cocurricular/reports" element={<CocurricularReportsPage />} />
        </Routes>,
        { route: "/cocurricular/reports" },
      );
      expect(
        await screen.findByRole("heading", { name: "Students with no activity" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Brian Kiprop")).toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", { name: "Co-curricular sections" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /export csv/i }));
      await waitFor(() => {
        expect(createObjectURL).toHaveBeenCalledTimes(1);
      });
      expect(clickSpy).toHaveBeenCalledTimes(1);
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
      clickSpy.mockRestore();
    }
  });

  it("supports member enrollment clash warnings and bulk session attendance saving on ActivityDetailPage", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/cocurricular/:activityId" element={<ActivityDetailPage />} />
      </Routes>,
      { route: "/cocurricular/act-1" },
    );

    expect(
      await screen.findByRole("heading", { name: "Robotics & Coding Club" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Kamau Wanjiku")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add student/i }));
    const dialog = await screen.findByRole("dialog");
    const searchInput = within(dialog).getByLabelText("Search student");
    await user.type(searchInput, "ADM-2026-0194");
    expect(within(dialog).getByText("1 of 2 eligible student(s) match")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Student")).toHaveValue("stu-2");

    await user.clear(searchInput);
    await user.type(searchInput, "Achieng");
    await user.selectOptions(within(dialog).getByLabelText("Student"), "stu-2");
    await user.click(within(dialog).getByRole("button", { name: "Add member" }));

    await waitFor(() => {
      expect(mockAddMember).toHaveBeenCalledWith(
        "act-1",
        expect.objectContaining({ studentId: "stu-2", termId: "term-3" }),
        { schoolId: "school-1" },
      );
    });
    expect(
      await screen.findByText(/Achieng Otieno has an overlapping Music Choir session/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Sessions & attendance" }));
    expect(await screen.findByText("Session attendance register")).toBeInTheDocument();
    expect(await screen.findByText("Achieng Otieno")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /mark all present/i }));
    await user.click(screen.getByRole("button", { name: /save attendance/i }));

    await waitFor(() => {
      expect(mockRecordAttendance).toHaveBeenCalledWith(
        "ses-1",
        [
          { studentId: "stu-1", status: "PRESENT" },
          { studentId: "stu-2", status: "PRESENT" },
        ],
        { schoolId: "school-1" },
      );
    });

    await user.click(screen.getByRole("button", { name: /schedule session/i }));
    const sessionDialog = await screen.findByRole("dialog");
    const dateInput = within(sessionDialog).getByLabelText("Date");
    const startInput = within(sessionDialog).getByLabelText("Start time");
    const endInput = within(sessionDialog).getByLabelText("End time");

    await user.clear(dateInput);
    await user.type(dateInput, "2026-11-28");
    await user.clear(startInput);
    await user.type(startInput, "16:30");
    await user.clear(endInput);
    await user.type(endInput, "18:00");

    expect(
      within(sessionDialog).getByText(/Time conflict with existing session for this activity/i),
    ).toBeInTheDocument();
    expect(startInput).toHaveAttribute("aria-invalid", "true");
    expect(endInput).toHaveAttribute("aria-invalid", "true");

    await user.clear(startInput);
    await user.type(startInput, "17:30");
    await user.clear(endInput);
    await user.type(endInput, "19:00");
    expect(
      within(sessionDialog).queryByText(/Time conflict with existing session/i),
    ).not.toBeInTheDocument();
  });

  it("renders read-only Parent portal view with linked child report card section and trip consent", async () => {
    mockAuthState.user = {
      id: "user-par-1",
      role: "PARENT",
      schoolId: "school-1",
      modulePermissions: ["COCURRICULAR"],
    };

    renderWithProviders(<CocurricularPage />);

    expect(
      await screen.findByRole("heading", {
        name: /children’s clubs, sports & events/i,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Co-curricular participation & achievements"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Guardian consent confirmed/i)).toBeInTheDocument();
    expect(screen.getByText("Best Robot Prototype")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /new activity/i }),
    ).not.toBeInTheDocument();
  });
});
