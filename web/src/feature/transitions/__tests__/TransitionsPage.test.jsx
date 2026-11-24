import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";

const mockAuthState = {
  user: {
    id: "user-admin-1",
    role: "ADMIN",
    schoolId: "school-1",
    modulePermissions: ["STUDENT_TRANSITIONS"],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

vi.mock("../../../lib/developmentPageAccess.js", () => ({
  canAccessAllPagesInDevelopment: () => false,
}));

vi.mock("../../../dev/devMockState.js", () => ({
  isDevMockSessionActive: () => false,
}));

const mockOverridePromotionRunItem = vi.fn(async () => ({ id: "item-1" }));
const mockExecutePromotionRun = vi.fn(async () => ({ alreadyExecuted: false, processed: 1 }));
const mockUpdateExitClearanceItem = vi.fn(async () => ({ clearance: { id: "clr-1", status: "PENDING" } }));
const mockSuspendStudent = vi.fn(async (body) => ({ student: { id: body.studentId, lifecycleStatus: "SUSPENDED" } }));

vi.mock("../../../lib/studentsApi.js", () => ({
  listStudents: vi.fn(async () => ({
    data: {
      items: [
        {
          id: "stu-1",
          admissionNo: "ADM-001",
          fullName: "Kamau Wanjiku",
          lifecycleStatus: "ACTIVE",
          placement: { className: "Grade 7" },
        },
      ],
    },
  })),
}));

vi.mock("../../../lib/transitionsApi.js", () => ({
  getTransitionsMetadata: vi.fn(async () => ({
    settings: {
      finalClassLevelId: "cls-9",
      transitionFeePolicy: "WARN",
      promotionRollbackWindowHours: 72,
    },
    academicYears: [
      { id: "ay-2025", name: "2025", isCurrent: false },
      { id: "ay-2026", name: "2026", isCurrent: true },
    ],
    terms: [{ id: "term-1", academicYearId: "ay-2026", name: "Term 1" }],
    classLevels: [
      {
        id: "cls-7",
        name: "Grade 7",
        streams: [{ id: "str-7e", name: "East" }],
      },
      {
        id: "cls-8",
        name: "Grade 8",
        streams: [{ id: "str-8n", name: "North" }],
      },
      {
        id: "cls-9",
        name: "Grade 9",
        streams: [{ id: "str-9n", name: "North" }],
      },
    ],
    coApprovers: [{ id: "user-mgr-1", fullName: "David Kimani", role: "MANAGER" }],
    summary: { byStatus: { ACTIVE: 1 }, activeSuspensions: 0 },
  })),
  getTransitionsReport: vi.fn(async () => ({
    summary: {
      promoted: 12,
      repeated: 2,
      graduated: 5,
      transferredOut: 1,
      transferredIn: 3,
      suspended: 1,
      pendingClearances: 2,
      totalEvents: 24,
    },
    recentEvents: [
      {
        id: "ev-1",
        studentId: "stu-1",
        studentName: "Kamau Wanjiku",
        type: "PROMOTION",
        fromStatus: "ACTIVE",
        toStatus: "ACTIVE",
        effectiveDate: "2026-01-05",
        reason: "Meets academic promotion criteria",
      },
    ],
  })),
  listPromotionRuns: vi.fn(async () => ({
    items: [
      {
        id: "run-1",
        fromAcademicYearName: "2025",
        toAcademicYearName: "2026",
        status: "DRAFT",
        createdBy: "user-other",
        createdByName: "Esther Nyambura",
        createdAt: "2026-11-20T09:00:00.000Z",
        counts: { total: 1, PROMOTE: 1, REPEAT: 0, GRADUATE: 0, HOLD: 0, EXCLUDE: 0 },
      },
      {
        id: "run-2",
        fromAcademicYearName: "2024",
        toAcademicYearName: "2025",
        status: "APPROVED",
        createdBy: "user-other",
        createdByName: "Esther Nyambura",
        approvedByName: "Grace Wanjiru",
        createdAt: "2025-11-20T09:00:00.000Z",
        counts: { total: 1, PROMOTE: 1, REPEAT: 0, GRADUATE: 0, HOLD: 0, EXCLUDE: 0 },
      },
    ],
  })),
  getPromotionRun: vi.fn(async ({ runId }) => ({
    id: runId,
    fromAcademicYearName: runId === "run-2" ? "2024" : "2025",
    toAcademicYearName: runId === "run-2" ? "2025" : "2026",
    status: runId === "run-2" ? "APPROVED" : "DRAFT",
    streamMode: "KEEP",
    createdBy: "user-other",
    createdByName: "Esther Nyambura",
    approvedByName: runId === "run-2" ? "Grace Wanjiru" : null,
    rollbackEligibility: { allowed: false, reason: "Not executed" },
    items: [
      {
        id: "item-1",
        studentId: "stu-1",
        admissionNo: "ADM-001",
        studentName: "Kamau Wanjiku",
        fromClassLevelId: "cls-7",
        fromClassName: "Grade 7",
        fromStreamId: "str-7e",
        fromStreamName: "East",
        averageScore: "76.4",
        feeArrears: "0",
        feeClearanceFlag: false,
        proposedDecision: "PROMOTE",
        decision: "PROMOTE",
        toClassLevelId: "cls-8",
        toClassName: "Grade 8",
        toStreamId: "str-8n",
        toStreamName: "North",
        reason: "Meets criteria",
        executed: false,
      },
    ],
  })),
  overridePromotionRunItem: (...args) => mockOverridePromotionRunItem(...args),
  allocatePromotionRunStreams: vi.fn(),
  approvePromotionRun: vi.fn(),
  executePromotionRun: (...args) => mockExecutePromotionRun(...args),
  rollbackPromotionRun: vi.fn(),
  createPromotionRun: vi.fn(),
  syncExpiredSuspensions: vi.fn(async () => ({ reinstated: 0 })),
  getStudentStatusHistory: vi.fn(async () => ({
    student: {
      id: "stu-1",
      admissionNo: "ADM-001",
      fullName: "Kamau Wanjiku",
      lifecycleStatus: "ACTIVE",
      isRepeating: false,
      isActive: true,
      isSuspended: false,
      feeBalance: 1500,
      activeLibraryLoans: 1,
    },
    history: [
      {
        id: "ssc-1",
        type: "PROMOTION",
        fromStatus: "ACTIVE",
        toStatus: "ACTIVE",
        effectiveDate: "2026-01-05",
        reason: "End-of-year promotion",
        createdByName: "Grace Wanjiru",
      },
    ],
    suspensions: [],
    activeSuspension: null,
    transfersOut: [],
    transfersIn: [],
    clearances: [],
    graduations: [],
  })),
  suspendStudent: (...args) => mockSuspendStudent(...args),
  reinstateStudent: vi.fn(),
  withdrawStudent: vi.fn(),
  expelStudent: vi.fn(),
  startTransferOut: vi.fn(),
  approveTransferOut: vi.fn(),
  completeTransferOut: vi.fn(),
  graduateStudent: vi.fn(),
  readmitStudent: vi.fn(),
  reverseStudentStatus: vi.fn(),
  listTransfersOut: vi.fn(async () => ({ items: [] })),
  listExitClearances: vi.fn(async () => ({
    items: [
      {
        id: "clr-1",
        studentId: "stu-1",
        studentName: "Kamau Wanjiku",
        admissionNo: "ADM-001",
        exitType: "TRANSFER_OUT",
        status: "PENDING",
        feeBalanceSnapshot: "1500.00",
        items: [
          { id: "ci-1", department: "FEES", isCleared: false, notes: "Balance KES 1,500" },
          { id: "ci-2", department: "LIBRARY", isCleared: false, notes: null },
        ],
      },
    ],
  })),
  updateExitClearanceItem: (...args) => mockUpdateExitClearanceItem(...args),
  waiveExitClearance: vi.fn(),
  listTransfersIn: vi.fn(async () => ({ items: [] })),
  createTransferIn: vi.fn(),
  approveTransferIn: vi.fn(),
  listGraduations: vi.fn(async () => ({ items: [] })),
  listPromotionRules: vi.fn(async () => []),
  upsertPromotionRule: vi.fn(),
  deletePromotionRule: vi.fn(),
  updateTransitionSettings: vi.fn(),
  getParentTransitions: vi.fn(async () => ({
    children: [
      {
        id: "stu-1",
        admissionNo: "ADM-001",
        fullName: "Kamau Wanjiku",
        lifecycleStatus: "ACTIVE",
        isSuspended: false,
        history: [
          {
            id: "ssc-p1",
            type: "PROMOTION",
            fromStatus: "ACTIVE",
            toStatus: "ACTIVE",
            effectiveDate: "2026-01-05",
            reason: "Promoted to Grade 8",
          },
        ],
        clearance: null,
        transferOut: null,
        graduation: { certificateNo: "CERT-AGA-2026-00001" },
      },
    ],
  })),
}));

import { TransitionsPage } from "../TransitionsPage.jsx";

describe("TransitionsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.user = {
      id: "user-admin-1",
      role: "ADMIN",
      schoolId: "school-1",
      modulePermissions: ["STUDENT_TRANSITIONS"],
    };
  });

  it("renders overview KPIs and supports promotion run override and execution", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    expect(
      await screen.findByRole("heading", { name: /student transitions/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("12")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /promotion runs/i }));
    expect((await screen.findAllByText("Kamau Wanjiku")).length).toBeGreaterThan(0);

    const overrideBtn = screen.getAllByRole("button", { name: "Override" })[0];
    await user.click(overrideBtn);

    const dialog = await screen.findByRole("dialog");
    await user.selectOptions(within(dialog).getByLabelText(/decision/i), "REPEAT");
    await user.type(
      within(dialog).getByLabelText(/override reason/i),
      "Repeat on guardian request",
    );
    await user.click(within(dialog).getByRole("button", { name: /save override/i }));

    await waitFor(() => {
      expect(mockOverridePromotionRunItem).toHaveBeenCalledWith(
        expect.objectContaining({
          runId: "run-1",
          itemId: "item-1",
          decision: "REPEAT",
          reason: "Repeat on guardian request",
        }),
      );
    });

    await user.click(screen.getByRole("button", { name: /2024 → 2025/i }));
    const executeBtn = await screen.findByRole("button", { name: /execute run/i });
    await user.click(executeBtn);
    await waitFor(() => {
      expect(mockExecutePromotionRun).toHaveBeenCalledWith(
        expect.objectContaining({ runId: "run-2" }),
      );
    });
  });

  it("enforces department-level exit clearance permissions for Bursar vs Admin", async () => {
    mockAuthState.user = {
      id: "user-bursar-1",
      role: "BURSAR",
      schoolId: "school-1",
      modulePermissions: [],
    };
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    await user.click(await screen.findByRole("tab", { name: /exit clearances/i }));

    const feesCheckbox = await screen.findByLabelText(/fees & bursary/i);
    const libraryCheckbox = screen.getByLabelText(/library/i);
    expect(feesCheckbox).not.toBeDisabled();
    expect(libraryCheckbox).toBeDisabled();

    await user.click(feesCheckbox);
    await waitFor(() => {
      expect(mockUpdateExitClearanceItem).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: "school-1",
          studentId: "stu-1",
          department: "FEES",
          isCleared: true,
        }),
      );
    });
  });

  it("opens student lifecycle tab and submits suspension modal", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    await user.click(await screen.findByRole("tab", { name: /student lifecycle/i }));
    const suspendBtn = await screen.findByRole("button", { name: /^suspend$/i });
    await user.click(suspendBtn);

    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/reason/i), "Disciplinary suspension pending meeting");
    await user.click(within(dialog).getByRole("button", { name: /confirm suspension/i }));

    await waitFor(() => {
      expect(mockSuspendStudent).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: "school-1",
          studentId: "stu-1",
          reason: "Disciplinary suspension pending meeting",
        }),
      );
    });
  });

  it("renders read-only portal view for PARENT role", async () => {
    mockAuthState.user = {
      id: "user-parent-1",
      role: "PARENT",
      schoolId: "school-1",
      modulePermissions: [],
    };
    renderWithProviders(<TransitionsPage />);

    expect(
      await screen.findByRole("heading", { name: /student enrollment & status portal/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("CERT-AGA-2026-00001")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /new promotion run/i })).not.toBeInTheDocument();
  });
});
