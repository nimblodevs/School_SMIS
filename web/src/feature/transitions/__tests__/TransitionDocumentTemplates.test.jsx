import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import {
  ExitClearanceFormTemplate,
  GraduationCertificateTemplate,
  TransferInLetterTemplate,
  TransferOutLetterTemplate,
  TransitionDocumentModal,
} from "../TransitionDocumentTemplates.jsx";

const sampleSchool = {
  id: "school-1",
  schoolName: "ACACIA GROVE ACADEMY",
  schoolCode: "AGA-001",
  schoolNemisNo: "NEMIS-047-9821",
  schoolMotto: "Knowledge, Character, Excellence",
  officialPhone: "+254700112233",
  schoolEmail: "info@acaciagrove.ac.ke",
  headOfficeAddress: "P.O. Box 24510 - 00502, Karen, Nairobi",
  county: "Nairobi",
  subCounty: "Lang'ata",
};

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

vi.mock("../../../lib/studentsApi.js", () => ({
  listStudents: vi.fn(async () => ({ data: { items: [] } })),
}));

vi.mock("../../../lib/transitionsApi.js", () => ({
  getTransitionsMetadata: vi.fn(async () => ({
    school: sampleSchool,
    settings: {
      finalClassLevelId: "cls-9",
      transitionFeePolicy: "WARN",
      promotionRollbackWindowHours: 72,
    },
    academicYears: [{ id: "ay-2026", name: "2026", isCurrent: true }],
    terms: [],
    classLevels: [],
    coApprovers: [],
    summary: { byStatus: {}, activeSuspensions: 0 },
  })),
  getTransitionsReport: vi.fn(async () => ({ summary: {}, recentEvents: [] })),
  listPromotionRuns: vi.fn(async () => ({ items: [] })),
  getPromotionRun: vi.fn(async () => null),
  listTransfersOut: vi.fn(async () => ({
    items: [
      {
        id: "tro-1",
        studentId: "stu-4",
        studentName: "Amina Mohamed",
        admissionNo: "ADM-2025-0088",
        className: "Grade 7",
        destinationSchool: "St. Mary's Prep Eldoret",
        reason: "Family relocation",
        effectiveDate: "2026-06-15",
        status: "COMPLETED",
        transferLetterNo: "TR-AGA-2026-00004",
        issuedAt: "2026-06-10",
        documentsReleased: true,
      },
    ],
  })),
  listExitClearances: vi.fn(async () => ({
    items: [
      {
        id: "clr-1",
        studentId: "stu-4",
        studentName: "Amina Mohamed",
        admissionNo: "ADM-2025-0088",
        className: "Grade 7",
        exitType: "TRANSFER_OUT",
        status: "WAIVED",
        feeBalanceSnapshot: "2500.00",
        waiveReason: "Approved board fee settlement plan",
        items: [
          { id: "ci-1", department: "FEES", isCleared: false, notes: "Installment plan" },
          { id: "ci-2", department: "LIBRARY", isCleared: true, clearedAt: "2026-06-08", notes: "All books returned" },
        ],
      },
    ],
  })),
  listTransfersIn: vi.fn(async () => ({
    items: [
      {
        id: "tri-1",
        studentId: "stu-9",
        studentName: "Brian Ochieng",
        studentAdmissionNo: "ADM-2026-0210",
        previousSchool: "Kisumu Day Primary",
        previousClass: "Grade 5",
        previousAdmissionNo: "KDP-2024-318",
        previousResultsSummary: "Mean Grade: Meeting Expectations (71.5%)",
        documentsReceived: ["Official Transfer Letter", "Birth Certificate Copy"],
        placementClassName: "Grade 6",
        placementStreamName: "East",
        academicYearName: "2026",
        status: "APPROVED",
        approvedAt: "2026-01-12",
      },
    ],
  })),
  listGraduations: vi.fn(async () => ({
    items: [
      {
        id: "grad-1",
        studentId: "stu-8",
        studentName: "Sanaa Naserian",
        admissionNo: "ADM-2024-0049",
        className: "Grade 9",
        academicYearName: "2025",
        certificateNo: "CERT-AGA-2025-00001",
        ceremonyDate: "2025-11-28",
        finalResultsRef: "KPSEA-2025-99401",
      },
    ],
  })),
  listPromotionRules: vi.fn(async () => []),
  getParentTransitions: vi.fn(async () => ({
    school: sampleSchool,
    children: [
      {
        id: "stu-8",
        admissionNo: "ADM-2024-0049",
        fullName: "Sanaa Naserian",
        lifecycleStatus: "GRADUATED",
        isSuspended: false,
        history: [],
        clearance: null,
        transferOut: null,
        graduation: {
          id: "grad-1",
          certificateNo: "CERT-AGA-2025-00001",
          className: "Grade 9",
          academicYearName: "2025",
          ceremonyDate: "2025-11-28",
          finalResultsRef: "KPSEA-2025-99401",
        },
      },
    ],
  })),
}));

import { TransitionsPage } from "../TransitionsPage.jsx";

describe("Transition Document Templates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.user = {
      id: "user-admin-1",
      role: "ADMIN",
      schoolId: "school-1",
      modulePermissions: ["STUDENT_TRANSITIONS"],
    };
  });

  it("renders Transfer In Letter Template in populated and blank modes", () => {
    const { rerender } = render(
      <TransferInLetterTemplate
        school={sampleSchool}
        record={{
          id: "tri-1",
          studentName: "Brian Ochieng",
          studentAdmissionNo: "ADM-2026-0210",
          previousSchool: "Kisumu Day Primary",
          previousClass: "Grade 5",
          previousAdmissionNo: "KDP-2024-318",
          previousResultsSummary: "Mean Grade: Meeting Expectations (71.5%)",
          documentsReceived: ["Official Transfer Letter", "Birth Certificate Copy"],
          placementClassName: "Grade 6",
          placementStreamName: "East",
          academicYearName: "2026",
          status: "APPROVED",
          approvedAt: "2026-01-12",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: /official transfer-in & placement confirmation letter/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Kisumu Day Primary/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Grade 6 · East/)).toBeInTheDocument();
    expect(screen.getByText(/TI-KDP-2024-318/)).toBeInTheDocument();

    rerender(<TransferInLetterTemplate school={sampleSchool} blankMode />);
    expect(screen.queryByText(/Kisumu Day Primary/)).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Blank entry line").length).toBeGreaterThan(3);
  });

  it("renders Transfer Out Letter Template with transfer number, destination and ledger attestation", () => {
    render(
      <TransferOutLetterTemplate
        school={sampleSchool}
        record={{
          id: "tro-1",
          studentName: "Amina Mohamed",
          admissionNo: "ADM-2025-0088",
          className: "Grade 7",
          destinationSchool: "St. Mary's Prep Eldoret",
          reason: "Family relocation",
          effectiveDate: "2026-06-15",
          status: "COMPLETED",
          transferLetterNo: "TR-AGA-2026-00004",
          documentsReleased: true,
          clearance: { status: "CLEARED" },
        }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: /student transfer-out & release letter/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/TR-AGA-2026-00004/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/St\. Mary's Prep Eldoret/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Academic Documents Released/i)).toBeInTheDocument();
  });

  it("renders Exit Clearance Form Template with all 6 departments and waiver notice", () => {
    render(
      <ExitClearanceFormTemplate
        school={sampleSchool}
        record={{
          id: "clr-1",
          studentName: "Amina Mohamed",
          admissionNo: "ADM-2025-0088",
          className: "Grade 7",
          exitType: "TRANSFER_OUT",
          status: "WAIVED",
          feeBalanceSnapshot: "2500.00",
          waiveReason: "Approved board fee settlement plan",
          items: [
            { id: "ci-1", department: "FEES", isCleared: false, notes: "Installment plan" },
            { id: "ci-2", department: "LIBRARY", isCleared: true, clearedAt: "2026-06-08", notes: "All books returned" },
          ],
        }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: /student exit clearance certificate form/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Fees & Bursary")).toBeInTheDocument();
    expect(screen.getByText("Library")).toBeInTheDocument();
    expect(screen.getByText("Stores")).toBeInTheDocument();
    expect(screen.getByText("Boarding")).toBeInTheDocument();
    expect(screen.getByText("Textbooks")).toBeInTheDocument();
    expect(screen.getByText("Other / General")).toBeInTheDocument();
    expect(screen.getByText("KES 2,500")).toBeInTheDocument();
    expect(screen.getByText(/Approved board fee settlement plan/)).toBeInTheDocument();
  });

  it("renders Graduation Certificate Template with crest, certificate no, and seal", () => {
    render(
      <GraduationCertificateTemplate
        school={sampleSchool}
        record={{
          id: "grad-1",
          studentName: "Sanaa Naserian",
          admissionNo: "ADM-2024-0049",
          className: "Grade 9",
          academicYearName: "2025",
          certificateNo: "CERT-AGA-2025-00001",
          ceremonyDate: "2025-11-28",
          finalResultsRef: "KPSEA-2025-99401",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /certificate of graduation/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Sanaa Naserian")).toBeInTheDocument();
    expect(screen.getByText("CERT-AGA-2025-00001")).toBeInTheDocument();
    expect(screen.getByText("KPSEA-2025-99401")).toBeInTheDocument();
    expect(screen.getByText(/Official Seal/i)).toBeInTheDocument();
  });

  it("supports TransitionDocumentModal live signatory edits, blank toggle, and window.print()", async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const onClose = vi.fn();

    render(
      <TransitionDocumentModal
        templateType="graduation-certificate"
        school={sampleSchool}
        record={{
          id: "grad-1",
          studentName: "Sanaa Naserian",
          admissionNo: "ADM-2024-0049",
          className: "Grade 9",
          academicYearName: "2025",
          certificateNo: "CERT-AGA-2025-00001",
          ceremonyDate: "2025-11-28",
          finalResultsRef: "KPSEA-2025-99401",
        }}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/principal signatory name/i),
      "Samuel Njoroge",
    );
    expect(within(dialog).getByText("Samuel Njoroge")).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /blank template view/i }),
    );
    expect(within(dialog).queryByText("Sanaa Naserian")).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /print \/ save pdf/i }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it("switches across all 4 templates in the TransitionsPage Document Templates tab and opens Parent certificate preview", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    await user.click(
      await screen.findByRole("tab", { name: /document templates/i }),
    );
    expect(
      await screen.findByRole("heading", {
        name: /official transfer-in & placement confirmation letter/i,
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /transfer out letter/i }),
    );
    expect(
      await screen.findByRole("heading", {
        name: /student transfer-out & release letter/i,
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /exit clearance form/i }),
    );
    expect(
      await screen.findByRole("heading", {
        name: /student exit clearance certificate form/i,
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /graduation certificate/i }),
    );
    expect(
      await screen.findByRole("heading", {
        name: /certificate of graduation/i,
      }),
    ).toBeInTheDocument();
  });

  it("allows Parents to open their child's Graduation Certificate preview from Parent Portal", async () => {
    mockAuthState.user = {
      id: "user-parent-1",
      role: "PARENT",
      schoolId: "school-1",
      modulePermissions: [],
    };
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    const viewCertBtn = await screen.findByRole("button", {
      name: /view certificate/i,
    });
    await user.click(viewCertBtn);

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: /certificate of graduation/i,
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("CERT-AGA-2025-00001")).toBeInTheDocument();
  });
});
