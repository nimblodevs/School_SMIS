import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import {
  ExitClearanceFormTemplate,
  GraduationCertificateTemplate,
  LeavingCertificateTemplate,
  TransferInLetterTemplate,
  TransferOutLetterTemplate,
  TransitionDocumentModal,
} from "../TransitionDocumentTemplates.jsx";
import {
  CURRICULUM_LEAVING_PROFILES,
  DOCUMENT_TEMPLATE_SCHEMAS,
  interpolateTemplateString,
  populateDocumentTemplate,
} from "../transitionDocumentSchema.js";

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
        curriculum: "CBC",
        dateOfBirth: "2011-04-19",
        gender: "FEMALE",
        admissionDate: "2023-01-10",
        className: "Grade 9",
        academicYearName: "2025",
        certificateNo: "CERT-AGA-2025-00001",
        leavingCertificateNo: "LC-AGA-2025-00001",
        ceremonyDate: "2025-11-28",
        completionDate: "2025-11-28",
        finalResultsRef: "KPSEA-2025-99401",
        subjectsStudied: [
          "English",
          "Kiswahili",
          "Mathematics",
          "Integrated Science",
          "Pre-Technical Studies",
        ],
        cocurricularSummary: "Science & Robotics Club · Athletics Captain",
      },
    ],
  })),
  listPromotionRules: vi.fn(async () => []),
  getTransitionTemplates: vi.fn(async () => ({
    templates: [],
    curricula: {},
  })),
  getParentTransitions: vi.fn(async () => ({
    school: sampleSchool,
    children: [
      {
        id: "stu-8",
        admissionNo: "ADM-2024-0049",
        fullName: "Sanaa Naserian",
        curriculum: "CBC",
        dateOfBirth: "2011-04-19",
        gender: "FEMALE",
        admissionDate: "2023-01-10",
        lifecycleStatus: "GRADUATED",
        isSuspended: false,
        history: [],
        clearance: null,
        transferOut: null,
        graduation: {
          id: "grad-1",
          certificateNo: "CERT-AGA-2025-00001",
          leavingCertificateNo: "LC-AGA-2025-00001",
          curriculum: "CBC",
          className: "Grade 9",
          academicYearName: "2025",
          ceremonyDate: "2025-11-28",
          completionDate: "2025-11-28",
          admissionDate: "2023-01-10",
          dateOfBirth: "2011-04-19",
          gender: "FEMALE",
          finalResultsRef: "KPSEA-2025-99401",
          subjectsStudied: [
            "English",
            "Kiswahili",
            "Mathematics",
            "Integrated Science",
            "Pre-Technical Studies",
          ],
          cocurricularSummary: "Science & Robotics Club · Athletics Captain",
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

    await user.click(
      screen.getByRole("button", {
        name: /curriculum completion leaving certificate/i,
      }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /^school leaving certificate$/i,
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /template schema & placeholders/i }),
    );
    expect(screen.getAllByText(/FORM SMIS-LC-05/).length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getByText("{{curriculum.programmeTitle}}")).toBeInTheDocument();
  });

  it("defines structured template schemas and dynamically populates placeholders in populated and blank modes", () => {
    expect(DOCUMENT_TEMPLATE_SCHEMAS.map((t) => t.id)).toEqual([
      "transfer-in",
      "transfer-out",
      "exit-clearance",
      "graduation-certificate",
      "leaving-certificate",
    ]);

    for (const schema of DOCUMENT_TEMPLATE_SCHEMAS) {
      expect(schema.placeholders.length).toBeGreaterThanOrEqual(10);
      expect(schema.placeholders.some((p) => p.key === "school.schoolName")).toBe(true);
      expect(schema.placeholders.some((p) => p.key === "student.fullName")).toBe(true);
      expect(schema.placeholders.some((p) => p.key.startsWith("signatures."))).toBe(true);
      expect(schema.signatures.length).toBe(2);
    }

    const populated = populateDocumentTemplate("leaving-certificate", {
      school: sampleSchool,
      record: {
        id: "grad-1",
        studentName: "Sanaa Naserian",
        admissionNo: "ADM-2024-0049",
        curriculum: "KCSE",
        className: "Form 4",
        academicYearName: "2025",
        admissionDate: "2022-01-17",
        completionDate: "2025-11-28",
        leavingCertificateNo: "LC-AGA-2025-00001",
      },
      options: { principalName: "Dr. Grace Muthoni" },
    });

    expect(populated.context.document.referenceNo).toBe("LC-AGA-2025-00001");
    expect(populated.context.curriculum.code).toBe("KCSE");
    expect(populated.renderedSections[0].renderedText).toContain("Sanaa Naserian");
    expect(populated.renderedSections[0].renderedText).toContain(
      CURRICULUM_LEAVING_PROFILES.KCSE.programmeTitle,
    );
    expect(populated.signatures[0].name).toBe("Dr. Grace Muthoni");

    const blankStr = interpolateTemplateString(
      "Issued by {{school.schoolName}} to {{student.fullName}}.",
      populated.context,
      { blankMode: true, blankFallback: "_____" },
    );
    expect(blankStr).toBe("Issued by ACACIA GROVE ACADEMY to _____.");
  });

  it("renders LeavingCertificateTemplate tailored to CBC, KCSE, CAMBRIDGE, and IB curricula and blank mode", () => {
    const baseRecord = {
      id: "grad-curr-1",
      studentName: "Sanaa Naserian",
      admissionNo: "ADM-2024-0049",
      dateOfBirth: "2010-05-12",
      gender: "FEMALE",
      admissionDate: "2022-01-17",
      completionDate: "2025-11-28",
      academicYearName: "2025",
      leavingCertificateNo: "LC-AGA-2025-00009",
      finalResultsRef: "IDX-2025-8821",
    };

    const { rerender } = render(
      <LeavingCertificateTemplate
        school={sampleSchool}
        record={{ ...baseRecord, curriculum: "CBC", className: "Grade 9" }}
      />,
    );
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /^school leaving certificate$/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Kenya Competency-Based Education \(CBC\)/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Integrated Science")).toBeInTheDocument();

    rerender(
      <LeavingCertificateTemplate
        school={sampleSchool}
        record={{ ...baseRecord, curriculum: "KCSE", className: "Form 4" }}
      />,
    );
    expect(
      screen.getAllByText(/Kenya Certificate of Secondary Education \(KCSE\)/i)
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("KCSE Subjects Studied")).toBeInTheDocument();

    rerender(
      <LeavingCertificateTemplate
        school={sampleSchool}
        record={{ ...baseRecord, curriculum: "CAMBRIDGE", className: "Year 11" }}
      />,
    );
    expect(
      screen.getAllByText(/Cambridge Assessment International Education/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Global Perspectives")).toBeInTheDocument();

    rerender(
      <LeavingCertificateTemplate
        school={sampleSchool}
        record={{ ...baseRecord, curriculum: "IB", className: "DP Year 2" }}
      />,
    );
    expect(
      screen.getAllByText(/International Baccalaureate \(IB\) Programme/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/IB Core \(TOK \/ Personal Project \/ CAS\)/i),
    ).toBeInTheDocument();

    rerender(<LeavingCertificateTemplate school={sampleSchool} blankMode />);
    expect(screen.queryByText("Sanaa Naserian")).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Blank entry line").length).toBeGreaterThan(5);
  });

  it("opens Leaving Certificate from the Graduations tab and Parent Portal", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TransitionsPage />);

    await user.click(await screen.findByRole("tab", { name: /graduations/i }));
    const leavingBtns = await screen.findAllByRole("button", {
      name: /leaving certificate/i,
    });
    await user.click(leavingBtns[0]);

    const gradDialog = await screen.findByRole("dialog");
    expect(
      within(gradDialog).getByRole("heading", {
        level: 1,
        name: /^school leaving certificate$/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(gradDialog).getAllByText(/LC-AGA-2025-00001/).length,
    ).toBeGreaterThan(0);

    await user.click(
      within(gradDialog).getByRole("button", { name: /close document preview/i }),
    );
  });

  it("allows Parents to open their child's Graduation Certificate and Leaving Certificate from Parent Portal", async () => {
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

    await user.click(
      within(dialog).getByRole("button", { name: /close document preview/i }),
    );

    const viewLeavingBtn = await screen.findByRole("button", {
      name: /view leaving certificate/i,
    });
    await user.click(viewLeavingBtn);

    const leavingDialog = await screen.findByRole("dialog");
    expect(
      within(leavingDialog).getByRole("heading", {
        level: 1,
        name: /^school leaving certificate$/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(leavingDialog).getAllByText(/LC-AGA-2025-00001/).length,
    ).toBeGreaterThan(0);
  });

  it("embeds deterministic QR codes and verification links on all 5 populated templates and renders placeholder seal in blank mode", () => {
    const { rerender } = render(
      <TransferInLetterTemplate
        school={sampleSchool}
        record={{
          id: "tri-qr",
          studentName: "Brian Ochieng",
          previousSchool: "Kisumu Day",
          previousClass: "Grade 5",
          previousAdmissionNo: "KDP-2024-318",
          status: "APPROVED",
        }}
      />,
    );
    expect(
      screen.getByRole("img", { name: /verification qr code for ti-kdp-2024-318/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /verify online/i })).toHaveAttribute(
      "href",
      expect.stringContaining("/verify-document?code=TI-KDP-2024-318"),
    );

    rerender(
      <TransferOutLetterTemplate
        school={sampleSchool}
        record={{
          id: "tro-qr",
          studentName: "Amina Mohamed",
          admissionNo: "ADM-2025-0088",
          destinationSchool: "St. Mary's Prep",
          effectiveDate: "2026-06-15",
          status: "COMPLETED",
          transferLetterNo: "TR-AGA-2026-00004",
          verificationSig: "sig-test-01",
        }}
      />,
    );
    expect(
      screen.getByRole("img", { name: /verification qr code for tr-aga-2026-00004/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /verify online/i })).toHaveAttribute(
      "href",
      expect.stringContaining("sig=sig-test-01"),
    );

    rerender(
      <ExitClearanceFormTemplate
        school={sampleSchool}
        record={{
          id: "clr-qr",
          studentName: "Amina Mohamed",
          admissionNo: "ADM-2025-0088",
          exitType: "TRANSFER_OUT",
          status: "CLEARED",
          items: [],
        }}
      />,
    );
    expect(
      screen.getByRole("img", { name: /verification qr code for clr-adm-2025-0088/i }),
    ).toBeInTheDocument();

    rerender(
      <GraduationCertificateTemplate
        school={sampleSchool}
        record={{
          id: "grad-qr",
          studentName: "Sanaa Naserian",
          admissionNo: "ADM-2024-0049",
          className: "Grade 9",
          academicYearName: "2025",
          certificateNo: "CERT-AGA-2025-00001",
          ceremonyDate: "2025-11-28",
        }}
      />,
    );
    expect(
      screen.getByRole("img", { name: /verification qr code for cert-aga-2025-00001/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/SMIS-[0-9A-F]{8}/)).toBeInTheDocument();

    rerender(
      <LeavingCertificateTemplate
        school={sampleSchool}
        record={{
          id: "lc-qr",
          studentName: "Sanaa Naserian",
          admissionNo: "ADM-2024-0049",
          curriculum: "CBC",
          className: "Grade 9",
          academicYearName: "2025",
          leavingCertificateNo: "LC-AGA-2025-00001",
          completionDate: "2025-11-28",
        }}
      />,
    );
    expect(
      screen.getByRole("img", { name: /verification qr code for lc-aga-2025-00001/i }),
    ).toBeInTheDocument();

    rerender(<LeavingCertificateTemplate school={sampleSchool} blankMode />);
    expect(screen.queryByRole("img", { name: /verification qr code/i })).not.toBeInTheDocument();
    expect(screen.getByTestId("document-qr-placeholder")).toBeInTheDocument();
  });
});
