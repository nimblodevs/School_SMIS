import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";

const mockAuthState = {
  user: {
    id: "user-admin-1",
    role: "ADMIN",
    schoolId: "school-1",
    modulePermissions: ["VISITORS"],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

vi.mock("../../../lib/developmentPageAccess.js", () => ({
  canAccessAllPagesInDevelopment: () => false,
}));

const mockWalkInCheckIn = vi.fn(async (body) => ({
  visit: { id: "visit-new", ...body, status: "CHECKED_IN", badgeNumber: "VIS-0099" },
}));

const mockCreatePickup = vi.fn(async (body) => ({
  id: "pickup-new",
  ...body,
}));

const mockCreateStudentGuardian = vi.fn(async (body) => ({
  id: "guard-new",
  ...body,
}));

vi.mock("../../../lib/visitorsApi.js", () => ({
  getVisitorsMetadata: vi.fn(async () => ({
    purposes: [
      { id: "purp-1", name: "MEETING", label: "Meeting", isActive: true, isSystem: true },
      { id: "purp-2", name: "PARENT_VISIT", label: "Parent Visit", isActive: true, isSystem: true },
    ],
    hosts: [{ id: "user-staff-1", fullName: "Grace Wanjiku", role: "TEACHER" }],
    students: [{ id: "stu-1", fullName: "Achieng Otieno", admissionNo: "ADM-101" }],
    settings: {
      badgePrefix: "VIS",
      noShowWindowMinutes: 60,
      eodFlagHour: 18,
      retentionDays: 365,
    },
    capabilities: {
      canViewFullId: true,
      canManageBlacklist: true,
      canManageSettings: true,
      isGateOperator: true,
    },
  })),
  listOnSiteVisits: vi.fn(async () => ({
    visits: [
      {
        id: "visit-1",
        visitorId: "vis-1",
        visitorName: "Samuel Njoroge",
        visitorPhone: "+254712345678",
        visitorIdNumberMasked: "****5678",
        purposeId: "purp-1",
        purposeLabel: "Meeting",
        hostName: "Grace Wanjiku",
        badgeNumber: "VIS-0041",
        status: "CHECKED_IN",
        checkInAt: "2026-11-24T08:15:00.000Z",
      },
    ],
    summary: {
      onSiteCount: 1,
      expectedTodayCount: 1,
      checkedOutTodayCount: 2,
      flaggedUnclosedCount: 0,
    },
  })),
  listVisits: vi.fn(async () => ({
    visits: [
      {
        id: "visit-1",
        visitorId: "vis-1",
        visitorName: "Samuel Njoroge",
        visitorPhone: "+254712345678",
        visitorIdNumberMasked: "****5678",
        purposeId: "purp-1",
        purposeLabel: "Meeting",
        hostName: "Grace Wanjiku",
        badgeNumber: "VIS-0041",
        status: "CHECKED_IN",
        checkInAt: "2026-11-24T08:15:00.000Z",
      },
      {
        id: "visit-2",
        visitorId: "vis-2",
        visitorName: "Miriam Chebet",
        visitorPhone: "+254798112233",
        visitorIdNumberMasked: "****2233",
        purposeId: "purp-2",
        purposeLabel: "Parent Visit",
        hostName: "Grace Wanjiku",
        badgeNumber: null,
        status: "EXPECTED",
        expectedAt: "2026-11-24T11:00:00.000Z",
      },
      {
        id: "visit-3",
        visitorId: "vis-3",
        visitorName: "Kiprop Bett",
        visitorPhone: "+254700445566",
        visitorIdNumberMasked: "****5566",
        purposeId: "purp-1",
        purposeLabel: "Meeting",
        hostName: "Grace Wanjiku",
        badgeNumber: null,
        status: "DENIED",
        denialReason: "Unconfirmed appointment",
        createdAt: "2026-11-24T07:45:00.000Z",
      },
    ],
    pagination: { page: 1, pageSize: 40, total: 3 },
  })),
  searchVisitors: vi.fn(async () => ({
    visitors: [
      {
        id: "vis-1",
        fullName: "Samuel Njoroge",
        idType: "NATIONAL_ID",
        idNumber: "31205678",
        maskedIdNumber: "****5678",
        phone: "+254712345678",
        isBlacklisted: false,
      },
    ],
    pagination: { page: 1, pageSize: 40, total: 1 },
  })),
  listPickups: vi.fn(async () => ({
    pickups: [
      {
        id: "pickup-1",
        studentId: "stu-1",
        studentName: "Achieng Otieno",
        studentAdmissionNo: "ADM-101",
        pickedUpByName: "Catherine Mwangi",
        pickedUpByRelation: "Aunt",
        reason: "APPOINTMENT",
        verifiedAgainst: "AUTHORIZED_GUARDIAN",
        releasedAt: "2026-11-24T09:30:00.000Z",
        authorizedByName: "Admin User",
      },
    ],
  })),
  listStudentGuardians: vi.fn(async () => ({
    guardians: [
      {
        id: "guard-1",
        fullName: "Catherine Mwangi",
        relationship: "Aunt",
        phone: "+254700112233",
        idNumber: "27451982",
        maskedIdNumber: "****1982",
        isActive: true,
      },
    ],
    linkedParents: [{ id: "par-1", fullName: "Beatrice Otieno", phone: "+254711000111", canPickUp: true }],
  })),
  listVisitorParentChildren: vi.fn(async () => ({
    children: [
      {
        id: "stu-1",
        fullName: "Achieng Otieno",
        admissionNo: "ADM-101",
        className: "Grade 7",
      },
    ],
  })),
  listBlacklist: vi.fn(async () => ({
    entries: [
      {
        id: "bl-1",
        visitorId: "vis-9",
        visitorName: "Dennis Kariuki",
        visitorPhone: "+254711998811",
        visitorIdNumber: "28114455",
        visitorIdNumberMasked: "****4455",
        idNumberMasked: false,
        reason: "Attempted unauthorized entry",
        addedByName: "Admin User",
        addedAt: "2026-11-20T09:00:00.000Z",
        removedAt: null,
      },
    ],
  })),
  listVisitPurposes: vi.fn(async () => ({ purposes: [] })),
  getVisitorSettings: vi.fn(async () => ({
    badgePrefix: "VIS",
    noShowWindowMinutes: 60,
    eodFlagHour: 18,
    retentionDays: 365,
  })),
  getVisitorReports: vi.fn(async () => ({
    summary: { totalVisits: 2, uniqueVisitors: 2, averageDurationMinutes: 45, pickupCount: 1, deniedCount: 0, noShowCount: 0 },
    byPurpose: [],
    hourlyDistribution: [],
    frequentVisitors: [],
  })),
  walkInCheckIn: (...args) => mockWalkInCheckIn(...args),
  preRegisterVisit: vi.fn(),
  checkInVisit: vi.fn(),
  checkOutVisit: vi.fn(),
  denyVisit: vi.fn(),
  cancelVisit: vi.fn(),
  createPickup: (...args) => mockCreatePickup(...args),
  createStudentGuardian: (...args) => mockCreateStudentGuardian(...args),
  updateStudentGuardian: vi.fn(),
  deleteStudentGuardian: vi.fn(),
  createVisitor: vi.fn(),
  updateVisitor: vi.fn(),
  addToBlacklist: vi.fn(),
  removeFromBlacklist: vi.fn(),
  createVisitPurpose: vi.fn(),
  updateVisitPurpose: vi.fn(),
  deleteVisitPurpose: vi.fn(),
  updateVisitorSettings: vi.fn(),
  runVisitorLifecycleJobs: vi.fn(),
}));

import { VisitorsPage } from "../VisitorsPage.jsx";

describe("VisitorsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.user = {
      id: "user-admin-1",
      role: "ADMIN",
      schoolId: "school-1",
      modulePermissions: ["VISITORS"],
    };
  });

  it("renders gate desk metrics, visits, and submits a walk-in check-in", async () => {
    const user = userEvent.setup();
    renderWithProviders(<VisitorsPage />);

    expect(
      await screen.findByRole("heading", { name: /visitor & gate management/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Samuel Njoroge").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Miriam Chebet").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unconfirmed appointment/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /walk-in check-in/i }));
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/full name/i), "Peter Kamau");
    await user.type(within(dialog).getByLabelText(/id number/i), "34567890");
    await user.type(within(dialog).getByLabelText(/phone number/i), "+254711223344");

    await user.click(within(dialog).getByRole("button", { name: /check in visitor/i }));

    await waitFor(() => {
      expect(mockWalkInCheckIn).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: "school-1",
          fullName: "Peter Kamau",
          idNumber: "34567890",
          phone: "+254711223344",
        }),
      );
    });
  });

  it("supports logging a student pickup via authorized guardian", async () => {
    const user = userEvent.setup();
    renderWithProviders(<VisitorsPage />);

    await screen.findByRole("heading", { name: /visitor & gate management/i });
    await user.click(screen.getByRole("button", { name: /pickups & guardians/i }));

    expect(await screen.findByText(/Collected by/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /release student/i }));

    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(within(dialog).getByLabelText(/select authorized collector/i)).toHaveValue("guard-1");
    });

    await user.click(
      within(dialog).getByRole("button", { name: /authorize & release student/i }),
    );

    await waitFor(() => {
      expect(mockCreatePickup).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: "school-1",
          studentId: "stu-1",
          verifiedAgainst: "AUTHORIZED_GUARDIAN",
          authorizedGuardianId: "guard-1",
        }),
      );
    });
  });

  it("renders parent guardian portal and adds an authorized collector", async () => {
    mockAuthState.user = {
      id: "user-parent-1",
      role: "PARENT",
      schoolId: "school-1",
      modulePermissions: ["VISITORS"],
    };
    const user = userEvent.setup();
    renderWithProviders(<VisitorsPage />);

    expect(
      await screen.findByRole("heading", { name: /authorized collectors & pickups/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /walk-in check-in/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add authorized collector/i }));
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/full name/i), "John Omondi");
    await user.type(within(dialog).getByLabelText(/relationship/i), "Uncle");
    await user.type(within(dialog).getByLabelText(/phone number/i), "+254722334455");
    await user.type(within(dialog).getByLabelText(/id \/ passport number/i), "29112233");

    await user.click(within(dialog).getByRole("button", { name: /add collector/i }));

    await waitFor(() => {
      expect(mockCreateStudentGuardian).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: "school-1",
          studentId: "stu-1",
          isParent: true,
          fullName: "John Omondi",
          relationship: "Uncle",
        }),
      );
    });
  });

  it("renders watchlist entries with visitor ID, reason, and addedByName", async () => {
    const user = userEvent.setup();
    renderWithProviders(<VisitorsPage />);

    await screen.findByRole("heading", { name: /visitor & gate management/i });
    await user.click(screen.getByRole("button", { name: /watchlist/i }));

    expect(await screen.findByText("Dennis Kariuki")).toBeInTheDocument();
    expect(screen.getByText(/28114455/)).toBeInTheDocument();
    expect(screen.getByText(/Flagged by Admin User/)).toBeInTheDocument();
  });
});
